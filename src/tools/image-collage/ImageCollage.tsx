/**
 * 照片拼图工具
 * 功能：多种拼图模板、自由布局、添加文字、边框
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Grid3x3, Trash2, Download, GripVertical } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type { ImageFile, CollageSettings, CollageResult } from './types'
import { COLLAGE_LAYOUTS, OUTPUT_FORMATS, IMAGE_FIT_OPTIONS } from './types'

export default function ImageCollage() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const draggedIndex = useRef<number | null>(null)

  // 状态管理
  const [files, setFiles] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<CollageSettings>({
    layout: '2x2',
    spacing: 10,
    padding: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 0,
    borderColor: '#000000',
    borderRadius: 0,
    imageFit: 'cover',
    outputWidth: 1200,
    outputHeight: 1200,
    outputFormat: 'png',
    quality: 0.92,
  })
  const [result, setResult] = useState<CollageResult | null>(null)
  const [processing, setProcessing] = useState(false)

  // 清除结果
  useEffect(() => {
    setResult(null)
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
            width: img.width,
            height: img.height,
          })
        } catch (err) {
          showError(t('ui.common.imageLoadFailed'))
        }
      }

      setFiles(imageFiles)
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

  // 生成拼图
  const handleGenerate = useCallback(async () => {
    if (files.length === 0) {
      showError(t('ui.common.pleaseUploadImageFirst'))
      return
    }

    setProcessing(true)

    try {
      const result = await createCollage()
      setResult(result)
      success(t('ui.common.collageGeneratedSuccess'))
    } catch (err) {
      showError(t('ui.common.collageGeneratedFailed'))
    } finally {
      setProcessing(false)
    }
  }, [files, settings, success, showError])

  // 创建拼图
  const createCollage = async (): Promise<CollageResult> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    // 解析布局
    const [cols, rows] = parseLayout(settings.layout, files.length)

    // 计算单元格尺寸
    const totalSpacing = (cols - 1) * settings.spacing
    const totalPadding = settings.padding * 2
    const cellWidth = (settings.outputWidth - totalSpacing - totalPadding) / cols
    const cellHeight = (settings.outputHeight - totalSpacing - totalPadding) / cols

    canvas.width = settings.outputWidth
    canvas.height = settings.outputHeight

    // 填充背景
    ctx.fillStyle = settings.backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // 绘制边框
    if (settings.borderWidth > 0) {
      ctx.strokeStyle = settings.borderColor
      ctx.lineWidth = settings.borderWidth
      ctx.strokeRect(
        settings.borderWidth / 2,
        settings.borderWidth / 2,
        canvas.width - settings.borderWidth,
        canvas.height - settings.borderWidth
      )
    }

    // 绘制图片
    let imageIndex = 0
    for (let row = 0; row < rows && imageIndex < files.length; row++) {
      for (let col = 0; col < cols && imageIndex < files.length; col++) {
        const img = await loadImage(files[imageIndex].file)

        const x = settings.padding + col * (cellWidth + settings.spacing)
        const y = settings.padding + row * (cellHeight + settings.spacing)

        // 绘制圆角矩形背景
        if (settings.borderRadius > 0) {
          ctx.save()
          ctx.beginPath()
          ctx.roundRect(x, y, cellWidth, cellHeight, settings.borderRadius)
          ctx.clip()
        }

        // 根据填充方式绘制图片
        if (settings.imageFit === 'cover') {
          // 覆盖：裁剪以填满
          const scale = Math.max(cellWidth / img.width, cellHeight / img.height)
          const drawWidth = img.width * scale
          const drawHeight = img.height * scale
          const offsetX = (cellWidth - drawWidth) / 2
          const offsetY = (cellHeight - drawHeight) / 2
          ctx.drawImage(img, x + offsetX, y + offsetY, drawWidth, drawHeight)
        } else if (settings.imageFit === 'contain') {
          // 包含：完整显示
          const scale = Math.min(cellWidth / img.width, cellHeight / img.height)
          const drawWidth = img.width * scale
          const drawHeight = img.height * scale
          const offsetX = (cellWidth - drawWidth) / 2
          const offsetY = (cellHeight - drawHeight) / 2
          ctx.drawImage(img, x + offsetX, y + offsetY, drawWidth, drawHeight)
        } else {
          // 填充：拉伸
          ctx.drawImage(img, x, y, cellWidth, cellHeight)
        }

        if (settings.borderRadius > 0) {
          ctx.restore()
        }

        imageIndex++
      }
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
      blob,
      blobUrl: URL.createObjectURL(blob),
      fileSize: blob.size,
      width: canvas.width,
      height: canvas.height,
    }
  }

  // 解析布局
  const parseLayout = (layout: string, imageCount: number): [number, number] => {
    if (layout === 'free') {
      // 自由布局：自动计算最佳网格
      const cols = Math.ceil(Math.sqrt(imageCount))
      const rows = Math.ceil(imageCount / cols)
      return [cols, rows]
    }

    const [cols, rows] = layout.split('x').map(Number)
    return [cols, rows]
  }

  // 拖拽开始
  const handleDragStart = (index: number) => {
    draggedIndex.current = index
  }

  // 拖拽结束
  const handleDragEnd = () => {
    draggedIndex.current = null
  }

  // 拖拽悬停
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (draggedIndex.current === null || draggedIndex.current === index) return

    const newFiles = [...files]
    const draggedFile = newFiles[draggedIndex.current]
    newFiles.splice(draggedIndex.current, 1)
    newFiles.splice(index, 0, draggedFile)

    draggedIndex.current = index
    setFiles(newFiles)
  }

  // 删除图片
  const handleRemoveImage = (index: number) => {
    const newFiles = files.filter((_, i) => i !== index)
    URL.revokeObjectURL(files[index].preview)
    setFiles(newFiles)
  }

  // 下载拼图
  const handleDownload = () => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.blobUrl
    const ext = settings.outputFormat
    link.download = `collage_${Date.now()}.${ext}`
    link.click()

    success(t('ui.common.downloadSuccess'))
  }

  // 清空
  const handleClear = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    if (result) URL.revokeObjectURL(result.blobUrl)
    setFiles([])
    setResult(null)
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
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUploadImage')}</p>
          <p className="text-sm text-gray-500">{t('ui.common.supportImageFormats')}</p>
          <p className="text-sm text-gray-500">{t('ui.common.supportBatchUpload')}</p>
        </label>
      </div>

      {/* 图片列表（可拖拽排序） */}
      {files.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">{t('ui.common.imageOrder')} ({files.length})</h3>
            <button
              onClick={handleClear}
              className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              {t('ui.common.clearImages')}
            </button>
          </div>
          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={index}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => handleDragOver(e, index)}
                className="bg-white border border-gray-200 rounded p-3 flex items-center gap-3 cursor-move hover:border-blue-500 transition-colors"
              >
                <GripVertical className="w-5 h-5 text-gray-400" />
                <span className="text-sm font-medium text-gray-500 w-8">#{index + 1}</span>
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-16 h-16 object-cover rounded border border-gray-200"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium truncate">{file.file.name}</p>
                  <p className="text-xs text-gray-500">
                    {file.width} × {file.height} px
                  </p>
                </div>
                <button
                  onClick={() => handleRemoveImage(index)}
                  className="text-red-600 hover:text-red-700 p-2"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-500 mt-3">{t('ui.common.dragToReorder')}</p>
        </div>
      )}

      {/* 拼图设置 */}
      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">{t('ui.common.collageSettings')}</h3>

          <div className="space-y-6">
            {/* 布局选择 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.collageLayout')}</label>
              <div className="grid grid-cols-3 gap-2">
                {COLLAGE_LAYOUTS.map((layout) => (
                  <button
                    key={layout.value}
                    onClick={() => setSettings({ ...settings, layout: layout.value })}
                    className={`px-4 py-3 rounded border transition-colors text-left ${
                      settings.layout === layout.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    <div className="font-medium text-sm">{layout.label}</div>
                    <div
                      className={`text-xs mt-1 ${
                        settings.layout === layout.value ? 'text-blue-100' : 'text-gray-500'
                      }`}
                    >
                      {layout.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 间距 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.spacing')}: {settings.spacing}px</label>
              <input
                type="range"
                min="0"
                max="50"
                value={settings.spacing}
                onChange={(e) => setSettings({ ...settings, spacing: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            {/* 内边距 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.padding')}: {settings.padding}px</label>
              <input
                type="range"
                min="0"
                max="100"
                value={settings.padding}
                onChange={(e) => setSettings({ ...settings, padding: Number(e.target.value) })}
                className="w-full"
              />
            </div>

            {/* 背景颜色 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.backgroundColor')}</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.backgroundColor}
                  onChange={(e) =>
                    setSettings({ ...settings, backgroundColor: e.target.value })
                  }
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.backgroundColor}
                  onChange={(e) =>
                    setSettings({ ...settings, backgroundColor: e.target.value })
                  }
                  className="flex-1 px-3 py-2 border border-gray-300 rounded"
                />
              </div>
            </div>

            {/* 边框 */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('ui.common.borderWidth')}: {settings.borderWidth}px
              </label>
              <input
                type="range"
                min="0"
                max="20"
                value={settings.borderWidth}
                onChange={(e) =>
                  setSettings({ ...settings, borderWidth: Number(e.target.value) })
                }
                className="w-full"
              />
              {settings.borderWidth > 0 && (
                <div className="mt-2">
                  <label className="block text-xs mb-1">{t('ui.common.borderColor')}</label>
                  <input
                    type="color"
                    value={settings.borderColor}
                    onChange={(e) =>
                      setSettings({ ...settings, borderColor: e.target.value })
                    }
                    className="h-8 w-16 rounded border border-gray-300 cursor-pointer"
                  />
                </div>
              )}
            </div>

            {/* 圆角 */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('ui.common.borderRadius')}: {settings.borderRadius}px
              </label>
              <input
                type="range"
                min="0"
                max="50"
                value={settings.borderRadius}
                onChange={(e) =>
                  setSettings({ ...settings, borderRadius: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            {/* 图片填充方式 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.imageFillMode')}</label>
              <div className="grid grid-cols-3 gap-2">
                {IMAGE_FIT_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setSettings({ ...settings, imageFit: option.value })}
                    className={`px-4 py-2 rounded border transition-colors ${
                      settings.imageFit === option.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 输出尺寸 */}
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.outputSize')}</label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs mb-1">{t('ui.common.width')} (px)</label>
                  <input
                    type="number"
                    min="100"
                    max="4000"
                    value={settings.outputWidth}
                    onChange={(e) =>
                      setSettings({ ...settings, outputWidth: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1">{t('ui.common.height')} (px)</label>
                  <input
                    type="number"
                    min="100"
                    max="4000"
                    value={settings.outputHeight}
                    onChange={(e) =>
                      setSettings({ ...settings, outputHeight: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
              </div>
            </div>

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

          {/* 生成按钮 */}
          <button
            onClick={handleGenerate}
            disabled={processing}
            className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
          >
            {processing ? (
              <>{t('ui.common.generating')}</>
            ) : (
              <>
                <Grid3x3 className="w-5 h-5" />
                {t('ui.common.generateCollage')}
              </>
            )}
          </button>
        </div>
      )}

      {/* 生成结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">{t('ui.common.collageGenerated')}</h3>
            <button
              onClick={handleDownload}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              下载拼图
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded p-4">
            <img
              src={result.blobUrl}
              alt={t('ui.common.collagePreview')}
              className="max-w-full h-auto rounded mx-auto"
            />
            <div className="mt-4 text-center text-sm text-gray-600">
              {result.width} × {result.height} px · {formatFileSize(result.fileSize)}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}


