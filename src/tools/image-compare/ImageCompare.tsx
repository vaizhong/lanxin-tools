/**
 * 图片对比工具
 * 功能：并排对比、滑动对比、叠加对比、差异高亮
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, GitCompare, Trash2, Download, ZoomIn, ZoomOut } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type { ImageFile, CompareMode, CompareSettings, CompareResult } from './types'

export default function ImageCompare() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef1 = useRef<HTMLInputElement>(null)
  const fileInputRef2 = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sliderRef = useRef<HTMLDivElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // 状态管理
  const [image1, setImage1] = useState<ImageFile | null>(null)
  const [image2, setImage2] = useState<ImageFile | null>(null)
  const [settings, setSettings] = useState<CompareSettings>({
    mode: 'side-by-side',
    opacity: 0.5,
    showGrid: false,
    syncZoom: true,
    syncScroll: true,
  })
  const [sliderPosition, setSliderPosition] = useState(50)
  const [zoom, setZoom] = useState(1)
  const [result, setResult] = useState<CompareResult | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  // 清除结果
  useEffect(() => {
    setResult(null)
  }, [image1, image2, settings])

  // 文件上传处理
  const handleFileChange = useCallback(
    async (file: File | null, setImage: (img: ImageFile | null) => void, index: number) => {
      if (!file) return

      if (!file.type.startsWith('image/')) {
        showError(t('ui.common.pleaseUploadImage'))
        return
      }

      try {
        const img = await loadImage(file)
        setImage({
          file,
          preview: URL.createObjectURL(file),
          width: img.width,
          height: img.height,
        })
        success(t('ui.common.imageLoadSuccessWithIndex').replace('{index}', String(index)))
      } catch (err) {
        showError(t('ui.common.imageLoadFailed'))
      }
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

  // 生成差异图
  const handleGenerateDiff = useCallback(async () => {
    if (!image1 || !image2 || !canvasRef.current) {
      showError(t('ui.common.pleaseUploadTwoImages'))
      return
    }

    try {
      const img1 = await loadImage(image1.file)
      const img2 = await loadImage(image2.file)

      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')!

      // 使用较大的尺寸
      const width = Math.max(img1.width, img2.width)
      const height = Math.max(img1.height, img2.height)

      canvas.width = width
      canvas.height = height

      // 绘制第一张图片
      ctx.drawImage(img1, 0, 0, width, height)
      const imageData1 = ctx.getImageData(0, 0, width, height)

      // 绘制第二张图片
      ctx.drawImage(img2, 0, 0, width, height)
      const imageData2 = ctx.getImageData(0, 0, width, height)

      // 计算差异
      const data1 = imageData1.data
      const data2 = imageData2.data
      let diffPixels = 0

      for (let i = 0; i < data1.length; i += 4) {
        const r1 = data1[i]
        const g1 = data1[i + 1]
        const b1 = data1[i + 2]

        const r2 = data2[i]
        const g2 = data2[i + 1]
        const b2 = data2[i + 2]

        const diff = Math.abs(r1 - r2) + Math.abs(g1 - g2) + Math.abs(b1 - b2)

        if (diff > 30) {
          // 差异像素高亮为红色
          data1[i] = 255
          data1[i + 1] = 0
          data1[i + 2] = 0
          diffPixels++
        } else {
          // 相同像素转为灰度
          const gray = (r1 + g1 + b1) / 3
          data1[i] = gray
          data1[i + 1] = gray
          data1[i + 2] = gray
        }
      }

      ctx.putImageData(imageData1, 0, 0)

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else reject(new Error('Canvas转换失败'))
          },
          'image/png'
        )
      })

      const diffPercentage = (diffPixels / (width * height)) * 100

      setResult({
        diffBlob: blob,
        diffBlobUrl: URL.createObjectURL(blob),
        diffPercentage,
      })

      success(t('ui.common.diffAnalysisComplete').replace('{percentage}', diffPercentage.toFixed(2)))
    } catch (err) {
      showError(t('ui.common.diffAnalysisFailed'))
    }
  }, [image1, image2, success, showError])

  // 滑动条拖拽
  const handleSliderMouseDown = () => {
    setIsDragging(true)
  }

  const handleSliderMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging || !containerRef.current) return

      const rect = containerRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left
      const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100))
      setSliderPosition(percentage)
    },
    [isDragging]
  )

  const handleSliderMouseUp = () => {
    setIsDragging(false)
  }

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleSliderMouseMove)
      window.addEventListener('mouseup', handleSliderMouseUp)
      return () => {
        window.removeEventListener('mousemove', handleSliderMouseMove)
        window.removeEventListener('mouseup', handleSliderMouseUp)
      }
    }
  }, [isDragging, handleSliderMouseMove])

  // 下载差异图
  const handleDownload = () => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.diffBlobUrl
    link.download = `diff_${Date.now()}.png`
    link.click()

    success(t('ui.common.downloadSuccess'))
  }

  // 清空
  const handleClear = () => {
    if (image1) URL.revokeObjectURL(image1.preview)
    if (image2) URL.revokeObjectURL(image2.preview)
    if (result) URL.revokeObjectURL(result.diffBlobUrl)
    setImage1(null)
    setImage2(null)
    setResult(null)
    setSliderPosition(50)
    setZoom(1)
    if (fileInputRef1.current) fileInputRef1.current.value = ''
    if (fileInputRef2.current) fileInputRef2.current.value = ''
  }

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
      <div className="grid grid-cols-2 gap-4">
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
          <input
            ref={fileInputRef1}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null, setImage1, 1)}
            className="hidden"
            id="image-upload-1"
          />
          <label htmlFor="image-upload-1" className="cursor-pointer">
            <Upload className="w-10 h-10 mx-auto mb-2 text-gray-400" />
            <p className="text-sm font-medium mb-1">上传图片 1</p>
            <p className="text-xs text-gray-500">点击选择</p>
          </label>
          {image1 && (
            <div className="mt-2 text-xs text-gray-600">
              {image1.width} × {image1.height} px
            </div>
          )}
        </div>

        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
          <input
            ref={fileInputRef2}
            type="file"
            accept="image/*"
            onChange={(e) => handleFileChange(e.target.files?.[0] || null, setImage2, 2)}
            className="hidden"
            id="image-upload-2"
          />
          <label htmlFor="image-upload-2" className="cursor-pointer">
            <Upload className="w-10 h-10 mx-auto mb-2 text-gray-400" />
            <p className="text-sm font-medium mb-1">上传图片 2</p>
            <p className="text-xs text-gray-500">点击选择</p>
          </label>
          {image2 && (
            <div className="mt-2 text-xs text-gray-600">
              {image2.width} × {image2.height} px
            </div>
          )}
        </div>
      </div>

      {/* 对比模式选择 */}
      {image1 && image2 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">对比模式</h3>
            <button
              onClick={handleClear}
              className="text-red-600 hover:text-red-700 flex items-center gap-1 text-sm"
            >
              <Trash2 className="w-4 h-4" />
              清空
            </button>
          </div>

          <div className="grid grid-cols-4 gap-2 mb-4">
            {[
              { value: 'side-by-side' as CompareMode, label: '并排对比' },
              { value: 'slider' as CompareMode, label: '滑动对比' },
              { value: 'overlay' as CompareMode, label: '叠加对比' },
              { value: 'difference' as CompareMode, label: '差异高亮' },
            ].map((mode) => (
              <button
                key={mode.value}
                onClick={() => setSettings({ ...settings, mode: mode.value })}
                className={`px-4 py-2 rounded border transition-colors ${
                  settings.mode === mode.value
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* 叠加模式透明度 */}
          {settings.mode === 'overlay' && (
            <div className="mb-4">
              <label className="block text-sm font-medium mb-2">
                透明度: {Math.round(settings.opacity * 100)}%
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={settings.opacity}
                onChange={(e) =>
                  setSettings({ ...settings, opacity: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>
          )}

          {/* 缩放控制 */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setZoom(Math.max(0.5, zoom - 0.1))}
                className="p-2 border border-gray-300 rounded hover:bg-gray-100"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="text-sm font-medium w-16 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={() => setZoom(Math.min(3, zoom + 0.1))}
                className="p-2 border border-gray-300 rounded hover:bg-gray-100"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>
            <button
              onClick={() => setZoom(1)}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              重置缩放
            </button>
          </div>
        </div>
      )}

      {/* 对比显示 */}
      {image1 && image2 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div
            ref={containerRef}
            className="relative overflow-auto bg-gray-100 rounded"
            style={{ maxHeight: '600px' }}
          >
            {settings.mode === 'side-by-side' && (
              <div className="flex gap-2 p-2" style={{ transform: `scale(${zoom})` }}>
                <img
                  src={image1.preview}
                  alt={t('ui.common.image1')}
                  className="flex-1 rounded border border-gray-300"
                />
                <img
                  src={image2.preview}
                  alt={t('ui.common.image2')}
                  className="flex-1 rounded border border-gray-300"
                />
              </div>
            )}

            {settings.mode === 'slider' && (
              <div className="relative" style={{ transform: `scale(${zoom})` }}>
                <div className="relative">
                  <img
                    src={image1.preview}
                    alt={t('ui.common.image1')}
                    className="w-full h-auto rounded"
                  />
                  <div
                    className="absolute top-0 left-0 overflow-hidden"
                    style={{
                      width: `${sliderPosition}%`,
                      height: '100%',
                    }}
                  >
                    <img
                      src={image2.preview}
                      alt={t('ui.common.image2')}
                      className="w-full h-auto rounded"
                    />
                  </div>
                  <div
                    ref={sliderRef}
                    onMouseDown={handleSliderMouseDown}
                    className="absolute top-0 bottom-0 w-1 bg-blue-500 cursor-ew-resize z-10"
                    style={{ left: `${sliderPosition}%` }}
                  >
                    <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-blue-500 rounded-full border-2 border-white flex items-center justify-center">
                      <GitCompare className="w-4 h-4 text-white" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {settings.mode === 'overlay' && (
              <div className="relative" style={{ transform: `scale(${zoom})` }}>
                <img
                  src={image1.preview}
                  alt={t('ui.common.image1')}
                  className="w-full h-auto rounded"
                />
                <img
                  src={image2.preview}
                  alt={t('ui.common.image2')}
                  className="absolute top-0 left-0 w-full h-auto rounded"
                  style={{ opacity: settings.opacity }}
                />
              </div>
            )}

            {settings.mode === 'difference' && result && (
              <div style={{ transform: `scale(${zoom})` }}>
                <img
                  src={result.diffBlobUrl}
                  alt={t('ui.common.diffImage')}
                  className="w-full h-auto rounded"
                />
              </div>
            )}
          </div>
        </div>
      )}

      {/* 生成差异图按钮 */}
      {image1 && image2 && settings.mode === 'difference' && !result && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 text-center">
          <button
            onClick={handleGenerateDiff}
            className="bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 flex items-center justify-center gap-2 font-medium mx-auto"
          >
            <GitCompare className="w-5 h-5" />
            {t('ui.common.generateDiffImage')}
          </button>
          <p className="text-sm text-gray-600 mt-2">
            {t('ui.common.diffImageDescription')}
          </p>
        </div>
      )}

      {/* 差异结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">{t('ui.common.diffAnalysisResult')}</h3>
            <button
              onClick={handleDownload}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t('ui.common.downloadDiffImage')}
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded p-4">
            <div className="text-center mb-4">
              <div className="text-2xl font-bold text-blue-600">
                {result.diffPercentage.toFixed(2)}%
              </div>
              <div className="text-sm text-gray-600">{t('ui.common.pixelDiffRate')}</div>
            </div>
            <img
              src={result.diffBlobUrl}
              alt={t('ui.common.diffImage')}
              className="max-w-full h-auto rounded border border-gray-200 mx-auto"
            />
          </div>
        </div>
      )}

      {/* 隐藏的Canvas用于差异计算 */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  )
}


