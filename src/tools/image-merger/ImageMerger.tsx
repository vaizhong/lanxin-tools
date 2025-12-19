import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  Settings,
  Grid3x3,
  ArrowRight,
  ArrowDown,
  MoveVertical,
  Palette
} from 'lucide-react'
import type {
  ImageFile,
  MergeSettings,
  MergeResult,
  MergeDirection,
  AlignMode
} from './types'
import { useNotification } from '../../components/common/Notification'

export default function ImageMerger() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<MergeSettings>({
    direction: 'horizontal',
    spacing: 0,
    backgroundColor: '#FFFFFF',
    alignMode: 'center',
    uniformSize: false,
    quality: 0.95
  })
  const [result, setResult] = useState<MergeResult | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()

  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  useEffect(() => {
    setResult(null)
  }, [images, settings])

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
        width,
        height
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

  const mergeImages = async (): Promise<MergeResult> => {
    return new Promise(async (resolve, reject) => {
      try {
        const loadedImages = await Promise.all(
          images.map(img => {
            return new Promise<HTMLImageElement>((res, rej) => {
              const image = new Image()
              image.onload = () => res(image)
              image.onerror = rej
              image.src = img.preview
            })
          })
        )

        let canvas: HTMLCanvasElement

        if (settings.direction === 'horizontal') {
          canvas = mergeHorizontal(loadedImages)
        } else if (settings.direction === 'vertical') {
          canvas = mergeVertical(loadedImages)
        } else {
          canvas = mergeGrid(loadedImages)
        }

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('拼接失败'))
              return
            }

            const preview = canvas.toDataURL('image/png', settings.quality)
            resolve({
              blob,
              preview,
              width: canvas.width,
              height: canvas.height,
              fileSize: blob.size
            })
          },
          'image/png',
          settings.quality
        )
      } catch (error) {
        reject(error)
      }
    })
  }

  const mergeHorizontal = (imgs: HTMLImageElement[]): HTMLCanvasElement => {
    const { spacing, backgroundColor, alignMode, uniformSize } = settings

    let targetHeight: number
    if (uniformSize) {
      targetHeight = Math.max(...imgs.map(img => img.height))
    } else {
      targetHeight = alignMode === 'stretch' 
        ? Math.max(...imgs.map(img => img.height))
        : Math.max(...imgs.map(img => img.height))
    }

    const totalWidth = imgs.reduce((sum, img) => {
      const width = uniformSize ? img.width * (targetHeight / img.height) : img.width
      return sum + width
    }, 0) + spacing * (imgs.length - 1)

    const canvas = document.createElement('canvas')
    canvas.width = totalWidth
    canvas.height = targetHeight
    const ctx = canvas.getContext('2d')!

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    let x = 0
    imgs.forEach(img => {
      const width = uniformSize ? img.width * (targetHeight / img.height) : img.width
      const height = uniformSize ? targetHeight : img.height

      let y = 0
      if (alignMode === 'center') {
        y = (targetHeight - height) / 2
      } else if (alignMode === 'end') {
        y = targetHeight - height
      }

      ctx.drawImage(img, x, y, width, height)
      x += width + spacing
    })

    return canvas
  }

  const mergeVertical = (imgs: HTMLImageElement[]): HTMLCanvasElement => {
    const { spacing, backgroundColor, alignMode, uniformSize } = settings

    let targetWidth: number
    if (uniformSize) {
      targetWidth = Math.max(...imgs.map(img => img.width))
    } else {
      targetWidth = Math.max(...imgs.map(img => img.width))
    }

    const totalHeight = imgs.reduce((sum, img) => {
      const height = uniformSize ? img.height * (targetWidth / img.width) : img.height
      return sum + height
    }, 0) + spacing * (imgs.length - 1)

    const canvas = document.createElement('canvas')
    canvas.width = targetWidth
    canvas.height = totalHeight
    const ctx = canvas.getContext('2d')!

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    let y = 0
    imgs.forEach(img => {
      const width = uniformSize ? targetWidth : img.width
      const height = uniformSize ? img.height * (targetWidth / img.width) : img.height

      let x = 0
      if (alignMode === 'center') {
        x = (targetWidth - width) / 2
      } else if (alignMode === 'end') {
        x = targetWidth - width
      }

      ctx.drawImage(img, x, y, width, height)
      y += height + spacing
    })

    return canvas
  }

  const mergeGrid = (imgs: HTMLImageElement[]): HTMLCanvasElement => {
    const { spacing, backgroundColor, gridColumns = 3 } = settings
    const cols = gridColumns
    const rows = Math.ceil(imgs.length / cols)

    const cellWidth = Math.max(...imgs.map(img => img.width))
    const cellHeight = Math.max(...imgs.map(img => img.height))

    const totalWidth = cellWidth * cols + spacing * (cols - 1)
    const totalHeight = cellHeight * rows + spacing * (rows - 1)

    const canvas = document.createElement('canvas')
    canvas.width = totalWidth
    canvas.height = totalHeight
    const ctx = canvas.getContext('2d')!

    ctx.fillStyle = backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    imgs.forEach((img, index) => {
      const col = index % cols
      const row = Math.floor(index / cols)

      const x = col * (cellWidth + spacing) + (cellWidth - img.width) / 2
      const y = row * (cellHeight + spacing) + (cellHeight - img.height) / 2

      ctx.drawImage(img, x, y)
    })

    return canvas
  }

  const handleMerge = async () => {
    if (images.length < 2) {
      showError('图片不足', '至少需要2张图片才能拼接')
      return
    }

    setIsProcessing(true)

    try {
      const mergeResult = await mergeImages()
      setResult(mergeResult)
      success('拼接完成', [
        { label: '尺寸', value: `${mergeResult.width} × ${mergeResult.height}` },
        { label: '文件大小', value: formatFileSize(mergeResult.fileSize) }
      ])
    } catch (error) {
      showError('拼接失败', (error as Error).message)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDownload = () => {
    if (!result) return

    const url = URL.createObjectURL(result.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `merged_image_${Date.now()}.png`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const moveImage = (index: number, direction: 'up' | 'down') => {
    const newImages = [...images]
    if (direction === 'up' && index > 0) {
      [newImages[index - 1], newImages[index]] = [newImages[index], newImages[index - 1]]
    } else if (direction === 'down' && index < images.length - 1) {
      [newImages[index], newImages[index + 1]] = [newImages[index + 1], newImages[index]]
    }
    setImages(newImages)
  }

  const removeImage = (id: string) => {
    setImages(images.filter(img => img.id !== id))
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
          <p className="text-lg font-medium text-gray-900 mb-2">
            点击或拖拽上传图片
          </p>
          <p className="text-sm text-gray-500">
            支持批量上传，至少需要2张图片
          </p>
        </label>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">拼接设置</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              拼接方向
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'horizontal' as MergeDirection, label: '横向', icon: ArrowRight },
                { value: 'vertical' as MergeDirection, label: '纵向', icon: ArrowDown },
                { value: 'grid' as MergeDirection, label: '网格', icon: Grid3x3 }
              ].map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setSettings({ ...settings, direction: value })}
                  className={`
                    flex items-center justify-center gap-2 px-4 py-2 rounded-lg border transition-all
                    ${settings.direction === value
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {settings.direction === 'grid' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                网格列数
              </label>
              <input
                type="number"
                min="1"
                max="10"
                value={settings.gridColumns || 3}
                onChange={(e) => setSettings({ ...settings, gridColumns: parseInt(e.target.value) || 3 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          )}

          {settings.direction !== 'grid' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                对齐方式
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { value: 'start' as AlignMode, label: '起始' },
                  { value: 'center' as AlignMode, label: '居中' },
                  { value: 'end' as AlignMode, label: '末尾' },
                  { value: 'stretch' as AlignMode, label: '拉伸' }
                ].map(({ value, label }) => (
                  <button
                    key={value}
                    onClick={() => setSettings({ ...settings, alignMode: value })}
                    className={`
                      px-3 py-2 text-sm rounded-lg border transition-all
                      ${settings.alignMode === value
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 hover:border-gray-300'
                      }
                    `}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              间距（像素）
            </label>
            <input
              type="number"
              min="0"
              max="100"
              value={settings.spacing}
              onChange={(e) => setSettings({ ...settings, spacing: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Palette size={16} />
                <span>背景颜色</span>
              </div>
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={settings.backgroundColor}
                onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
              />
              <input
                type="text"
                value={settings.backgroundColor}
                onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <input
                type="checkbox"
                checked={settings.uniformSize}
                onChange={(e) => setSettings({ ...settings, uniformSize: e.target.checked })}
                className="rounded"
              />
              统一尺寸（拉伸到相同大小）
            </label>
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="font-medium mb-3">图片列表 ({images.length} 张)</h3>
          <div className="space-y-2">
            {images.map((img, index) => (
              <div key={img.id} className="flex items-center gap-3 p-2 bg-gray-50 rounded">
                <img
                  src={img.preview}
                  alt={img.file.name}
                  className="w-16 h-16 object-cover rounded"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{img.file.name}</div>
                  <div className="text-xs text-gray-500">
                    {img.width} × {img.height}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => moveImage(index, 'up')}
                    disabled={index === 0}
                    className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                  >
                    <MoveVertical size={16} className="rotate-180" />
                  </button>
                  <button
                    onClick={() => moveImage(index, 'down')}
                    disabled={index === images.length - 1}
                    className="p-1 hover:bg-gray-200 rounded disabled:opacity-30"
                  >
                    <MoveVertical size={16} />
                  </button>
                  <button
                    onClick={() => removeImage(img.id)}
                    className="p-1 text-red-600 hover:bg-red-50 rounded"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4">
          <div className="flex items-center gap-2 text-green-800 font-medium mb-3">
            <CheckCircle className="h-5 w-5" />
            <span>拼接完成！</span>
          </div>
          <div className="mb-3">
            <img
              src={result.preview}
              alt="拼接结果"
              className="max-w-full h-auto border border-gray-200 rounded"
              style={{ maxHeight: '400px' }}
            />
          </div>
          <ul className="text-sm text-green-700 space-y-1 mb-3">
            <li>尺寸: {result.width} × {result.height}</li>
            <li>文件大小: {formatFileSize(result.fileSize)}</li>
          </ul>
          <button
            onClick={handleDownload}
            className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
          >
            <Download className="h-5 w-5" />
            下载拼接图片
          </button>
        </div>
      )}

      <button
        onClick={handleMerge}
        disabled={images.length < 2 || isProcessing || result !== null}
        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
      >
        {isProcessing ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            拼接中...
          </>
        ) : (
          <>
            <Grid3x3 className="h-5 w-5" />
            开始拼接
          </>
        )}
      </button>

      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">使用说明</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• 支持横向、纵向、网格三种拼接方式</li>
            <li>• 可自定义图片间距和背景颜色</li>
            <li>• 支持多种对齐方式（起始、居中、末尾、拉伸）</li>
            <li>• 可选择统一尺寸或保持原比例</li>
            <li>• 支持拖动调整图片顺序</li>
            <li>• 所有处理均在浏览器本地完成</li>
          </ul>
        </div>
      )}
    </div>
  )
}

