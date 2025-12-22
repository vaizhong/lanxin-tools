/**
 * 图片马赛克/模糊工具
 * 功能：马赛克、高斯模糊、像素化、涂抹效果
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Shield, Trash2, Download, MousePointer2 } from 'lucide-react'
import JSZip from 'jszip'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type {
  ImageFile,
  MosaicSettings,
  MosaicResult,
  MosaicProgress,
  MosaicArea,
} from './types'
import { MOSAIC_TYPES, OUTPUT_FORMATS } from './types'

export default function ImageMosaic() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)
  const originalImageDataRef = useRef<ImageData | null>(null)
  const isDrawingRef = useRef(false)
  const startPosRef = useRef<{ x: number; y: number } | null>(null)

  // 状态管理
  const [files, setFiles] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<MosaicSettings>({
    type: 'mosaic',
    intensity: 10,
    size: 10,
    blurRadius: 10,
    outputFormat: 'png',
    quality: 0.92,
  })
  const [results, setResults] = useState<MosaicResult[]>([])
  const [progress, setProgress] = useState<MosaicProgress | null>(null)
  const [processing, setProcessing] = useState(false)
  const [currentImageIndex, setCurrentImageIndex] = useState(0)
  const [mosaicAreas, setMosaicAreas] = useState<MosaicArea[]>([])

  // 清除结果
  useEffect(() => {
    setResults([])
    setMosaicAreas([])
    originalImageDataRef.current = null
  }, [files, currentImageIndex])

  // 文件上传处理
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files || [])
      if (selectedFiles.length === 0) return

      const imageFiles: ImageFile[] = []

      for (const file of selectedFiles) {
        if (!file.type.startsWith('image/')) {
          showError(t('ui.common.fileTypeError'))
          continue
        }

        try {
          const img = await loadImage(file)
          imageFiles.push({
            file,
            preview: URL.createObjectURL(file),
            originalWidth: img.width,
            originalHeight: img.height,
          })
        } catch (err) {
          showError(t('ui.common.imageLoadFailed'))
        }
      }

      setFiles(imageFiles)
      setCurrentImageIndex(0)
      setMosaicAreas([])
      success(`图片加载成功: ${imageFiles.length} 张`)
    },
    [success, showError]
  )

  // 加载图片
  const loadImage = (file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = URL.createObjectURL(file)
    })
  }

  // 初始化Canvas
  const initCanvas = useCallback(() => {
    if (!files[currentImageIndex] || !canvasRef.current || !imageRef.current) return

    const canvas = canvasRef.current
    const img = imageRef.current
    const ctx = canvas.getContext('2d')!

    const maxWidth = 800
    const maxHeight = 600
    let width = img.width
    let height = img.height

    if (width > maxWidth || height > maxHeight) {
      const scale = Math.min(maxWidth / width, maxHeight / height)
      width = width * scale
      height = height * scale
    }

    canvas.width = width
    canvas.height = height
    ctx.drawImage(img, 0, 0, width, height)
    
    // 保存原始图片数据用于实时预览
    originalImageDataRef.current = ctx.getImageData(0, 0, width, height)
  }, [files, currentImageIndex])

  // 应用马赛克效果（支持预览和最终处理）
  const applyMosaic = useCallback((
    ctx: CanvasRenderingContext2D,
    area: MosaicArea,
    settings: MosaicSettings
  ) => {
    // 确保区域在Canvas范围内
    const canvas = ctx.canvas
    const x = Math.max(0, Math.min(area.x, canvas.width - 1))
    const y = Math.max(0, Math.min(area.y, canvas.height - 1))
    const width = Math.min(area.width, canvas.width - x)
    const height = Math.min(area.height, canvas.height - y)

    if (width <= 0 || height <= 0) return

    const imageData = ctx.getImageData(x, y, width, height)
    const data = imageData.data

    if (settings.type === 'blur') {
      applyBlurEffect(ctx, { x, y, width, height }, settings.blurRadius)
      return // blur直接操作ctx，不需要putImageData
    }

    switch (settings.type) {
      case 'mosaic':
        applyMosaicEffect(data, width, height, settings.size)
        break
      case 'pixelate':
        applyPixelateEffect(data, width, height, settings.size)
        break
      case 'smudge':
        applySmudgeEffect(data, width, height, settings.intensity)
        break
    }

    ctx.putImageData(imageData, x, y)
  }, [])

  // 实时预览：应用所有效果到Canvas
  const applyPreviewEffects = useCallback(() => {
    if (!canvasRef.current || !originalImageDataRef.current || mosaicAreas.length === 0) {
      return
    }

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')!

    // 恢复原始图片
    ctx.putImageData(originalImageDataRef.current, 0, 0)

    // 应用所有已选择的区域效果
    for (const area of mosaicAreas) {
      applyMosaic(ctx, area, settings)
    }
  }, [mosaicAreas, settings, applyMosaic])

  // 当区域或设置改变时，更新预览
  useEffect(() => {
    if (mosaicAreas.length > 0 && originalImageDataRef.current) {
      applyPreviewEffects()
    } else if (originalImageDataRef.current && canvasRef.current) {
      // 如果没有区域，恢复原始图片
      const ctx = canvasRef.current.getContext('2d')!
      ctx.putImageData(originalImageDataRef.current, 0, 0)
    }
  }, [mosaicAreas, settings, applyPreviewEffects])

  // 图片加载完成
  const handleImageLoad = useCallback(() => {
    initCanvas()
  }, [initCanvas])

  // Canvas鼠标事件 - 绘制选择区域
  const handleCanvasMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current) return

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width))
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height))

    isDrawingRef.current = true
    startPosRef.current = { x, y }
  }, [])

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !startPosRef.current || !canvasRef.current) return

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width))
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height))

    const startX = startPosRef.current.x
    const startY = startPosRef.current.y

    // 恢复原始图片并应用已有效果，然后绘制选择框
    if (originalImageDataRef.current) {
      const ctx = canvas.getContext('2d')!
      ctx.putImageData(originalImageDataRef.current, 0, 0)
      
      // 应用已有区域的效果
      for (const area of mosaicAreas) {
        applyMosaic(ctx, area, settings)
      }
      
      // 绘制当前选择框
      ctx.strokeStyle = '#3B82F6'
      ctx.lineWidth = 2
      ctx.setLineDash([5, 5])
      ctx.strokeRect(
        Math.min(startX, x),
        Math.min(startY, y),
        Math.abs(x - startX),
        Math.abs(y - startY)
      )
    }
  }, [mosaicAreas, settings, applyMosaic])

  const handleCanvasMouseUp = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !startPosRef.current || !canvasRef.current) return

    const canvas = canvasRef.current
    const rect = canvas.getBoundingClientRect()
    const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width))
    const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height))

    const startX = startPosRef.current.x
    const startY = startPosRef.current.y

    const area: MosaicArea = {
      x: Math.min(startX, x),
      y: Math.min(startY, y),
      width: Math.abs(x - startX),
      height: Math.abs(y - startY),
    }

    if (area.width > 5 && area.height > 5) {
      setMosaicAreas((prev) => [...prev, area])
      // 注意：useEffect会自动触发预览更新
    }

    isDrawingRef.current = false
    startPosRef.current = null
    // 不再调用initCanvas，让useEffect处理预览
  }, [])

  // 删除选择区域
  const handleRemoveArea = (index: number) => {
    setMosaicAreas((prev) => prev.filter((_, i) => i !== index))
    // useEffect会自动更新预览
  }

  // 清空所有区域
  const handleClearAreas = () => {
    setMosaicAreas([])
    // useEffect会自动恢复原始图片
  }

  // 处理图片
  const handleProcess = useCallback(async () => {
    if (files.length === 0) {
      showError(t('ui.common.pleaseUploadImageFirst'))
      return
    }

    setProcessing(true)
    const newResults: MosaicResult[] = []

    for (let i = 0; i < files.length; i++) {
      const imageFile = files[i]
      setProgress({
        current: i + 1,
        total: files.length,
        fileName: imageFile.file.name,
      })

      try {
        const img = await loadImage(imageFile.file)
        const areas = i === currentImageIndex ? mosaicAreas : []
        const result = await processImage(img, imageFile.file.name, areas)
        newResults.push(result)
      } catch (err) {
        showError(t('ui.common.processingFailed'))
      }
    }

    setResults(newResults)
    setProgress(null)
    setProcessing(false)

    success(`处理完成: ${newResults.length} 张`)
  }, [files, settings, mosaicAreas, currentImageIndex, success, showError])

  // 处理单张图片
  const processImage = async (
    img: HTMLImageElement,
    fileName: string,
    areas: MosaicArea[]
  ): Promise<MosaicResult> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    canvas.width = img.width
    canvas.height = img.height
    ctx.drawImage(img, 0, 0)

    // 如果没有指定区域，处理整张图片
    const processAreas = areas.length > 0 ? areas : [{ x: 0, y: 0, width: img.width, height: img.height }]

    for (const area of processAreas) {
      // 确保区域在Canvas范围内
      const x = Math.max(0, Math.min(area.x, canvas.width - 1))
      const y = Math.max(0, Math.min(area.y, canvas.height - 1))
      const width = Math.min(area.width, canvas.width - x)
      const height = Math.min(area.height, canvas.height - y)

      if (width <= 0 || height <= 0) continue

      const imageData = ctx.getImageData(x, y, width, height)
      const data = imageData.data

      if (settings.type === 'blur') {
        applyBlurEffect(ctx, { x, y, width, height }, settings.blurRadius)
        continue
      }

      switch (settings.type) {
        case 'mosaic':
          applyMosaicEffect(data, width, height, settings.size)
          break
        case 'pixelate':
          applyPixelateEffect(data, width, height, settings.size)
          break
        case 'smudge':
          applySmudgeEffect(data, width, height, settings.intensity)
          break
      }

      ctx.putImageData(imageData, x, y)
    }

    // 转换为Blob
    const mimeType = `image/${settings.outputFormat}`
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b)
          else reject(new Error('Canvas转换失败'))
        },
        mimeType,
        settings.quality
      )
    })

    return {
      originalFile: fileName,
      processedBlob: blob,
      blobUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      fileSize: blob.size,
    }
  }

  // 马赛克效果
  const applyMosaicEffect = (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    blockSize: number
  ) => {
    for (let y = 0; y < height; y += blockSize) {
      for (let x = 0; x < width; x += blockSize) {
        let r = 0,
          g = 0,
          b = 0,
          count = 0

        // 计算块的平均颜色
        for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
          for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
            const idx = ((y + dy) * width + (x + dx)) * 4
            r += data[idx]
            g += data[idx + 1]
            b += data[idx + 2]
            count++
          }
        }

        r = Math.floor(r / count)
        g = Math.floor(g / count)
        b = Math.floor(b / count)

        // 填充块
        for (let dy = 0; dy < blockSize && y + dy < height; dy++) {
          for (let dx = 0; dx < blockSize && x + dx < width; dx++) {
            const idx = ((y + dy) * width + (x + dx)) * 4
            data[idx] = r
            data[idx + 1] = g
            data[idx + 2] = b
          }
        }
      }
    }
  }

  // 模糊效果（使用Canvas filter）
  const applyBlurEffect = (
    ctx: CanvasRenderingContext2D,
    area: MosaicArea,
    radius: number
  ) => {
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = area.width
    tempCanvas.height = area.height
    const tempCtx = tempCanvas.getContext('2d')!

    tempCtx.drawImage(
      ctx.canvas,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      area.width,
      area.height
    )

    tempCtx.filter = `blur(${radius}px)`
    tempCtx.drawImage(tempCanvas, 0, 0)

    ctx.drawImage(tempCanvas, area.x, area.y)
    ctx.filter = 'none'
  }

  // 像素化效果
  const applyPixelateEffect = (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    pixelSize: number
  ) => {
    applyMosaicEffect(data, width, height, pixelSize)
  }

  // 涂抹效果
  const applySmudgeEffect = (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    intensity: number
  ) => {
    const temp = new Uint8ClampedArray(data)

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const idx = (y * width + x) * 4
        const factor = intensity / 10

        // 与周围像素混合
        for (let c = 0; c < 3; c++) {
          let sum = 0
          let count = 0

          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const nIdx = ((y + dy) * width + (x + dx)) * 4 + c
              sum += temp[nIdx]
              count++
            }
          }

          data[idx + c] = Math.round(temp[idx + c] * (1 - factor) + (sum / count) * factor)
        }
      }
    }
  }

  // 下载单张
  const handleDownloadSingle = (result: MosaicResult) => {
    const link = document.createElement('a')
    link.href = result.blobUrl
    const ext = settings.outputFormat
    link.download = `mosaic_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
    link.click()
  }

  // 下载全部（ZIP）
  const handleDownloadAll = async () => {
    if (results.length === 0) return

    const zip = new JSZip()
    const ext = settings.outputFormat
    results.forEach((result) => {
      const fileName = `mosaic_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
      zip.file(fileName, result.processedBlob)
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(zipBlob)
    link.download = `mosaic_images_${Date.now()}.zip`
    link.click()

    success(`下载成功: ${results.length} 张`)
  }

  // 清空文件
  const handleClear = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    results.forEach((r) => URL.revokeObjectURL(r.blobUrl))
    setFiles([])
    setResults([])
    setMosaicAreas([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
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
          <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-lg font-medium mb-2">点击上传图片</p>
          <p className="text-sm text-gray-500">支持 JPG、PNG、GIF、WebP 等格式</p>
          <p className="text-sm text-gray-500">支持批量上传</p>
        </label>
      </div>

      {/* 已上传文件列表 */}
      {files.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">{t('ui.common.uploadedImages')} ({files.length})</h3>
            <button
              onClick={handleClear}
              className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              {t('ui.common.clearImages')}
            </button>
          </div>
          <div className="grid grid-cols-6 gap-2">
            {files.map((file, index) => (
              <button
                key={index}
                onClick={() => {
                  setCurrentImageIndex(index)
                  setMosaicAreas([])
                }}
                className={`relative group ${
                  index === currentImageIndex ? 'ring-2 ring-blue-500' : ''
                }`}
              >
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-full h-20 object-cover rounded border border-gray-200"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 图片预览和选择区域 */}
      {files.length > 0 && files[currentImageIndex] && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">
              {t('ui.common.imagePreviewMosaic')} ({currentImageIndex + 1} / {files.length})
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleClearAreas}
                className="text-sm text-gray-600 hover:text-gray-700"
              >
                {t('ui.common.clearSelectedAreas')}
              </button>
            </div>
          </div>

          <div className="relative inline-block">
            <img
              ref={imageRef}
              src={files[currentImageIndex].preview}
              alt={t('ui.common.imagePreviewMosaic')}
              onLoad={handleImageLoad}
              className="hidden"
            />
            <canvas
              ref={canvasRef}
              onMouseDown={handleCanvasMouseDown}
              onMouseMove={handleCanvasMouseMove}
              onMouseUp={handleCanvasMouseUp}
              className="max-w-full h-auto rounded border border-gray-200 cursor-crosshair hover:ring-2 hover:ring-blue-500 transition-all"
              style={{ maxHeight: '600px' }}
            />
            <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs flex items-center gap-1">
              <MousePointer2 className="w-3 h-3" />
              {t('ui.common.dragToSelect')}
            </div>
          </div>

          {/* 选择区域列表 */}
          {mosaicAreas.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-sm font-medium">{t('ui.common.selectedAreas')} ({mosaicAreas.length})</p>
              <div className="flex flex-wrap gap-2">
                {mosaicAreas.map((area, index) => (
                  <div
                    key={index}
                    className="bg-blue-50 border border-blue-200 rounded px-3 py-1 text-sm flex items-center gap-2"
                  >
                    <span>
                      ({area.x}, {area.y}) {area.width}×{area.height}
                    </span>
                    <button
                      onClick={() => handleRemoveArea(index)}
                      className="text-red-600 hover:text-red-700"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 设置区域 */}
      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">{t('ui.common.effectSettings')}</h3>

          <div className="space-y-6">
            {/* 效果类型 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.effectType')}</label>
              <div className="grid grid-cols-4 gap-2">
                {MOSAIC_TYPES.map((type) => (
                  <button
                    key={type.value}
                    onClick={() => setSettings({ ...settings, type: type.value })}
                    className={`px-4 py-3 rounded border transition-colors text-left ${
                      settings.type === type.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    <div className="font-medium text-sm">{type.label}</div>
                    <div
                      className={`text-xs mt-1 ${
                        settings.type === type.value ? 'text-blue-100' : 'text-gray-500'
                      }`}
                    >
                      {type.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 马赛克块大小 */}
            {(settings.type === 'mosaic' || settings.type === 'pixelate') && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  块大小: {settings.size}px
                </label>
                <input
                  type="range"
                  min="2"
                  max="50"
                  value={settings.size}
                  onChange={(e) => setSettings({ ...settings, size: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            )}

            {/* 模糊半径 */}
            {settings.type === 'blur' && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  模糊半径: {settings.blurRadius}px
                </label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={settings.blurRadius}
                  onChange={(e) =>
                    setSettings({ ...settings, blurRadius: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            )}

            {/* 涂抹强度 */}
            {settings.type === 'smudge' && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  涂抹强度: {settings.intensity}
                </label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={settings.intensity}
                  onChange={(e) =>
                    setSettings({ ...settings, intensity: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            )}

            {/* 输出格式 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.outputFormat')}</label>
              <div className="grid grid-cols-3 gap-2">
                {OUTPUT_FORMATS.map((format) => (
                  <button
                    key={format.value}
                    onClick={() => setSettings({ ...settings, outputFormat: format.value })}
                    className={`px-4 py-2 rounded border transition-colors ${
                      settings.outputFormat === format.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {format.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 处理按钮 */}
          <button
            onClick={handleProcess}
            disabled={processing}
            className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
          >
            {processing ? (
              <>{t('ui.common.processing')}</>
            ) : (
              <>
                <Shield className="w-5 h-5" />
                {t('ui.common.startProcessing')}
              </>
            )}
          </button>
        </div>
      )}

      {/* 进度显示 */}
      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">{t('ui.common.processingFileMosaic')}: {progress.fileName}</span>
            <span className="text-sm text-gray-600">
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* 处理结果 */}
      {results.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">{t('ui.common.processCompleteMosaic')}</h3>
            <button
              onClick={handleDownloadAll}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t('ui.common.downloadAllZip')}
            </button>
          </div>

          <div className="space-y-3">
            {results.map((result, index) => (
              <div
                key={index}
                className="bg-white border border-gray-200 rounded p-3 flex items-center gap-4"
              >
                <img
                  src={result.blobUrl}
                  alt={result.originalFile}
                  className="w-16 h-16 object-cover rounded border border-gray-200"
                />
                <div className="flex-1">
                  <p className="font-medium text-sm">{result.originalFile}</p>
                  <p className="text-xs text-gray-600">
                    {result.width} × {result.height} px · {formatFileSize(result.fileSize)}
                  </p>
                </div>
                <button
                  onClick={() => handleDownloadSingle(result)}
                  className="bg-blue-500 text-white px-3 py-1.5 rounded hover:bg-blue-600 flex items-center gap-1 text-sm"
                >
                  <Download className="w-4 h-4" />
                  下载
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

