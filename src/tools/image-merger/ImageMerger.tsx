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
import { useTranslation } from '../../i18n'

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
  const { t } = useTranslation()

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
      if (!isImage) showError(t('ui.common.fileTypeError'), `"${file.name}" is not an image file`)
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
    success('Images added', [{ label: 'Count', value: validFiles.length }])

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
              reject(new Error('Merge failed'))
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
      showError('Insufficient images', 'At least 2 images are required for merging')
      return
    }

    setIsProcessing(true)

    try {
      const mergeResult = await mergeImages()
      setResult(mergeResult)
      success('Merge complete', [
        { label: 'Size', value: `${mergeResult.width} × ${mergeResult.height}` },
        { label: t('ui.common.fileSize'), value: formatFileSize(mergeResult.fileSize) }
      ])
    } catch (error) {
      showError(t('ui.common.mergeFailed'), (error as Error).message)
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
            {t('ui.common.clickToUpload')}
          </p>
          <p className="text-sm text-gray-500">
            Support batch upload, at least 2 images required
          </p>
        </label>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">Merge Settings</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Merge Direction
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'horizontal' as MergeDirection, label: 'Horizontal', icon: ArrowRight },
                { value: 'vertical' as MergeDirection, label: 'Vertical', icon: ArrowDown },
                { value: 'grid' as MergeDirection, label: 'Grid', icon: Grid3x3 }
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
                Grid Columns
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
                Alignment
              </label>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { value: 'start' as AlignMode, label: 'Start' },
                  { value: 'center' as AlignMode, label: 'Center' },
                  { value: 'end' as AlignMode, label: 'End' },
                  { value: 'stretch' as AlignMode, label: 'Stretch' }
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
              Spacing (pixels)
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
                <span>Background Color</span>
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
              Uniform Size (stretch to same size)
            </label>
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="font-medium mb-3">Image List ({images.length})</h3>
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
            <span>Merge Complete!</span>
          </div>
          <div className="mb-3">
            <img
              src={result.preview}
              alt="Merge Result"
              className="max-w-full h-auto border border-gray-200 rounded"
              style={{ maxHeight: '400px' }}
            />
          </div>
          <ul className="text-sm text-green-700 space-y-1 mb-3">
            <li>Size: {result.width} × {result.height}</li>
            <li>{t('ui.common.fileSize')}: {formatFileSize(result.fileSize)}</li>
          </ul>
          <button
            onClick={handleDownload}
            className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
          >
            <Download className="h-5 w-5" />
            {t('ui.common.download')} Merged Image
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
            {t('ui.common.processing')}
          </>
        ) : (
          <>
            <Grid3x3 className="h-5 w-5" />
            Start Merge
          </>
        )}
      </button>

      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Support horizontal, vertical, and grid merge modes</li>
            <li>• Customize image spacing and background color</li>
            <li>• Support multiple alignment modes (start, center, end, stretch)</li>
            <li>• Choose uniform size or maintain original proportions</li>
            <li>• Drag to adjust image order</li>
            <li>• {t('ui.common.allProcessingDoneLocallyBrowser')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

