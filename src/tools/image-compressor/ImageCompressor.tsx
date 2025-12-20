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
import { useTranslation } from '../../i18n'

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
  const { t } = useTranslation()

  // Generate unique ID
  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Clear results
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

  // Handle file selection
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    
    if (files.length === 0) return

    // Validate file type
    const validFiles = files.filter(file => {
      const isImage = file.type.startsWith('image/')
      if (!isImage) {
        showError(t('ui.common.fileTypeError'), `"${file.name}" is not an image file`)
      }
      return isImage
    })

    if (validFiles.length === 0) return

    // Create preview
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
      success('Images added', [
        { label: 'Count', value: validFiles.length },
        { label: t('ui.common.fileSize'), value: formatFileSize(validFiles.reduce((sum, f) => sum + f.size, 0)) }
      ])
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [images, showError, success])

  // Create preview image
  const createPreview = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => resolve(e.target?.result as string)
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // Compress single image
  const compressImage = async (
    imageFile: ImageFile,
    settings: CompressionSettings
  ): Promise<{ blob: Blob; preview: string }> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      
      img.onload = () => {
        try {
          // Calculate target size
          let { width, height } = img
          
          if (settings.maxWidthOrHeight && (width > settings.maxWidthOrHeight || height > settings.maxWidthOrHeight)) {
            const ratio = Math.min(settings.maxWidthOrHeight / width, settings.maxWidthOrHeight / height)
            width = Math.round(width * ratio)
            height = Math.round(height * ratio)
          }

          // Create Canvas
          const canvas = document.createElement('canvas')
          canvas.width = width
          canvas.height = height
          
          const ctx = canvas.getContext('2d')
          if (!ctx) {
            reject(new Error('Cannot create Canvas context'))
            return
          }

          // Draw image
          ctx.drawImage(img, 0, 0, width, height)

          // Determine output format
          let outputFormat = imageFile.file.type
          if (settings.format && settings.format !== 'original') {
            outputFormat = `image/${settings.format}`
          }

          // Determine compression quality
          const quality = settings.quality === 'custom'
            ? settings.customQuality
            : QUALITY_PRESETS[settings.quality]

          // Convert to Blob
          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Image compression failed'))
                return
              }

              // Create preview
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

      img.onerror = () => reject(new Error('Image loading failed'))
      img.src = imageFile.originalPreview
    })
  }

  // Compress all images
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

      success('Compression complete', [
        { label: t('ui.common.success'), value: successCount },
        { label: t('ui.common.error'), value: errorCount },
        { label: 'Compression Ratio', value: `${totalRatio}%` }
      ])
    }

    if (errorCount > 0) {
      warning('Some images failed to compress', `${errorCount} images failed to compress`)
    }
  }

  // Download single image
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

  // Batch download (ZIP)
  const downloadAll = async () => {
    const completedImages = images.filter(img => img.status === 'completed' && img.compressedPreview)
    
    if (completedImages.length === 0) {
      showError('No images to download', 'Please compress images first')
      return
    }

    if (completedImages.length === 1) {
      downloadSingle(completedImages[0])
      return
    }

    // Create ZIP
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

    success('Download successful', [{ label: 'Image Count', value: completedImages.length }])
  }

  // Remove image
  const removeImage = (id: string) => {
    setImages(images.filter(img => img.id !== id))
    if (selectedImage?.id === id) {
      setSelectedImage(null)
    }
  }

  // Clear all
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
            {t('ui.common.clickToUpload')} or drag images
          </p>
          <p className="text-sm text-gray-500">
            Support JPG, PNG, WebP, GIF formats, batch upload supported
          </p>
        </label>
      </div>

      {/* Settings Panel */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">Compression Settings</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Compression quality */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Compression Quality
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
                  {quality === 'high' && 'High'}
                  {quality === 'medium' && 'Medium'}
                  {quality === 'low' && 'Low'}
                  {quality === 'custom' && 'Custom'}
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
                  <span>Low Quality</span>
                  <span>{Math.round(settings.customQuality * 100)}%</span>
                  <span>High Quality</span>
                </div>
              </div>
            )}
          </div>

          {/* Output format */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Output Format
            </label>
            <select
              value={settings.format}
              onChange={(e) => setSettings({ ...settings, format: e.target.value as any })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="original">Keep Original Format</option>
              <option value="jpeg">JPEG</option>
              <option value="png">PNG</option>
              <option value="webp">WebP</option>
            </select>
          </div>

          {/* Size limit */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Max Width/Height (px)
            </label>
            <input
              type="number"
              value={settings.maxWidthOrHeight || ''}
              onChange={(e) => setSettings({
                ...settings,
                maxWidthOrHeight: e.target.value ? parseInt(e.target.value) : undefined
              })}
              placeholder="No limit"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">Leave empty for no size limit</p>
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
                    {/* Thumbnail */}
                    <img
                      src={img.originalPreview}
                      alt={img.file.name}
                      className="w-16 h-16 object-cover rounded"
                    />

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {img.file.name}
                      </div>
                      <div className="text-xs text-gray-500 mt-1 space-x-3">
                        <span>Original: {formatFileSize(img.originalSize)}</span>
                        {img.compressedSize && (
                          <>
                            <span>→</span>
                            <span className="text-green-600 font-medium">
                              Compressed: {formatFileSize(img.compressedSize)}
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

                    {/* Status icon */}
                    <div className="flex items-center gap-2">
                      {img.status === 'completed' && (
                        <CheckCircle className="h-5 w-5 text-green-600" />
                      )}
                      {img.status === 'compressing' && (
                        <Loader2 className="h-5 w-5 text-blue-600 animate-spin" />
                      )}
                      
                      {/* Action buttons */}
                      {img.status === 'completed' && (
                        <>
                          <button
                            onClick={() => setSelectedImage(img)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                            title="Preview Comparison"
                          >
                            <ZoomIn size={16} />
                          </button>
                          <button
                            onClick={() => downloadSingle(img)}
                            className="p-1 text-green-600 hover:bg-green-50 rounded"
                            title="Download"
                          >
                            <Download size={16} />
                          </button>
                        </>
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
                <span>Compressing: {progress.currentFileName}</span>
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
                  {t('ui.common.processing')}
                </>
              ) : (
                <>
                  <TrendingDown className="h-5 w-5" />
                  Start Compress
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
                {t('ui.common.downloadAll')}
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
              <h3 className="font-medium text-gray-900">Compression Comparison</h3>
              <button
                onClick={() => setSelectedImage(null)}
                className="text-gray-500 hover:text-gray-700"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Original image */}
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2">
                  Original ({formatFileSize(selectedImage.originalSize)})
                </div>
                <img
                  src={selectedImage.originalPreview}
                  alt="Original"
                  className="w-full rounded border border-gray-200"
                />
              </div>

              {/* Compressed */}
              <div>
                <div className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <span>Compressed ({formatFileSize(selectedImage.compressedSize || 0)})</span>
                  <span className="text-green-600">
                    -{selectedImage.compressionRatio?.toFixed(1)}%
                  </span>
                </div>
                <img
                  src={selectedImage.compressedPreview}
                  alt="Compressed"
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
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Support batch compression of multiple images</li>
            <li>• Choose different compression quality (high/medium/low/custom)</li>
            <li>• Support max width/height limits with automatic proportional scaling</li>
            <li>• Convert image formats (JPEG, PNG, WebP)</li>
            <li>• Real-time preview of before/after compression</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

