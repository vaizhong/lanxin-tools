/**
 * 图片边框/圆角工具
 * 功能：边框、圆角、阴影、内边距
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Square, Trash2, Download } from 'lucide-react'
import JSZip from 'jszip'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type {
  ImageFile,
  BorderSettings,
  BorderResult,
  BorderProgress,
} from './types'
import { BORDER_STYLES, BORDER_RADIUS_PRESETS, OUTPUT_FORMATS } from './types'

export default function ImageBorder() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 状态管理
  const [files, setFiles] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<BorderSettings>({
    borderWidth: 4,
    borderColor: '#000000',
    borderStyle: 'solid',
    borderRadius: 8,
    topLeft: 8,
    topRight: 8,
    bottomLeft: 8,
    bottomRight: 8,
    independentCorners: false,
    padding: 10,
    shadowEnabled: false,
    shadowBlur: 10,
    shadowColor: '#00000040',
    shadowOffsetX: 0,
    shadowOffsetY: 4,
    backgroundColor: '#FFFFFF',
    outputFormat: 'png',
    quality: 0.92,
  })
  const [results, setResults] = useState<BorderResult[]>([])
  const [progress, setProgress] = useState<BorderProgress | null>(null)
  const [processing, setProcessing] = useState(false)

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
      success(t('ui.common.imagesLoadedSuccess'), [{ label: t('ui.common.quantity'), value: `${imageFiles.length} ${t('ui.common.sheets')}` }])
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

  // 处理图片
  const handleProcess = useCallback(async () => {
    if (files.length === 0) {
      showError('请先上传图片')
      return
    }

    setProcessing(true)
    const newResults: BorderResult[] = []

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

    success(t('ui.common.processingComplete'), [
      { label: '成功', value: `${newResults.length} 张` },
      { label: '失败', value: `${files.length - newResults.length} 张` },
    ])
  }, [files, settings, success, showError])

  // 处理单张图片
  const processImage = async (
    img: HTMLImageElement,
    fileName: string
  ): Promise<BorderResult> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    // 计算最终尺寸（原图 + 内边距 + 边框）
    const totalPadding = settings.padding * 2
    const totalBorder = settings.borderWidth * 2
    const finalWidth = img.width + totalPadding + totalBorder
    const finalHeight = img.height + totalPadding + totalBorder

    canvas.width = finalWidth
    canvas.height = finalHeight

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height)

    // 绘制阴影（如果启用）
    if (settings.shadowEnabled) {
      ctx.shadowBlur = settings.shadowBlur
      ctx.shadowColor = settings.shadowColor
      ctx.shadowOffsetX = settings.shadowOffsetX
      ctx.shadowOffsetY = settings.shadowOffsetY
    }

    // 绘制背景和边框
    ctx.fillStyle = settings.backgroundColor
    ctx.strokeStyle = settings.borderColor
    ctx.lineWidth = settings.borderWidth

    // 设置虚线样式
    if (settings.borderStyle === 'dashed') {
      ctx.setLineDash([10, 5])
    } else if (settings.borderStyle === 'dotted') {
      ctx.setLineDash([2, 2])
    }

    // 绘制圆角矩形
    const x = settings.borderWidth / 2
    const y = settings.borderWidth / 2
    const w = finalWidth - settings.borderWidth
    const h = finalHeight - settings.borderWidth

    const radii = settings.independentCorners
      ? [settings.topLeft, settings.topRight, settings.bottomRight, settings.bottomLeft]
      : [settings.borderRadius, settings.borderRadius, settings.borderRadius, settings.borderRadius]

    // 使用Path2D绘制圆角矩形
    ctx.beginPath()
    ctx.moveTo(x + radii[0], y)
    ctx.lineTo(x + w - radii[1], y)
    ctx.arcTo(x + w, y, x + w, y + radii[1], radii[1])
    ctx.lineTo(x + w, y + h - radii[2])
    ctx.arcTo(x + w, y + h, x + w - radii[2], y + h, radii[2])
    ctx.lineTo(x + radii[3], y + h)
    ctx.arcTo(x, y + h, x, y + h - radii[3], radii[3])
    ctx.lineTo(x, y + radii[0])
    ctx.arcTo(x, y, x + radii[0], y, radii[0])
    ctx.closePath()

    // 填充背景
    ctx.fill()

    // 绘制边框
    if (settings.borderWidth > 0) {
      ctx.stroke()
    }

    // 清除阴影（避免影响图片）
    ctx.shadowBlur = 0
    ctx.shadowColor = 'transparent'
    ctx.shadowOffsetX = 0
    ctx.shadowOffsetY = 0

    // 重置虚线
    ctx.setLineDash([])

    // 裁剪区域（圆角）
    ctx.save()
    const imgX = settings.borderWidth + settings.padding
    const imgY = settings.borderWidth + settings.padding
    const imgW = img.width
    const imgH = img.height

    const imgRadii = settings.independentCorners
      ? [
          Math.max(0, settings.topLeft - settings.borderWidth),
          Math.max(0, settings.topRight - settings.borderWidth),
          Math.max(0, settings.bottomRight - settings.borderWidth),
          Math.max(0, settings.bottomLeft - settings.borderWidth),
        ]
      : [
          Math.max(0, settings.borderRadius - settings.borderWidth),
          Math.max(0, settings.borderRadius - settings.borderWidth),
          Math.max(0, settings.borderRadius - settings.borderWidth),
          Math.max(0, settings.borderRadius - settings.borderWidth),
        ]

    ctx.beginPath()
    ctx.moveTo(imgX + imgRadii[0], imgY)
    ctx.lineTo(imgX + imgW - imgRadii[1], imgY)
    ctx.arcTo(imgX + imgW, imgY, imgX + imgW, imgY + imgRadii[1], imgRadii[1])
    ctx.lineTo(imgX + imgW, imgY + imgH - imgRadii[2])
    ctx.arcTo(imgX + imgW, imgY + imgH, imgX + imgW - imgRadii[2], imgY + imgH, imgRadii[2])
    ctx.lineTo(imgX + imgRadii[3], imgY + imgH)
    ctx.arcTo(imgX, imgY + imgH, imgX, imgY + imgH - imgRadii[3], imgRadii[3])
    ctx.lineTo(imgX, imgY + imgRadii[0])
    ctx.arcTo(imgX, imgY, imgX + imgRadii[0], imgY, imgRadii[0])
    ctx.closePath()
    ctx.clip()

    // 绘制图片
    ctx.drawImage(img, imgX, imgY, imgW, imgH)
    ctx.restore()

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

  // 下载单张
  const handleDownloadSingle = (result: BorderResult) => {
    const link = document.createElement('a')
    link.href = result.blobUrl
    const ext = settings.outputFormat
    link.download = `bordered_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
    link.click()
  }

  // 下载全部（ZIP）
  const handleDownloadAll = async () => {
    if (results.length === 0) return

    const zip = new JSZip()
    const ext = settings.outputFormat
    results.forEach((result) => {
      const fileName = `bordered_${result.originalFile.replace(/\.[^.]+$/, `.${ext}`)}`
      zip.file(fileName, result.processedBlob)
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(zipBlob)
    link.download = `bordered_images_${Date.now()}.zip`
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
          <div className="grid grid-cols-4 gap-3">
            {files.map((file, index) => (
              <div key={index} className="relative group">
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-full h-24 object-cover rounded border border-gray-200"
                />
                <div className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity rounded flex items-center justify-center">
                  <p className="text-white text-xs text-center px-2 truncate">
                    {file.file.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 设置区域 */}
      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">边框/圆角设置</h3>

          <div className="space-y-6">
            {/* 边框宽度 */}
            <div>
              <label className="block text-sm font-medium mb-2">
                边框宽度: {settings.borderWidth}px
              </label>
              <input
                type="range"
                min="0"
                max="50"
                value={settings.borderWidth}
                onChange={(e) =>
                  setSettings({ ...settings, borderWidth: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            {/* 边框颜色 */}
            <div>
              <label className="block text-sm font-medium mb-2">边框颜色</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.borderColor}
                  onChange={(e) => setSettings({ ...settings, borderColor: e.target.value })}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.borderColor}
                  onChange={(e) => setSettings({ ...settings, borderColor: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded"
                />
              </div>
            </div>

            {/* 边框样式 */}
            <div>
              <label className="block text-sm font-medium mb-2">边框样式</label>
              <div className="grid grid-cols-3 gap-2">
                {BORDER_STYLES.map((style) => (
                  <button
                    key={style.value}
                    onClick={() => setSettings({ ...settings, borderStyle: style.value })}
                    className={`px-4 py-2 rounded border transition-colors ${
                      settings.borderStyle === style.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {style.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 圆角预设 */}
            <div>
              <label className="block text-sm font-medium mb-2">圆角预设</label>
              <div className="grid grid-cols-5 gap-2">
                {BORDER_RADIUS_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() =>
                      setSettings({
                        ...settings,
                        borderRadius: preset.value,
                        topLeft: preset.value,
                        topRight: preset.value,
                        bottomLeft: preset.value,
                        bottomRight: preset.value,
                      })
                    }
                    className={`px-4 py-2 rounded border transition-colors ${
                      settings.borderRadius === preset.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 自定义圆角 */}
            <div>
              <label className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  checked={settings.independentCorners}
                  onChange={(e) =>
                    setSettings({ ...settings, independentCorners: e.target.checked })
                  }
                  className="rounded"
                />
                <span className="text-sm font-medium">独立控制四个角</span>
              </label>

              {settings.independentCorners ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs mb-1">左上角: {settings.topLeft}px</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={settings.topLeft}
                      onChange={(e) =>
                        setSettings({ ...settings, topLeft: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">右上角: {settings.topRight}px</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={settings.topRight}
                      onChange={(e) =>
                        setSettings({ ...settings, topRight: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">左下角: {settings.bottomLeft}px</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={settings.bottomLeft}
                      onChange={(e) =>
                        setSettings({ ...settings, bottomLeft: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">右下角: {settings.bottomRight}px</label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={settings.bottomRight}
                      onChange={(e) =>
                        setSettings({ ...settings, bottomRight: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs mb-1">圆角半径: {settings.borderRadius}px</label>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={settings.borderRadius}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        borderRadius: Number(e.target.value),
                        topLeft: Number(e.target.value),
                        topRight: Number(e.target.value),
                        bottomLeft: Number(e.target.value),
                        bottomRight: Number(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>
              )}
            </div>

            {/* 内边距 */}
            <div>
              <label className="block text-sm font-medium mb-2">内边距: {settings.padding}px</label>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.padding}
                onChange={(e) => setSettings({ ...settings, padding: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            {/* 阴影设置 */}
            <div>
              <label className="flex items-center gap-2 mb-2">
                <input
                  type="checkbox"
                  checked={settings.shadowEnabled}
                  onChange={(e) => setSettings({ ...settings, shadowEnabled: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm font-medium">启用阴影</span>
              </label>

              {settings.shadowEnabled && (
                <div className="space-y-3 pl-6">
                  <div>
                    <label className="block text-xs mb-1">模糊半径: {settings.shadowBlur}px</label>
                    <input
                      type="range"
                      min="0"
                      max="50"
                      value={settings.shadowBlur}
                      onChange={(e) =>
                        setSettings({ ...settings, shadowBlur: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">水平偏移: {settings.shadowOffsetX}px</label>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={settings.shadowOffsetX}
                      onChange={(e) =>
                        setSettings({ ...settings, shadowOffsetX: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">垂直偏移: {settings.shadowOffsetY}px</label>
                    <input
                      type="range"
                      min="-50"
                      max="50"
                      value={settings.shadowOffsetY}
                      onChange={(e) =>
                        setSettings({ ...settings, shadowOffsetY: Number(e.target.value) })
                      }
                      className="w-full"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* 背景颜色 */}
            <div>
              <label className="block text-sm font-medium mb-2">背景颜色</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded"
                />
              </div>
            </div>

            {/* 输出格式 */}
            <div>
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

            {/* 输出质量 */}
            {(settings.outputFormat === 'jpeg' || settings.outputFormat === 'webp') && (
              <div>
                <label className="block text-sm font-medium mb-2">
                  输出质量: {Math.round(settings.quality * 100)}%
                </label>
                <input
                  type="range"
                  min="0.1"
                  max="1"
                  step="0.01"
                  value={settings.quality}
                  onChange={(e) => setSettings({ ...settings, quality: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* 处理按钮 */}
          <button
            onClick={handleProcess}
            disabled={processing}
            className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
          >
            {processing ? (
              <>处理中...</>
            ) : (
              <>
                <Square className="w-5 h-5" />
                开始处理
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

