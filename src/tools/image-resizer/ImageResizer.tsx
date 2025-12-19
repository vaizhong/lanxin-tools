import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  Settings,
  Maximize2
} from 'lucide-react'
import JSZip from 'jszip'
import type {
  ImageFile,
  ResizeSettings,
  ResizeMode
} from './types'
import { PRESET_SIZES } from './types'
import { useNotification } from '../../components/common/Notification'

export default function ImageResizer() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<ResizeSettings>({
    mode: 'percentage',
    percentage: 50,
    maintainAspectRatio: true,
    quality: 0.92
  })
  const [isProcessing, setIsProcessing] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()

  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  useEffect(() => {
    setImages(images.map(img => ({
      ...img,
      resizedBlob: undefined,
      resizedPreview: undefined,
      status: 'pending'
    })))
  }, [settings]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const validFiles = files.filter(file => {
      const isImage = file.type.startsWith('image/')
      if (!isImage) showError('文件类型错误', `"${file.name}" 不是图片文件`)
      return isImage
    })

    if (validFiles.length === 0) return

    const newImages: ImageFile[] = []
    for (const file of validFiles) {
      const { preview, width, height } = await loadImage(file)
      newImages.push({
        id: generateId(),
        file,
        preview,
        originalWidth: width,
        originalHeight: height,
        status: 'pending'
      })
    }

    setImages([...images, ...newImages])
    success('图片已添加', [{ label: '数量', value: validFiles.length }])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [images, showError, success])

  const loadImage = (file: File): Promise<{ preview: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => resolve({
          preview: e.target?.result as string,
          width: img.width,
          height: img.height
        })
        img.onerror = reject
        img.src = e.target?.result as string
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  const resizeImage = async (imageFile: ImageFile): Promise<{ blob: Blob; preview: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        try {
          let newWidth = imageFile.originalWidth
          let newHeight = imageFile.originalHeight

          if (settings.mode === 'percentage') {
            const scale = (settings.percentage || 100) / 100
            newWidth = Math.round(imageFile.originalWidth * scale)
            newHeight = Math.round(imageFile.originalHeight * scale)
          } else if (settings.mode === 'fixed') {
            if (settings.width && settings.height) {
              newWidth = settings.width
              newHeight = settings.height
            } else if (settings.width) {
              newWidth = settings.width
              if (settings.maintainAspectRatio) {
                newHeight = Math.round((imageFile.originalHeight / imageFile.originalWidth) * newWidth)
              }
            } else if (settings.height) {
              newHeight = settings.height
              if (settings.maintainAspectRatio) {
                newWidth = Math.round((imageFile.originalWidth / imageFile.originalHeight) * newHeight)
              }
            }
          } else if (settings.mode === 'maxSize') {
            const maxW = settings.maxWidth || imageFile.originalWidth
            const maxH = settings.maxHeight || imageFile.originalHeight
            
            if (imageFile.originalWidth > maxW || imageFile.originalHeight > maxH) {
              const ratio = Math.min(maxW / imageFile.originalWidth, maxH / imageFile.originalHeight)
              newWidth = Math.round(imageFile.originalWidth * ratio)
              newHeight = Math.round(imageFile.originalHeight * ratio)
            }
          }

          const canvas = document.createElement('canvas')
          canvas.width = newWidth
          canvas.height = newHeight
          const ctx = canvas.getContext('2d')!
          ctx.drawImage(img, 0, 0, newWidth, newHeight)

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('调整失败'))
                return
              }
              const preview = canvas.toDataURL('image/png', settings.quality)
              resolve({ blob, preview, width: newWidth, height: newHeight })
            },
            'image/png',
            settings.quality
          )
        } catch (error) {
          reject(error)
        }
      }
      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = imageFile.preview
    })
  }

  const handleResize = async () => {
    if (images.length === 0) return

    setIsProcessing(true)
    const updatedImages = [...images]

    for (let i = 0; i < updatedImages.length; i++) {
      updatedImages[i] = { ...updatedImages[i], status: 'resizing' }
      setImages([...updatedImages])

      try {
        const { blob, preview, width, height } = await resizeImage(updatedImages[i])
        updatedImages[i] = {
          ...updatedImages[i],
          resizedBlob: blob,
          resizedPreview: preview,
          newWidth: width,
          newHeight: height,
          status: 'completed'
        }
      } catch (error) {
        updatedImages[i] = {
          ...updatedImages[i],
          status: 'error',
          error: (error as Error).message
        }
      }

      setImages([...updatedImages])
    }

    setIsProcessing(false)
    const successCount = updatedImages.filter(img => img.status === 'completed').length
    success('调整完成', [{ label: '成功', value: successCount }])
  }

  const downloadSingle = (img: ImageFile) => {
    if (!img.resizedBlob) return
    const url = URL.createObjectURL(img.resizedBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = img.file.name.replace(/\.[^.]+$/, '_resized.png')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const downloadAll = async () => {
    const completed = images.filter(img => img.resizedBlob)
    if (completed.length === 0) return
    if (completed.length === 1) {
      downloadSingle(completed[0])
      return
    }

    const zip = new JSZip()
    completed.forEach(img => {
      if (img.resizedBlob) {
        const name = img.file.name.replace(/\.[^.]+$/, '_resized.png')
        zip.file(name, img.resizedBlob)
      }
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `resized_images_${Date.now()}.zip`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const applyPreset = (key: string) => {
    const preset = PRESET_SIZES[key]
    setSettings({
      ...settings,
      mode: 'preset',
      width: preset.width,
      height: preset.height
    })
  }

  return (
    <div className="space-y-6">
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
          id="image-upload"
        />
        <label htmlFor="image-upload" className="cursor-pointer">
          <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">点击或拖拽上传图片</p>
          <p className="text-sm text-gray-500">支持批量上传和调整</p>
        </label>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">调整设置</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">调整模式</label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { value: 'percentage' as ResizeMode, label: '百分比' },
                { value: 'fixed' as ResizeMode, label: '固定尺寸' },
                { value: 'maxSize' as ResizeMode, label: '最大尺寸' },
                { value: 'preset' as ResizeMode, label: '预设' }
              ].map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setSettings({ ...settings, mode: value })}
                  className={`
                    px-3 py-2 text-sm rounded-lg border
                    ${settings.mode === value ? 'border-black bg-black text-white' : 'border-gray-200'}
                  `}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {settings.mode === 'percentage' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                缩放比例 ({settings.percentage}%)
              </label>
              <input
                type="range"
                min="10"
                max="200"
                step="5"
                value={settings.percentage}
                onChange={(e) => setSettings({ ...settings, percentage: parseInt(e.target.value) })}
                className="w-full"
              />
            </div>
          )}

          {settings.mode === 'fixed' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">宽度（像素）</label>
                <input
                  type="number"
                  value={settings.width || ''}
                  onChange={(e) => setSettings({ ...settings, width: parseInt(e.target.value) || undefined })}
                  placeholder="宽度"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">高度（像素）</label>
                <input
                  type="number"
                  value={settings.height || ''}
                  onChange={(e) => setSettings({ ...settings, height: parseInt(e.target.value) || undefined })}
                  placeholder="高度"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
          )}

          {settings.mode === 'maxSize' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">最大宽度</label>
                <input
                  type="number"
                  value={settings.maxWidth || ''}
                  onChange={(e) => setSettings({ ...settings, maxWidth: parseInt(e.target.value) || undefined })}
                  placeholder="最大宽度"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">最大高度</label>
                <input
                  type="number"
                  value={settings.maxHeight || ''}
                  onChange={(e) => setSettings({ ...settings, maxHeight: parseInt(e.target.value) || undefined })}
                  placeholder="最大高度"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
          )}

          {settings.mode === 'preset' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-2">
                  <Maximize2 size={16} />
                  <span>常用尺寸</span>
                </div>
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {Object.entries(PRESET_SIZES).map(([key, preset]) => (
                  <button
                    key={key}
                    onClick={() => applyPreset(key)}
                    className="px-3 py-2 text-xs rounded-lg border border-gray-200 hover:border-gray-300 text-left"
                  >
                    <div className="font-medium">{preset.desc}</div>
                    <div className="text-gray-500">{preset.width} × {preset.height}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {settings.mode !== 'percentage' && (
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.maintainAspectRatio}
                onChange={(e) => setSettings({ ...settings, maintainAspectRatio: e.target.checked })}
                className="rounded"
              />
              保持宽高比
            </label>
          )}
        </div>
      </div>

      {images.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="font-medium mb-3">图片列表 ({images.length} 张)</h3>
          <div className="space-y-2">
            {images.map(img => (
              <div key={img.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded">
                <img src={img.preview} alt="" className="w-16 h-16 object-cover rounded" />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{img.file.name}</div>
                  <div className="text-xs text-gray-500">
                    {img.originalWidth} × {img.originalHeight}
                    {img.newWidth && img.newHeight && (
                      <> → <span className="text-green-600">{img.newWidth} × {img.newHeight}</span></>
                    )}
                  </div>
                </div>
                {img.status === 'completed' && (
                  <button
                    onClick={() => downloadSingle(img)}
                    className="p-2 text-green-600 hover:bg-green-50 rounded"
                  >
                    <Download size={16} />
                  </button>
                )}
                {img.status === 'resizing' && <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />}
                {img.status === 'completed' && <CheckCircle className="h-5 w-5 text-green-600" />}
                <button
                  onClick={() => setImages(images.filter(i => i.id !== img.id))}
                  className="p-2 text-red-600 hover:bg-red-50 rounded"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleResize}
          disabled={images.length === 0 || isProcessing || images.every(img => img.status === 'completed')}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              调整中...
            </>
          ) : (
            <>
              <Maximize2 className="h-5 w-5" />
              开始调整
            </>
          )}
        </button>

        {images.some(img => img.status === 'completed') && (
          <button
            onClick={downloadAll}
            disabled={isProcessing}
            className="flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 transition-colors font-medium"
          >
            <Download className="h-5 w-5" />
            下载全部
          </button>
        )}
      </div>

      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">使用说明</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• 支持批量调整多张图片尺寸</li>
            <li>• 4种调整模式：百分比、固定尺寸、最大尺寸、预设</li>
            <li>• 可选择保持或不保持宽高比</li>
            <li>• 6种常用尺寸预设（1080P、2K、4K等）</li>
            <li>• 所有处理均在浏览器本地完成</li>
          </ul>
        </div>
      )}
    </div>
  )
}

