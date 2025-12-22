/**
 * 图片滤镜工具
 * 功能：15种预设滤镜，自定义参数调节
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Wand2, Trash2, Download } from 'lucide-react'
import JSZip from 'jszip'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type {
  ImageFile,
  FilterSettings,
  FilterResult,
  FilterProgress,
} from './types'
import { FILTER_PRESETS, OUTPUT_FORMATS } from './types'

export default function ImageFilter() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 状态管理
  const [files, setFiles] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<FilterSettings>({
    selectedFilter: 'none',
    brightness: 100,
    contrast: 100,
    saturation: 100,
    hue: 0,
    blur: 0,
    outputFormat: 'png',
    quality: 0.92,
  })
  const [results, setResults] = useState<FilterResult[]>([])
  const [progress, setProgress] = useState<FilterProgress | null>(null)
  const [processing, setProcessing] = useState(false)
  const [previewIndex, setPreviewIndex] = useState(0)

  // 清除结果
  useEffect(() => {
    setResults([])
  }, [files, settings])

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
          showError('图片加载失败')
        }
      }

      setFiles(imageFiles)
      setPreviewIndex(0)
      success('图片加载成功', [{ label: '数量', value: `${imageFiles.length} 张` }])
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

  // 应用滤镜
  const handleApplyFilter = useCallback(async () => {
    if (files.length === 0) {
      showError('请先上传图片')
      return
    }

    setProcessing(true)
    const newResults: FilterResult[] = []

    for (let i = 0; i < files.length; i++) {
      const imageFile = files[i]
      setProgress({
        current: i + 1,
        total: files.length,
        fileName: imageFile.file.name,
      })

      try {
        const img = await loadImage(imageFile.file)
        const result = await processImage(img, imageFile.file.name)
        newResults.push(result)
      } catch (err) {
        showError('处理失败')
      }
    }

    setResults(newResults)
    setProgress(null)
    setProcessing(false)

    success('处理完成', [
      { label: '成功', value: `${newResults.length} 张` },
      { label: '失败', value: `${files.length - newResults.length} 张` },
    ])
  }, [files, settings, success, showError])

  // 处理单张图片
  const processImage = async (
    img: HTMLImageElement,
    fileName: string
  ): Promise<FilterResult> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    canvas.width = img.width
    canvas.height = img.height

    // 绘制原图
    ctx.drawImage(img, 0, 0)

    // 应用滤镜
    applyFilter(ctx, canvas.width, canvas.height)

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
      filter: settings.selectedFilter,
    }
  }

  // 应用滤镜到Canvas
  const applyFilter = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data

    switch (settings.selectedFilter) {
      case 'grayscale':
        applyGrayscale(data)
        break
      case 'sepia':
        applySepia(data)
        break
      case 'invert':
        applyInvert(data)
        break
      case 'brightness':
        applyBrightness(data, settings.brightness)
        break
      case 'contrast':
        applyContrast(data, settings.contrast)
        break
      case 'saturate':
        applySaturation(data, settings.saturation)
        break
      case 'hueRotate':
        applyHueRotate(data, settings.hue)
        break
      case 'blur':
        applyBlur(ctx, width, height, settings.blur)
        return // blur已经直接操作ctx
      case 'sharpen':
        applySharpen(ctx, width, height)
        return
      case 'vintage':
        applyVintage(data)
        break
      case 'cold':
        applyColdTone(data)
        break
      case 'warm':
        applyWarmTone(data)
        break
      case 'sketch':
        applySketch(data)
        break
      case 'emboss':
        applyEmboss(ctx, width, height)
        return
      default:
        return
    }

    ctx.putImageData(imageData, 0, 0)
  }

  // 黑白滤镜
  const applyGrayscale = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      data[i] = data[i + 1] = data[i + 2] = gray
    }
  }

  // 复古滤镜
  const applySepia = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      data[i] = Math.min(255, r * 0.393 + g * 0.769 + b * 0.189)
      data[i + 1] = Math.min(255, r * 0.349 + g * 0.686 + b * 0.168)
      data[i + 2] = Math.min(255, r * 0.272 + g * 0.534 + b * 0.131)
    }
  }

  // 反色滤镜
  const applyInvert = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 255 - data[i]
      data[i + 1] = 255 - data[i + 1]
      data[i + 2] = 255 - data[i + 2]
    }
  }

  // 亮度调节
  const applyBrightness = (data: Uint8ClampedArray, brightness: number) => {
    const factor = (brightness - 100) / 100
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, data[i] + factor * 255))
      data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + factor * 255))
      data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + factor * 255))
    }
  }

  // 对比度调节
  const applyContrast = (data: Uint8ClampedArray, contrast: number) => {
    const factor = (259 * (contrast + 255)) / (255 * (259 - contrast))
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, Math.min(255, factor * (data[i] - 128) + 128))
      data[i + 1] = Math.max(0, Math.min(255, factor * (data[i + 1] - 128) + 128))
      data[i + 2] = Math.max(0, Math.min(255, factor * (data[i + 2] - 128) + 128))
    }
  }

  // 饱和度调节
  const applySaturation = (data: Uint8ClampedArray, saturation: number) => {
    const factor = saturation / 100
    for (let i = 0; i < data.length; i += 4) {
      const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
      data[i] = Math.max(0, Math.min(255, gray + (data[i] - gray) * factor))
      data[i + 1] = Math.max(0, Math.min(255, gray + (data[i + 1] - gray) * factor))
      data[i + 2] = Math.max(0, Math.min(255, gray + (data[i + 2] - gray) * factor))
    }
  }

  // 色相旋转
  const applyHueRotate = (data: Uint8ClampedArray, hue: number) => {
    const angle = (hue * Math.PI) / 180
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]

      const rx = 0.213 + cos * 0.787 - sin * 0.213
      const ry = 0.213 - cos * 0.213 + sin * 0.143
      const rz = 0.213 - cos * 0.213 - sin * 0.787

      const gx = 0.715 - cos * 0.715 - sin * 0.715
      const gy = 0.715 + cos * 0.285 + sin * 0.140
      const gz = 0.715 - cos * 0.715 + sin * 0.715

      const bx = 0.072 - cos * 0.072 + sin * 0.928
      const by = 0.072 - cos * 0.072 - sin * 0.283
      const bz = 0.072 + cos * 0.928 + sin * 0.072

      data[i] = Math.max(0, Math.min(255, r * rx + g * gx + b * bx))
      data[i + 1] = Math.max(0, Math.min(255, r * ry + g * gy + b * by))
      data[i + 2] = Math.max(0, Math.min(255, r * rz + g * gz + b * bz))
    }
  }

  // 模糊
  const applyBlur = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    blur: number
  ) => {
    if (blur === 0) return
    ctx.filter = `blur(${blur}px)`
    const tempCanvas = document.createElement('canvas')
    tempCanvas.width = width
    tempCanvas.height = height
    const tempCtx = tempCanvas.getContext('2d')!
    tempCtx.drawImage(ctx.canvas, 0, 0)
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(tempCanvas, 0, 0)
    ctx.filter = 'none'
  }

  // 锐化
  const applySharpen = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data
    const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0]
    applyConvolution(data, width, height, kernel)
    ctx.putImageData(imageData, 0, 0)
  }

  // 浮雕
  const applyEmboss = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const imageData = ctx.getImageData(0, 0, width, height)
    const data = imageData.data
    const kernel = [-2, -1, 0, -1, 1, 1, 0, 1, 2]
    applyConvolution(data, width, height, kernel)
    ctx.putImageData(imageData, 0, 0)
  }

  // 怀旧
  const applyVintage = (data: Uint8ClampedArray) => {
    applySepia(data)
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, data[i] - 20)
      data[i + 2] = Math.min(255, data[i + 2] + 20)
    }
  }

  // 冷色调
  const applyColdTone = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.max(0, data[i] - 20)
      data[i + 2] = Math.min(255, data[i + 2] + 30)
    }
  }

  // 暖色调
  const applyWarmTone = (data: Uint8ClampedArray) => {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.min(255, data[i] + 30)
      data[i + 2] = Math.max(0, data[i + 2] - 20)
    }
  }

  // 素描
  const applySketch = (data: Uint8ClampedArray) => {
    applyGrayscale(data)
    applyInvert(data)
    // 简化版素描效果
    for (let i = 0; i < data.length; i += 4) {
      const avg = (data[i] + data[i + 1] + data[i + 2]) / 3
      const value = avg > 127 ? 255 : 0
      data[i] = data[i + 1] = data[i + 2] = value
    }
  }

  // 卷积核应用
  const applyConvolution = (
    data: Uint8ClampedArray,
    width: number,
    height: number,
    kernel: number[]
  ) => {
    const temp = new Uint8ClampedArray(data)
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        for (let c = 0; c < 3; c++) {
          let sum = 0
          for (let ky = -1; ky <= 1; ky++) {
            for (let kx = -1; kx <= 1; kx++) {
              const idx = ((y + ky) * width + (x + kx)) * 4 + c
              sum += temp[idx] * kernel[(ky + 1) * 3 + (kx + 1)]
            }
          }
          data[(y * width + x) * 4 + c] = Math.max(0, Math.min(255, sum))
        }
      }
    }
  }

  // 下载单张
  const handleDownloadSingle = (result: FilterResult) => {
    const link = document.createElement('a')
    link.href = result.blobUrl
    const ext = settings.outputFormat
    link.download = `filtered_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
    link.click()
  }

  // 下载全部（ZIP）
  const handleDownloadAll = async () => {
    if (results.length === 0) return

    const zip = new JSZip()
    const ext = settings.outputFormat
    results.forEach((result) => {
      const fileName = `filtered_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
      zip.file(fileName, result.processedBlob)
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(zipBlob)
    link.download = `filtered_images_${Date.now()}.zip`
    link.click()

    success(t('ui.common.downloadSuccess'), [{ label: t('ui.common.fileCount'), value: `${results.length} ${t('ui.common.sheets')}` }])
  }

  // 清空文件
  const handleClear = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    results.forEach((r) => URL.revokeObjectURL(r.blobUrl))
    setFiles([])
    setResults([])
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
            <h3 className="font-medium">已上传图片 ({files.length})</h3>
            <button
              onClick={handleClear}
              className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              清空
            </button>
          </div>
          <div className="grid grid-cols-6 gap-3">
            {files.map((file, index) => (
              <div
                key={index}
                onClick={() => setPreviewIndex(index)}
                className={`relative group cursor-pointer ${
                  index === previewIndex ? 'ring-2 ring-blue-500' : ''
                }`}
              >
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-full h-20 object-cover rounded border border-gray-200"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 滤镜预设 */}
      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">滤镜预设</h3>
          <div className="grid grid-cols-5 gap-3">
            {FILTER_PRESETS.map((filter) => (
              <button
                key={filter.value}
                onClick={() => setSettings({ ...settings, selectedFilter: filter.value })}
                className={`px-4 py-3 rounded border transition-colors text-left ${
                  settings.selectedFilter === filter.value
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                <div className="font-medium text-sm">{filter.label}</div>
                <div
                  className={`text-xs mt-1 ${
                    settings.selectedFilter === filter.value ? 'text-blue-100' : 'text-gray-500'
                  }`}
                >
                  {filter.description}
                </div>
              </button>
            ))}
          </div>

          {/* 自定义参数 */}
          <div className="mt-6 space-y-4 pt-6 border-t border-gray-200">
            <h4 className="text-sm font-medium">自定义参数</h4>

            <div>
              <label className="block text-sm mb-2">亮度: {settings.brightness}%</label>
              <input
                type="range"
                min="0"
                max="200"
                value={settings.brightness}
                onChange={(e) => setSettings({ ...settings, brightness: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm mb-2">对比度: {settings.contrast}%</label>
              <input
                type="range"
                min="0"
                max="200"
                value={settings.contrast}
                onChange={(e) => setSettings({ ...settings, contrast: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm mb-2">饱和度: {settings.saturation}%</label>
              <input
                type="range"
                min="0"
                max="200"
                value={settings.saturation}
                onChange={(e) => setSettings({ ...settings, saturation: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm mb-2">色相: {settings.hue}°</label>
              <input
                type="range"
                min="0"
                max="360"
                value={settings.hue}
                onChange={(e) => setSettings({ ...settings, hue: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm mb-2">模糊: {settings.blur}px</label>
              <input
                type="range"
                min="0"
                max="10"
                value={settings.blur}
                onChange={(e) => setSettings({ ...settings, blur: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>

          {/* 输出格式 */}
          <div className="mt-6 pt-6 border-t border-gray-200">
            <label className="block text-sm font-medium mb-2">输出格式</label>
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

          {/* 处理按钮 */}
          <button
            onClick={handleApplyFilter}
            disabled={processing}
            className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
          >
            {processing ? (
              <>处理中...</>
            ) : (
              <>
                <Wand2 className="w-5 h-5" />
                应用滤镜
              </>
            )}
          </button>
        </div>
      )}

      {/* 进度显示 */}
      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">正在处理: {progress.fileName}</span>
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
            <h3 className="font-medium text-green-900">处理完成</h3>
            <button
              onClick={handleDownloadAll}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              下载全部（ZIP）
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

