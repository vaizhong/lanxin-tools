import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  Settings,
  Crop,
  FileImage,
  Maximize2
} from 'lucide-react'
import JSZip from 'jszip'
import type {
  ImageFile,
  CropSettings,
  CropArea,
  AspectRatio
} from './types'
import { PRESET_SIZES, ASPECT_RATIOS } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function ImageCropper() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<CropSettings>({
    aspectRatio: '1:1',
    maintainQuality: true,
    quality: 0.95
  })
  const [isProcessing, setIsProcessing] = useState(false)
  const [selectedPreset, setSelectedPreset] = useState<string>('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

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
        croppedBlob: undefined,
        croppedPreview: undefined,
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

    // 创建预览并获取尺寸
    const newImages: ImageFile[] = []

    for (const file of validFiles) {
      const { preview, width, height } = await loadImage(file)
      
      // 计算默认裁剪区域（居中）
      const defaultCropArea = calculateDefaultCropArea(width, height, settings.aspectRatio)
      
      newImages.push({
        id: generateId(),
        file,
        preview,
        originalWidth: width,
        originalHeight: height,
        cropArea: defaultCropArea,
        status: 'pending'
      })
    }

    setImages([...images, ...newImages])

    if (validFiles.length > 0) {
      success('Images added', [{ label: 'Count', value: validFiles.length }])
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [images, settings.aspectRatio, showError, success])

  // 加载图片并获取尺寸
  const loadImage = (file: File): Promise<{ preview: string; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
          resolve({
            preview: e.target?.result as string,
            width: img.width,
            height: img.height
          })
        }
        img.onerror = reject
        img.src = e.target?.result as string
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // 计算默认裁剪区域
  const calculateDefaultCropArea = (
    width: number,
    height: number,
    aspectRatio: AspectRatio
  ): CropArea => {
    const ratioInfo = ASPECT_RATIOS[aspectRatio]
    
    if (!ratioInfo.ratio || aspectRatio === 'free') {
      // 自由比例，取较小边的80%
      const size = Math.min(width, height) * 0.8
      return {
        x: (width - size) / 2,
        y: (height - size) / 2,
        width: size,
        height: size
      }
    }

    // 固定比例
    const ratio = ratioInfo.ratio
    let cropWidth: number
    let cropHeight: number

    if (width / height > ratio) {
      // 以高度为准
      cropHeight = height * 0.8
      cropWidth = cropHeight * ratio
    } else {
      // 以宽度为准
      cropWidth = width * 0.8
      cropHeight = cropWidth / ratio
    }

    return {
      x: (width - cropWidth) / 2,
      y: (height - cropHeight) / 2,
      width: cropWidth,
      height: cropHeight
    }
  }

  // 裁剪单张图片
  const cropImage = async (imageFile: ImageFile): Promise<{ blob: Blob; preview: string }> => {
    return new Promise((resolve, reject) => {
      if (!imageFile.cropArea) {
        reject(new Error('Crop area not set'))
        return
      }

      const img = new Image()
      
      img.onload = () => {
        try {
          const { x, y, width, height } = imageFile.cropArea!

          // 计算输出尺寸
          let outputWidth = width
          let outputHeight = height

          if (settings.outputWidth || settings.outputHeight) {
            const aspectRatio = width / height
            if (settings.outputWidth && settings.outputHeight) {
              outputWidth = settings.outputWidth
              outputHeight = settings.outputHeight
            } else if (settings.outputWidth) {
              outputWidth = settings.outputWidth
              outputHeight = outputWidth / aspectRatio
            } else if (settings.outputHeight) {
              outputHeight = settings.outputHeight
              outputWidth = outputHeight * aspectRatio
            }
          }

          // 创建Canvas
          const canvas = document.createElement('canvas')
          canvas.width = outputWidth
          canvas.height = outputHeight
          
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            reject(new Error('Failed to create canvas context'))
            return
          }

          // 绘制裁剪区域
          ctx.drawImage(
            img,
            x, y, width, height,
            0, 0, outputWidth, outputHeight
          )

          // 转换为Blob
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Image cropping failed'))
                return
              }

              const preview = canvas.toDataURL('image/png', settings.quality)
              resolve({ blob, preview })
            },
            'image/png',
            settings.maintainQuality ? settings.quality : undefined
          )
        } catch (error) {
          reject(error)
        }
      }

      img.onerror = () => reject(new Error('Image loading failed'))
      img.src = imageFile.preview
    })
  }

  // 裁剪所有图片
  const handleCrop = async () => {
    if (images.length === 0) return

    setIsProcessing(true)
    const updatedImages = [...images]

    for (let i = 0; i < updatedImages.length; i++) {
      const img = updatedImages[i]
      
      updatedImages[i] = { ...img, status: 'cropping' }
      setImages([...updatedImages])

      try {
        const { blob, preview } = await cropImage(img)
        
        updatedImages[i] = {
          ...img,
          croppedBlob: blob,
          croppedPreview: preview,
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

    const successCount = updatedImages.filter(img => img.status === 'completed').length
    success('Cropping complete', [{ label: t('ui.common.success'), value: successCount }])
  }

  // 应用预设尺寸
  const applyPreset = (presetKey: string) => {
    const preset = PRESET_SIZES[presetKey]
    if (!preset) return

    setSettings({
      ...settings,
      outputWidth: preset.width,
      outputHeight: preset.height
    })
    setSelectedPreset(presetKey)
  }

  // 更新裁剪区域
  const updateCropArea = (imageId: string, updates: Partial<CropArea>) => {
    setImages(images.map(img => {
      if (img.id !== imageId || !img.cropArea) return img
      
      const newCropArea = { ...img.cropArea, ...updates }
      
      // 确保不超出边界
      newCropArea.x = Math.max(0, Math.min(newCropArea.x, img.originalWidth - newCropArea.width))
      newCropArea.y = Math.max(0, Math.min(newCropArea.y, img.originalHeight - newCropArea.height))
      newCropArea.width = Math.max(1, Math.min(newCropArea.width, img.originalWidth - newCropArea.x))
      newCropArea.height = Math.max(1, Math.min(newCropArea.height, img.originalHeight - newCropArea.y))
      
      return { ...img, cropArea: newCropArea }
    }))
  }

  // 重置裁剪区域
  const resetCropArea = (imageId: string) => {
    setImages(images.map(img => {
      if (img.id !== imageId) return img
      return {
        ...img,
        cropArea: calculateDefaultCropArea(img.originalWidth, img.originalHeight, settings.aspectRatio)
      }
    }))
  }

  // 下载单张图片
  const downloadSingle = async (img: ImageFile) => {
    if (!img.croppedBlob) return

    const url = URL.createObjectURL(img.croppedBlob)
    const a = document.createElement('a')
    a.href = url
    
    const originalName = img.file.name.replace(/\.[^.]+$/, '')
    a.download = `${originalName}_cropped.png`
    
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // 批量下载
  const downloadAll = async () => {
    const completedImages = images.filter(img => img.status === 'completed' && img.croppedBlob)
    
    if (completedImages.length === 0) {
      showError(t('ui.common.noImagesToDownload'), t('ui.common.pleaseCropFirst'))
      return
    }

    if (completedImages.length === 1) {
      downloadSingle(completedImages[0])
      return
    }

    const zip = new JSZip()

    for (const img of completedImages) {
      if (!img.croppedBlob) continue
      const originalName = img.file.name.replace(/\.[^.]+$/, '')
      zip.file(`${originalName}_cropped.png`, img.croppedBlob)
    }

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `cropped_images_${Date.now()}.zip`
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
            Support JPG, PNG, WebP formats, batch upload supported
          </p>
        </label>
      </div>

      {/* Settings Panel */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">Crop Settings</h3>
        </div>

        <div className="space-y-4">
          {/* 宽高比 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Crop Ratio
            </label>
            <div className="grid grid-cols-4 md:grid-cols-7 gap-2">
              {(Object.keys(ASPECT_RATIOS) as AspectRatio[]).map(ratio => (
                <button
                  key={ratio}
                  onClick={() => setSettings({ ...settings, aspectRatio: ratio })}
                  className={`
                    px-3 py-2 text-sm rounded-lg border transition-all
                    ${settings.aspectRatio === ratio
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  {ASPECT_RATIOS[ratio].label}
                </button>
              ))}
            </div>
          </div>

          {/* 预设尺寸 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              <div className="flex items-center gap-2">
                <Maximize2 size={16} />
                <span>Common Size Presets</span>
              </div>
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
              {Object.entries(PRESET_SIZES).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => applyPreset(key)}
                  className={`
                    px-3 py-2 text-xs rounded-lg border transition-all text-left
                    ${selectedPreset === key
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <div className="font-medium">{preset.desc}</div>
                  <div className="text-gray-500">{preset.width} × {preset.height}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 输出尺寸 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Output Size (leave empty to keep crop size)
            </label>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <input
                  type="number"
                  value={settings.outputWidth || ''}
                  onChange={(e) => {
                    setSettings({
                      ...settings,
                      outputWidth: e.target.value ? parseInt(e.target.value) : undefined
                    })
                    setSelectedPreset('')
                  }}
                  placeholder="Width (px)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <input
                  type="number"
                  value={settings.outputHeight || ''}
                  onChange={(e) => {
                    setSettings({
                      ...settings,
                      outputHeight: e.target.value ? parseInt(e.target.value) : undefined
                    })
                    setSelectedPreset('')
                  }}
                  placeholder="Height (px)"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* 质量设置 */}
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
              <input
                type="checkbox"
                checked={settings.maintainQuality}
                onChange={(e) => setSettings({ ...settings, maintainQuality: e.target.checked })}
                className="rounded"
              />
              Maintain High Quality (larger file)
            </label>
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

            <div className="p-4 max-h-[600px] overflow-y-auto space-y-4">
              {images.map(img => (
                <div key={img.id} className="border border-gray-200 rounded-lg p-4">
                  <div className="flex items-start gap-4">
                    {/* 预览图 */}
                    <div className="flex-shrink-0">
                      <img
                        src={img.preview}
                        alt={img.file.name}
                        className="w-32 h-32 object-cover rounded border border-gray-200"
                      />
                      <p className="text-xs text-gray-500 mt-1 text-center">
                        {img.originalWidth} × {img.originalHeight}
                      </p>
                    </div>

                    {/* 信息和设置 */}
                    <div className="flex-1 space-y-3">
                      <div>
                        <div className="font-medium text-gray-900 truncate">{img.file.name}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {formatFileSize(img.file.size)}
                        </div>
                      </div>

                      {img.cropArea && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-xs text-gray-600">X Coordinate</label>
                            <input
                              type="number"
                              value={Math.round(img.cropArea.x)}
                              onChange={(e) => updateCropArea(img.id, { x: parseInt(e.target.value) || 0 })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-600">Y Coordinate</label>
                            <input
                              type="number"
                              value={Math.round(img.cropArea.y)}
                              onChange={(e) => updateCropArea(img.id, { y: parseInt(e.target.value) || 0 })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-600">Width</label>
                            <input
                              type="number"
                              value={Math.round(img.cropArea.width)}
                              onChange={(e) => updateCropArea(img.id, { width: parseInt(e.target.value) || 1 })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="text-xs text-gray-600">{t('ui.common.height')}</label>
                            <input
                              type="number"
                              value={Math.round(img.cropArea.height)}
                              onChange={(e) => updateCropArea(img.id, { height: parseInt(e.target.value) || 1 })}
                              className="w-full px-2 py-1 text-sm border border-gray-300 rounded"
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => resetCropArea(img.id)}
                          className="text-xs px-3 py-1 border border-gray-300 rounded hover:border-gray-400"
                        >
                          重置
                        </button>
                        {img.status === 'completed' && (
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        )}
                        {img.status === 'cropping' && (
                          <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
                        )}
                      </div>
                    </div>

                    {/* 操作按钮 */}
                    <div className="flex flex-col gap-2">
                      {img.status === 'completed' && (
                        <button
                          onClick={() => downloadSingle(img)}
                          className="p-2 text-green-600 hover:bg-green-50 rounded"
                          title={t('ui.common.download')}
                        >
                          <Download size={16} />
                        </button>
                      )}
                      <button
                        onClick={() => removeImage(img.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded"
                        title={t('ui.common.delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>

                  {img.status === 'error' && (
                    <div className="mt-3 text-xs text-red-600 bg-red-50 p-2 rounded">
                      {img.error}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={handleCrop}
              disabled={isProcessing || images.every(img => img.status === 'completed')}
              className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  裁剪中...
                </>
              ) : (
                <>
                  <Crop className="h-5 w-5" />
                  开始裁剪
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
            <li>• Support batch cropping of multiple images</li>
            <li>• 7 crop ratios: free, 1:1, 4:3, 16:9, 9:16, 3:4, custom</li>
            <li>• 6 common size presets (WeChat avatar, WeChat official account cover, Instagram, etc.)</li>
            <li>• Precisely set crop area coordinates and size</li>
            <li>• Custom output size with automatic scaling</li>
            <li>• {t('ui.common.allProcessingDoneLocallyBrowser')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}


