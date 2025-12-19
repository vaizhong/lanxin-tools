import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  ZoomIn,
  Settings,
  TrendingDown,
  FileImage
} from 'lucide-react'
import JSZip from 'jszip'
import type {
  ImageFile,
  CompressionSettings,
  CompressionQuality,
  ProcessProgress
} from './types'
import { QUALITY_PRESETS } from './types'
import { useNotification } from '../../components/common/Notification'

export default function ImageCompressor() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<CompressionSettings>({
    quality: 'medium',
    customQuality: 0.80,
    format: 'original',
    preserveExif: false,
    maxWidthOrHeight: undefined
  })
  const [progress, setProgress] = useState<ProcessProgress | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedImage, setSelectedImage] = useState<ImageFile | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError, warning } = useNotification()

  // 生成唯一ID
  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 清除结果
  useEffect(() => {
    if (images.length > 0) {
      setImages(images.map(img => ({
        ...img,
        compressedSize: undefined,
        compressedPreview: undefined,
        compressionRatio: undefined,
        status: 'pending'
      })))
    }
  }, [settings]) // eslint-disable-line react-hooks/exhaustive-deps

  // 处理文件选择
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    
    if (files.length === 0) return

    // 验证文件类型
    const validFiles = files.filter(file => {
      const isImage = file.type.startsWith('image/')
      if (!isImage) {
        showError('文件类型错误', `"${file.name}" 不是图片文件`)
      }
      return isImage
    })

    if (validFiles.length === 0) return

    // 创建预览
    const newImages: ImageFile[] = []

    for (const file of validFiles) {
      const preview = await createPreview(file)
      newImages.push({
        id: generateId(),
        file,
        originalSize: file.size,
        originalPreview: preview,
        status: 'pending'
      })
    }

    setImages([...images, ...newImages])

    if (validFiles.length > 0) {
      success('图片已添加', [
        { label: '数量', value: validFiles.length },
        { label: '总大小', value: formatFileSize(validFiles.reduce((sum, f) => sum + f.size, 0)) }
      ])
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [images, showError, success])

  // 创建预览图
  const createPreview = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target?.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // 压缩单张图片
  const compressImage = async (
    imageFile: ImageFile,
    settings: CompressionSettings
  ): Promise<{ blob: Blob; preview: string }> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      
      img.onload = () => {
        try {
          // 计算目标尺寸
          let { width, height } = img
          
          if (settings.maxWidthOrHeight && (width > settings.maxWidthOrHeight || height > settings.maxWidthOrHeight)) {
            const ratio = Math.min(settings.maxWidthOrHeight / width, settings.maxWidthOrHeight / height)
            width = Math.round(width * ratio)
            height = Math.round(height * ratio)
          }

          // 创建Canvas
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            reject(new Error('无法创建Canvas上下文'))
            return
          }

          // 绘制图片
          ctx.drawImage(img, 0, 0, width, height)

          // 确定输出格式
          let outputFormat = imageFile.file.type
          if (settings.format && settings.format !== 'original') {
            outputFormat = `image/${settings.format}`
          }

          // 确定压缩质量
          const quality = settings.quality === 'custom'
            ? settings.customQuality
            : QUALITY_PRESETS[settings.quality]

          // 转换为Blob
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('图片压缩失败'))
                return
              }

              // 创建预览
              const preview = canvas.toDataURL(outputFormat, quality)
              
              resolve({ blob, preview })
            },
            outputFormat,
            quality
          )
        } catch (error) {
          reject(error)
        }
      }

      img.onerror = () => reject(new Error('图片加载失败'))
      img.src = imageFile.originalPreview
    })
  }

  // 压缩所有图片
  const handleCompress = async () => {
    if (images.length === 0) return

    setIsProcessing(true)
    setProgress({ current: 0, total: images.length, currentFileName: '' })

    const updatedImages = [...images]

    for (let i = 0; i < updatedImages.length; i++) {
      const img = updatedImages[i]
      
      setProgress({
        current: i + 1,
        total: images.length,
        currentFileName: img.file.name
      })

      updatedImages[i] = { ...img, status: 'compressing' }
      setImages([...updatedImages])

      try {
        const { blob, preview } = await compressImage(img, settings)
        
        const compressionRatio = ((1 - blob.size / img.originalSize) * 100)

        updatedImages[i] = {
          ...img,
          compressedSize: blob.size,
          compressedPreview: preview,
          compressionRatio,
          status: 'completed'
        }
      } catch (error) {
        updatedImages[i] = {
          ...img,
          status: 'error',
          error: (error as Error).message
        }
      }

      setImages([...updatedImages])
    }

    setIsProcessing(false)
    setProgress(null)

    const successCount = updatedImages.filter(img => img.status === 'completed').length
    const errorCount = updatedImages.filter(img => img.status === 'error').length

    if (successCount > 0) {
      const totalOriginalSize = updatedImages.reduce((sum, img) => sum + img.originalSize, 0)
      const totalCompressedSize = updatedImages.reduce((sum, img) => sum + (img.compressedSize || 0), 0)
      const totalRatio = ((1 - totalCompressedSize / totalOriginalSize) * 100).toFixed(1)

      success('压缩完成', [
        { label: '成功', value: successCount },
        { label: '失败', value: errorCount },
        { label: '总压缩率', value: `${totalRatio}%` }
      ])
    }

    if (errorCount > 0) {
      warning('部分图片压缩失败', `${errorCount} 张图片压缩失败`)
    }
  }

  // 下载单张图片
  const downloadSingle = async (img: ImageFile) => {
    if (!img.compressedPreview || !img.compressedSize) return

    const response = await fetch(img.compressedPreview)
    const blob = await response.blob()
    
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    
    const ext = img.file.name.split('.').pop()
    a.download = img.file.name.replace(`.${ext}`, `_compressed.${ext}`)
    
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // 批量下载（ZIP）
  const downloadAll = async () => {
    const completedImages = images.filter(img => img.status === 'completed' && img.compressedPreview)
    
    if (completedImages.length === 0) {
      showError('没有可下载的图片', '请先压缩图片')
      return
    }

    if (completedImages.length === 1) {
      downloadSingle(completedImages[0])
      return
    }

    // 创建ZIP
    const zip = new JSZip()

    for (const img of completedImages) {
      if (!img.compressedPreview) continue

      const response = await fetch(img.compressedPreview)
      const blob = await response.blob()
      
      const ext = img.file.name.split('.').pop()
      const fileName = img.file.name.replace(`.${ext}`, `_compressed.${ext}`)
      
      zip.file(fileName, blob)
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `compressed_images_${Date.now()}.zip`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    success('下载成功', [{ label: '图片数量', value: completedImages.length }])
  }

  // 删除图片
  const removeImage = (id: string) => {
    setImages(images.filter(img => img.id !== id))
    if (selectedImage?.id === id) {
      setSelectedImage(null)
    }
  }

  // 清空所有
  const clearAll = () => {
    setImages([])
    setSelectedImage(null)
  }

  return (
    <div className="space-y-6">
      {/* Upload Area */}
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
            支持 JPG、PNG、WebP、GIF 等格式，可批量上传
          </p>
        </label>
      </div>

      {/* Settings Panel */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">压缩设置</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 压缩质量 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              压缩质量
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['high', 'medium', 'low', 'custom'] as CompressionQuality[]).map(quality => (
                <button
                  key={quality}
                  onClick={() => setSettings({ ...settings, quality })}
                  className={`
                    px-3 py-2 text-sm rounded-lg border transition-all
                    ${settings.quality === quality
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  {quality === 'high' && '高'}
                  {quality === 'medium' && '中'}
                  {quality === 'low' && '低'}
                  {quality === 'custom' && '自定义'}
                </button>
              ))}
            </div>
            
            {settings.quality === 'custom' && (
              <div className="mt-3">
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.05"
                  value={settings.customQuality}
                  onChange={(e) => setSettings({ ...settings, customQuality: parseFloat(e.target.value) })}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>低质量</span>
                  <span>{Math.round(settings.customQuality * 100)}%</span>
                  <span>高质量</span>
                </div>
              </div>
            )}
          </div>

          {/* 输出格式 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              输出格式
            </label>
            <select
              value={settings.format}
              onChange={(e) => setSettings({ ...settings, format: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="original">保持原格式</option>
              <option value="jpeg">JPEG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </select>
          </div>

          {/* 尺寸限制 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              最大宽高（像素）
            </label>
            <input
              type="number"
              value={settings.maxWidthOrHeight || ''}
              onChange={(e) => setSettings({
                ...settings,
                maxWidthOrHeight: e.target.value ? parseInt(e.target.value) : undefined
              })}
              placeholder="不限制"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">留空表示不限制尺寸</p>
          </div>
        </div>
      </div>

      {/* Images List */}
      {images.length > 0 && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <FileImage className="h-5 w-5 text-gray-700" />
                <h3 className="font-medium text-gray-900">图片列表</h3>
                <span className="text-xs text-gray-500">({images.length} 张)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={clearAll}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  清空全部
                </button>
              </div>
            </div>

            <div className="p-4 max-h-96 overflow-y-auto">
              <div className="grid grid-cols-1 gap-3">
                {images.map(img => (
                  <div
                    key={img.id}
                    className="flex items-center gap-4 p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    {/* 缩略图 */}
                    <img
                      src={img.originalPreview}
                      alt={img.file.name}
                      className="w-16 h-16 object-cover rounded"
                    />

                    {/* 信息 */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {img.file.name}
                      </div>
                      <div className="text-xs text-gray-500 mt-1 space-x-3">
                        <span>原始: {formatFileSize(img.originalSize)}</span>
                        {img.compressedSize && (
                          <>
                            <span>→</span>
                            <span className="text-green-600 font-medium">
                              压缩后: {formatFileSize(img.compressedSize)}
                            </span>
                            <span className="text-blue-600">
                              (-{img.compressionRatio?.toFixed(1)}%)
                            </span>
                          </>
                        )}
                      </div>
                      {img.status === 'compressing' && (
                        <div className="mt-2">
                          <div className="w-full bg-gray-200 rounded-full h-1">
                            <div className="bg-blue-600 h-1 rounded-full animate-pulse w-full" />
                          </div>
                        </div>
                      )}
                      {img.status === 'error' && (
                        <div className="text-xs text-red-600 mt-1">{img.error}</div>
                      )}
                    </div>

                    {/* 状态图标 */}
                    <div className="flex items-center gap-2">
                      {img.status === 'completed' && (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      )}
                      {img.status === 'compressing' && (
                        <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                      )}
                      
                      {/* 操作按钮 */}
                      {img.status === 'completed' && (
                        <>
                          <button
                            onClick={() => setSelectedImage(img)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                            title="预览对比"
                          >
                            <ZoomIn size={16} />
                          </button>
                          <button
                            onClick={() => downloadSingle(img)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded"
                            title="下载"
                          >
                            <Download size={16} />
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => removeImage(img.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                        title="删除"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {progress && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <div className="flex justify-between text-sm text-blue-900 mb-2">
                <span>正在压缩: {progress.currentFileName}</span>
                <span>{progress.current} / {progress.total}</span>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleCompress}
              disabled={isProcessing || images.every(img => img.status === 'completed')}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  压缩中...
                </>
              ) : (
                <>
                  <TrendingDown className="h-5 w-5" />
                  开始压缩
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
        </>
      )}

      {/* Preview Modal */}
      {selectedImage && selectedImage.compressedPreview && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          onClick={() => setSelectedImage(null)}
        >
          <div
            className="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium text-gray-900">压缩对比</h3>
              <button
                onClick={() => setSelectedImage(null)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* 原图 */}
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2">
                  原图 ({formatFileSize(selectedImage.originalSize)})
                </div>
                <img
                  src={selectedImage.originalPreview}
                  alt="原图"
                  className="w-full rounded border border-gray-200"
                />
              </div>

              {/* 压缩后 */}
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <span>压缩后 ({formatFileSize(selectedImage.compressedSize || 0)})</span>
                  <span className="text-green-600">
                    -{selectedImage.compressionRatio?.toFixed(1)}%
                  </span>
                </div>
                <img
                  src={selectedImage.compressedPreview}
                  alt="压缩后"
                  className="w-full rounded border border-gray-200"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Usage Tips */}
      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">使用说明</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• 支持批量压缩多张图片</li>
            <li>• 可选择不同压缩质量（高/中/低/自定义）</li>
            <li>• 支持限制最大宽高，自动等比缩放</li>
            <li>• 可转换图片格式（JPEG、PNG、WebP）</li>
            <li>• 实时预览压缩前后对比</li>
            <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
          </ul>
        </div>
      )}
    </div>
  )
}

