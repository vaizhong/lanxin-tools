import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  Settings,
  Type,
  ImageIcon,
  Droplet
} from 'lucide-react'
import JSZip from 'jszip'
import type {
  ImageFile,
  WatermarkSettings,
  WatermarkType,
  WatermarkPosition
} from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function ImageWatermark() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<WatermarkSettings>({
    type: 'text',
    text: 'Watermark Text',
    fontSize: 48,
    fontColor: '#FFFFFF',
    fontFamily: 'Arial',
    position: 'bottom-right',
    opacity: 0.5,
    rotation: 0,
    offsetX: 20,
    offsetY: 20
  })
  const [isProcessing, setIsProcessing] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const watermarkImageInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  useEffect(() => {
    setImages(images.map(img => ({
      ...img,
      watermarkedBlob: undefined,
      watermarkedPreview: undefined,
      status: 'pending'
    })))
  }, [settings]) // eslint-disable-line react-hooks/exhaustive-deps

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
        height,
        status: 'pending'
      })
    }

    setImages([...images, ...newImages])
    success('Images added', [{ label: 'Count', value: validFiles.length }])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [images, showError, success])

  const handleWatermarkImageChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const { preview } = await loadImage(file)
    setSettings({ ...settings, imageFile: file, imagePreview: preview })
  }, [settings])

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

  const applyWatermark = async (imageFile: ImageFile): Promise<{ blob: Blob; preview: string }> => {
    return new Promise(async (resolve, reject) => {
      const img = new Image()
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          const ctx = canvas.getContext('2d')!

          ctx.drawImage(img, 0, 0)

          if (settings.type === 'text') {
            await applyTextWatermark(ctx, img.width, img.height)
          } else {
            await applyImageWatermark(ctx, img.width, img.height)
          }

          canvas.toBlob(
            (blob) => {
              if (!blob) {
                reject(new Error('Watermark addition failed'))
                return
              }
              const preview = canvas.toDataURL('image/png', 0.95)
              resolve({ blob, preview })
            },
            'image/png',
            0.95
          )
        } catch (error) {
          reject(error)
        }
      }
      img.onerror = () => reject(new Error('Image loading failed'))
      img.src = imageFile.preview
    })
  }

  const applyTextWatermark = async (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    ctx.save()
    ctx.globalAlpha = settings.opacity
    ctx.fillStyle = settings.fontColor!
    ctx.font = `${settings.fontSize}px ${settings.fontFamily}`

    if (settings.position === 'tile') {
      const spacing = settings.tileSpacing || 200
      ctx.rotate((settings.rotation! * Math.PI) / 180)
      for (let x = 0; x < width * 2; x += spacing) {
        for (let y = 0; y < height * 2; y += spacing) {
          ctx.fillText(settings.text!, x, y)
        }
      }
    } else {
      const metrics = ctx.measureText(settings.text!)
      const textWidth = metrics.width
      const textHeight = settings.fontSize!

      let x = settings.offsetX!
      let y = height - settings.offsetY!

      if (settings.position.includes('center')) {
        x = (width - textWidth) / 2
      } else if (settings.position.includes('right')) {
        x = width - textWidth - settings.offsetX!
      }

      if (settings.position.includes('top')) {
        y = textHeight + settings.offsetY!
      } else if (settings.position === 'center') {
        y = height / 2
      }

      ctx.fillText(settings.text!, x, y)
    }

    ctx.restore()
  }

  const applyImageWatermark = async (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    if (!settings.imagePreview) return

    const watermarkImg = new Image()
    await new Promise((resolve, reject) => {
      watermarkImg.onload = resolve
      watermarkImg.onerror = reject
      watermarkImg.src = settings.imagePreview!
    })

    ctx.save()
    ctx.globalAlpha = settings.opacity

    const wmWidth = watermarkImg.width
    const wmHeight = watermarkImg.height

    let x = settings.offsetX!
    let y = height - wmHeight - settings.offsetY!

    if (settings.position.includes('center')) {
      x = (width - wmWidth) / 2
    } else if (settings.position.includes('right')) {
      x = width - wmWidth - settings.offsetX!
    }

    if (settings.position.includes('top')) {
      y = settings.offsetY!
    } else if (settings.position === 'center') {
      y = (height - wmHeight) / 2
    }

    ctx.drawImage(watermarkImg, x, y)
    ctx.restore()
  }

  const handleApply = async () => {
    if (images.length === 0) return
    if (settings.type === 'text' && !settings.text) {
      showError('Please enter watermark text', '')
      return
    }
    if (settings.type === 'image' && !settings.imageFile) {
      showError('Please select watermark image', '')
      return
    }

    setIsProcessing(true)
    const updatedImages = [...images]

    for (let i = 0; i < updatedImages.length; i++) {
      updatedImages[i] = { ...updatedImages[i], status: 'processing' }
      setImages([...updatedImages])

      try {
        const { blob, preview } = await applyWatermark(updatedImages[i])
        updatedImages[i] = {
          ...updatedImages[i],
          watermarkedBlob: blob,
          watermarkedPreview: preview,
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
    success('Watermark addition complete', [{ label: t('ui.common.success'), value: successCount }])
  }

  const downloadSingle = (img: ImageFile) => {
    if (!img.watermarkedBlob) return
    const url = URL.createObjectURL(img.watermarkedBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = img.file.name.replace(/\.[^.]+$/, '_watermarked.png')
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const downloadAll = async () => {
    const completed = images.filter(img => img.watermarkedBlob)
    if (completed.length === 0) return
    if (completed.length === 1) {
      downloadSingle(completed[0])
      return
    }

    const zip = new JSZip()
    completed.forEach(img => {
      if (img.watermarkedBlob) {
        const name = img.file.name.replace(/\.[^.]+$/, '_watermarked.png')
        zip.file(name, img.watermarkedBlob)
      }
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `watermarked_images_${Date.now()}.zip`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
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
          <p className="text-lg font-medium text-gray-900 mb-2">{t('ui.common.clickToUpload')}</p>
          <p className="text-sm text-gray-500">Support batch upload</p>
        </label>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-4">
          <Settings className="h-5 w-5 text-gray-700" />
          <h3 className="font-medium text-gray-900">Watermark Settings</h3>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.watermarkType')}</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'text' as WatermarkType, label: t('ui.common.text'), icon: Type },
                { value: 'image' as WatermarkType, label: t('ui.common.image'), icon: ImageIcon }
              ].map(({ value, label, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setSettings({ ...settings, type: value })}
                  className={`
                    flex items-center justify-center gap-2 px-4 py-2 rounded-lg border
                    ${settings.type === value ? 'border-black bg-black text-white' : 'border-gray-200'}
                  `}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {settings.type === 'text' ? (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Watermark Text</label>
                <input
                  type="text"
                  value={settings.text}
                  onChange={(e) => setSettings({ ...settings, text: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.fontSize')}</label>
                  <input
                    type="number"
                    min="12"
                    max="200"
                    value={settings.fontSize}
                    onChange={(e) => setSettings({ ...settings, fontSize: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.textColor')}</label>
                  <input
                    type="color"
                    value={settings.fontColor}
                    onChange={(e) => setSettings({ ...settings, fontColor: e.target.value })}
                    className="w-full h-10 border border-gray-300 rounded-lg cursor-pointer"
                  />
                </div>
              </div>
            </>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Watermark Image</label>
              <input
                ref={watermarkImageInputRef}
                type="file"
                accept="image/*"
                onChange={handleWatermarkImageChange}
                className="hidden"
                id="watermark-image"
              />
              <label
                htmlFor="watermark-image"
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg cursor-pointer hover:border-gray-400 text-center"
              >
                {settings.imageFile ? settings.imageFile.name : 'Select Image'}
              </label>
              {settings.imagePreview && (
                <img src={settings.imagePreview} alt="Watermark Preview" className="mt-2 max-h-32 border rounded" />
              )}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">位置</label>
            <select
              value={settings.position}
              onChange={(e) => setSettings({ ...settings, position: e.target.value as WatermarkPosition })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg"
            >
              <option value="top-left">Top Left</option>
              <option value="top-center">Top Center</option>
              <option value="top-right">Top Right</option>
              <option value="center-left">Center Left</option>
              <option value="center">Center</option>
              <option value="center-right">Center Right</option>
              <option value="bottom-left">Bottom Left</option>
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
              {settings.type === 'text' && <option value="tile">Tile</option>}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Opacity ({Math.round(settings.opacity * 100)}%)
            </label>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={settings.opacity}
              onChange={(e) => setSettings({ ...settings, opacity: parseFloat(e.target.value) })}
              className="w-full"
            />
          </div>
        </div>
      </div>

      {images.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-4">
          <h3 className="font-medium mb-3">Image List ({images.length} images)</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {images.map(img => (
              <div key={img.id} className="relative border rounded">
                <img src={img.preview} alt="" className="w-full h-32 object-cover rounded" />
                {img.status === 'completed' && (
                  <div className="absolute top-1 right-1 bg-green-600 text-white rounded-full p-1">
                    <CheckCircle size={16} />
                  </div>
                )}
                {img.status === 'processing' && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center rounded">
                    <Loader2 className="h-8 w-8 text-white animate-spin" />
                  </div>
                )}
                <button
                  onClick={() => setImages(images.filter(i => i.id !== img.id))}
                  className="absolute top-1 left-1 bg-red-600 text-white rounded-full p-1"
                >
                  <Trash2 size={14} />
                </button>
                {img.status === 'completed' && (
                  <button
                    onClick={() => downloadSingle(img)}
                    className="absolute bottom-1 right-1 bg-blue-600 text-white rounded px-2 py-1 text-xs"
                  >
                    <Download size={12} />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-3">
        <button
          onClick={handleApply}
          disabled={images.length === 0 || isProcessing || images.every(img => img.status === 'completed')}
          className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
        >
          {isProcessing ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              {t('ui.common.processing')}
            </>
          ) : (
            <>
              <Droplet className="h-5 w-5" />
              {t('ui.common.addWatermark')}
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

      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• {t('ui.common.supportTextAndImageWatermark')}</li>
            <li>• {t('ui.common.supportMultiplePositions')}</li>
            <li>• {t('ui.common.adjustOpacityAndColor')}</li>
            <li>• {t('ui.common.supportBatchWatermark')}</li>
            <li>• {t('ui.common.allProcessingDoneLocallyBrowser')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

