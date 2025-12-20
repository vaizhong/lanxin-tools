import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  Settings,
  RefreshCw,
  FileImage,
  Palette
} from 'lucide-react'
import JSZip from 'jszip'
import type {
  ImageFile,
  ConversionSettings,
  ImageFormat,
  ProcessProgress
} from './types'
import { FORMAT_INFO } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function ImageConverter() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<ConversionSettings>({
    targetFormat: 'png',
    quality: 0.92,
    backgroundColor: '#FFFFFF',
    maintainDimensions: true
  })
  const [progress, setProgress] = useState<ProcessProgress | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError, warning } = useNotification()
  const { t } = useTranslation()

  // 生成唯一ID
  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 获取文件格式
  const getFileFormat = (file: File): string => {
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    return ext
  }

  // 清除结果
  useEffect(() => {
    if (images.length > 0) {
      setImages(images.map(img => ({
        ...img,
        convertedBlob: undefined,
        convertedPreview: undefined,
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
        showError(t('ui.common.fileTypeError'), `"${file.name}" is not an image file`)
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
        originalFormat: getFileFormat(file),
        preview,
        status: 'pending'
      })
    }

    setImages([...images, ...newImages])

    if (validFiles.length > 0) {
      success('Images added', [
        { label: 'Count', value: validFiles.length }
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

  // 转换单张图片
  const convertImage = async (
    imageFile: ImageFile,
    settings: ConversionSettings
  ): Promise<{ blob: Blob; preview: string }> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      
      img.onload = () => {
        try {
          // 计算目标尺寸
          let width = img.width
          let height = img.height

          if (!settings.maintainDimensions) {
            if (settings.width) width = settings.width
            if (settings.height) height = settings.height
          }

          // 创建Canvas
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            reject(new Error('Failed to create canvas context'))
            return
          }

          // 如果目标格式不支持透明度，先填充背景色
          const targetFormatInfo = FORMAT_INFO[settings.targetFormat]
          if (!targetFormatInfo.hasAlpha && imageFile.file.type === 'image/png') {
            ctx.fillStyle = settings.backgroundColor
            ctx.fillRect(0, 0, width, height)
          }

          // 绘制图片
          ctx.drawImage(img, 0, 0, width, height)

          // 转换为目标格式
          const mimeType = targetFormatInfo.mime
          const quality = ['jpeg', 'webp'].includes(settings.targetFormat) ? settings.quality : undefined

          // 转换为Blob
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Image conversion failed'))
                return
              }

              // 创建预览
              const preview = canvas.toDataURL(mimeType, quality)
              
              resolve({ blob, preview })
            },
            mimeType,
            quality
          )
        } catch (error) {
          reject(error)
        }
      }

      img.onerror = () => reject(new Error('Image loading failed'))
      img.src = imageFile.preview
    })
  }

  // 转换所有图片
  const handleConvert = async () => {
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

      updatedImages[i] = { ...img, status: 'converting' }
      setImages([...updatedImages])

      try {
        const { blob, preview } = await convertImage(img, settings)
        
        updatedImages[i] = {
          ...img,
          convertedBlob: blob,
          convertedPreview: preview,
          targetFormat: settings.targetFormat,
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
      success('Conversion complete', [
        { label: t('ui.common.success'), value: successCount },
        { label: t('ui.common.error'), value: errorCount },
        { label: 'Target Format', value: FORMAT_INFO[settings.targetFormat].name }
      ])
    }

    if (errorCount > 0) {
      warning('Some images failed to convert', `${errorCount} images failed to convert`)
    }
  }

  // 下载单张图片
  const downloadSingle = async (img: ImageFile) => {
    if (!img.convertedBlob || !img.targetFormat) return

    const url = URL.createObjectURL(img.convertedBlob)
    const a = document.createElement('a')
    a.href = url
    
    const originalName = img.file.name.replace(/\.[^.]+$/, '')
    const targetExt = FORMAT_INFO[img.targetFormat].ext
    a.download = `${originalName}_converted.${targetExt}`
    
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // 批量下载（ZIP）
  const downloadAll = async () => {
    const completedImages = images.filter(img => img.status === 'completed' && img.convertedBlob)
    
    if (completedImages.length === 0) {
      showError('No images to download', 'Please convert images first')
      return
    }

    if (completedImages.length === 1) {
      downloadSingle(completedImages[0])
      return
    }

    // 创建ZIP
    const zip = new JSZip()

    for (const img of completedImages) {
      if (!img.convertedBlob || !img.targetFormat) continue

      const originalName = img.file.name.replace(/\.[^.]+$/, '')
      const targetExt = FORMAT_INFO[img.targetFormat].ext
      const fileName = `${originalName}_converted.${targetExt}`
      
      zip.file(fileName, img.convertedBlob)
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `converted_images_${Date.now()}.zip`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)

    success(t('ui.common.downloadSuccess'), [{ label: t('ui.common.imageCount'), value: completedImages.length }])
  }

  // 删除图片
  const removeImage = (id: string) => {
    setImages(images.filter(img => img.id !== id))
  }

  // 清空所有
  const clearAll = () => {
    setImages([])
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
            {t('ui.common.clickToUpload')} or drag images
          </p>
          <p className="text-sm text-gray-500">
            Support JPG, PNG, WebP, BMP, GIF formats, batch upload supported
          </p>
        </label>
      </div>

      {/* Settings Panel */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">Conversion Settings</h3>
        </div>

        <div className="space-y-4">
          {/* 目标格式 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Target Format
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['jpeg', 'png', 'webp', 'bmp'] as ImageFormat[]).map(format => (
                <button
                  key={format}
                  onClick={() => setSettings({ ...settings, targetFormat: format })}
                  className={`
                    px-4 py-2 text-sm rounded-lg border transition-all
                    ${settings.targetFormat === format
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  {FORMAT_INFO[format].name}
                </button>
              ))}
            </div>
          </div>

          {/* 质量设置（仅JPEG/WebP） */}
          {(['jpeg', 'webp'].includes(settings.targetFormat)) && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Output Quality
              </label>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={settings.quality}
                onChange={(e) => setSettings({ ...settings, quality: parseFloat(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Low Quality</span>
                <span>{Math.round(settings.quality * 100)}%</span>
                <span>High Quality</span>
              </div>
            </div>
          )}

          {/* 背景颜色（PNG转JPEG/BMP时） */}
          {!FORMAT_INFO[settings.targetFormat].hasAlpha && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <div className="flex items-center gap-2">
                  <Palette size={16} />
                  <span>Background Color (for transparent images)</span>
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
                  placeholder="#FFFFFF"
                />
                <button
                  onClick={() => setSettings({ ...settings, backgroundColor: '#FFFFFF' })}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:border-gray-400"
                >
                  {t('ui.common.reset')}
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                When converting PNG to a format that doesn't support transparency, transparent areas will be filled with this color
              </p>
            </div>
          )}

          {/* 尺寸设置 */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <input
                type="checkbox"
                checked={settings.maintainDimensions}
                onChange={(e) => setSettings({ ...settings, maintainDimensions: e.target.checked })}
                className="rounded"
              />
              Maintain Original Size
            </label>
            
            {!settings.maintainDimensions && (
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Width (px)</label>
                  <input
                    type="number"
                    value={settings.width || ''}
                    onChange={(e) => setSettings({
                      ...settings,
                      width: e.target.value ? parseInt(e.target.value) : undefined
                    })}
                    placeholder="Keep original width"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-600 mb-1">Height (px)</label>
                  <input
                    type="number"
                    value={settings.height || ''}
                    onChange={(e) => setSettings({
                      ...settings,
                      height: e.target.value ? parseInt(e.target.value) : undefined
                    })}
                    placeholder="Keep original height"
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            )}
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
                <h3 className="font-medium text-gray-900">Image List</h3>
                <span className="text-xs text-gray-500">({images.length} images)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={clearAll}
                  className="text-sm text-red-600 hover:text-red-700"
                >
                  Clear All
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
                      src={img.preview}
                      alt={img.file.name}
                      className="w-16 h-16 object-cover rounded"
                    />

                    {/* 信息 */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {img.file.name}
                      </div>
                      <div className="text-xs text-gray-500 mt-1 space-x-3">
                        <span className="uppercase">{img.originalFormat}</span>
                        {img.status === 'completed' && img.targetFormat && (
                          <>
                            <span>→</span>
                            <span className="text-green-600 font-medium uppercase">
                              {FORMAT_INFO[img.targetFormat].name}
                            </span>
                            <span className="text-gray-400">
                              ({formatFileSize(img.file.size)} → {formatFileSize(img.convertedBlob?.size || 0)})
                            </span>
                          </>
                        )}
                      </div>
                      {img.status === 'converting' && (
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
                        <>
                          <CheckCircle className="h-5 w-5 text-green-600" />
                          <button
                            onClick={() => downloadSingle(img)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded"
                            title={t('ui.common.download')}
                          >
                            <Download size={16} />
                          </button>
                        </>
                      )}
                      {img.status === 'converting' && (
                        <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                      )}
                      <button
                        onClick={() => removeImage(img.id)}
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                        title="Delete"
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
                <span>正在转换: {progress.currentFileName}</span>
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
              onClick={handleConvert}
              disabled={isProcessing || images.every(img => img.status === 'completed')}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  转换中...
                </>
              ) : (
                <>
                  <RefreshCw className="h-5 w-5" />
                  开始转换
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

      {/* Usage Tips */}
      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">使用说明</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Support batch conversion of multiple image formats</li>
            <li>• Support conversion to JPEG, PNG, WebP, BMP formats</li>
            <li>• PNG to JPEG/BMP: customizable background color (handles transparency)</li>
            <li>• JPEG/WebP: customizable output quality</li>
            <li>• Choose to maintain original size or custom output size</li>
            <li>• {t('ui.common.allProcessingDoneLocallyBrowser')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}


