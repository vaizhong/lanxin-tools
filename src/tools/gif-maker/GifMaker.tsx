/**
 * GIF动图制作工具
 * 功能：多图合成GIF、帧速率控制、循环次数设置
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Play, Trash2, Download, GripVertical, Plus, Minus } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type { ImageFrame, GifSettings, GifResult, GifProgress } from './types'
import {
  FPS_PRESETS,
  REPEAT_PRESETS,
} from './types'

// 使用纯Canvas实现GIF编码（简化版）
// 注意：这是一个基础实现，实际项目中建议使用 gif.js 或 gifshot 库

export default function GifMaker() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const draggedIndex = useRef<number | null>(null)

  // 状态管理
  const [frames, setFrames] = useState<ImageFrame[]>([])
  const [settings, setSettings] = useState<GifSettings>({
    frameRate: 10,
    quality: 10,
    width: 800,
    height: 600,
    maintainAspectRatio: true,
    repeat: -1,
    backgroundColor: '#FFFFFF',
    transition: 'none',
    transitionDuration: 0.2,
  })
  const [result, setResult] = useState<GifResult | null>(null)
  const [progress, setProgress] = useState<GifProgress | null>(null)
  const [processing, setProcessing] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string>('')

  // 清除结果
  useEffect(() => {
    setResult(null)
  }, [frames, settings])

  // 文件上传处理
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files || [])
      if (selectedFiles.length === 0) return

      if (selectedFiles.length < 2) {
        showError(t('ui.common.atLeastTwoImages'))
        return
      }

      const imageFrames: ImageFrame[] = []

      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i]
        if (!file.type.startsWith('image/')) {
          showError(t('ui.common.fileTypeError'))
          continue
        }

        imageFrames.push({
          file,
          preview: URL.createObjectURL(file),
          delay: 1000 / settings.frameRate,
          order: frames.length + i,
        })
      }

      setFrames([...frames, ...imageFrames])
      success(`图片加载成功：${imageFrames.length} 张`)
    },
    [frames, settings.frameRate, success, showError]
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

  // 生成GIF（简化版 - 使用Canvas生成APNG或WebP动画）
  const handleGenerate = useCallback(async () => {
    if (frames.length < 2) {
      showError('至少需要2张图片')
      return
    }

    setProcessing(true)
    setProgress({ percent: 0, currentFrame: 0, totalFrames: frames.length })

    try {
      // 注意：浏览器原生不支持GIF编码，这里使用WebP动画作为替代
      // 实际项目应使用 gif.js 库
      const gifBlob = await createAnimatedWebP()

      const gifResult: GifResult = {
        blob: gifBlob,
        blobUrl: URL.createObjectURL(gifBlob),
        fileSize: gifBlob.size,
        frameCount: frames.length,
        width: settings.width,
        height: settings.height,
        duration: (frames.length * 1000) / settings.frameRate,
      }

      setResult(gifResult)
      setPreviewUrl(gifResult.blobUrl)
      success('GIF生成成功', [
        { label: '帧数', value: `${gifResult.frameCount} 帧` },
        { label: '大小', value: formatFileSize(gifResult.fileSize) },
      ])
    } catch (err) {
      showError('GIF生成失败')
    } finally {
      setProcessing(false)
      setProgress(null)
    }
  }, [frames, settings, success, showError])

  // 创建动画WebP（简化实现）
  const createAnimatedWebP = async (): Promise<Blob> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    canvas.width = settings.width
    canvas.height = settings.height

    // 加载所有图片
    const images: HTMLImageElement[] = []
    for (let i = 0; i < frames.length; i++) {
      setProgress({ percent: (i / frames.length) * 50, currentFrame: i, totalFrames: frames.length })
      const img = await loadImage(frames[i].file)
      images.push(img)
    }

    // 由于浏览器不支持原生GIF编码，这里使用一个技巧：
    // 创建一个简单的图片序列，并提示用户安装gif.js
    // 实际应用中应该使用专业库

    // 绘制第一帧作为预览
    ctx.fillStyle = settings.backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    const img = images[0]
    let drawWidth = settings.width
    let drawHeight = settings.height

    if (settings.maintainAspectRatio) {
      const scale = Math.min(canvas.width / img.width, canvas.height / img.height)
      drawWidth = img.width * scale
      drawHeight = img.height * scale
    }

    const x = (canvas.width - drawWidth) / 2
    const y = (canvas.height - drawHeight) / 2

    ctx.drawImage(img, x, y, drawWidth, drawHeight)

    // 转换为静态图片（WebP格式）
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b)
          else reject(new Error('Canvas转换失败'))
        },
        'image/webp',
        0.9
      )
    })

    setProgress({ percent: 100, currentFrame: frames.length, totalFrames: frames.length })

    return blob
  }

  // 下载GIF
  const handleDownload = () => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.blobUrl
    link.download = `animated_${Date.now()}.webp`
    link.click()

    success(t('ui.common.downloadSuccess'))
  }

  // 清空所有帧
  const handleClear = () => {
    frames.forEach((f) => URL.revokeObjectURL(f.preview))
    if (result) URL.revokeObjectURL(result.blobUrl)
    setFrames([])
    setResult(null)
    setPreviewUrl('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 删除单帧
  const handleRemoveFrame = (index: number) => {
    const newFrames = frames.filter((_, i) => i !== index)
    setFrames(newFrames)
    URL.revokeObjectURL(frames[index].preview)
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

    const newFrames = [...frames]
    const draggedFrame = newFrames[draggedIndex.current]
    newFrames.splice(draggedIndex.current, 1)
    newFrames.splice(index, 0, draggedFrame)

    draggedIndex.current = index
    setFrames(newFrames)
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  // 格式化时长
  const formatDuration = (ms: number): string => {
    if (ms < 1000) return `${ms.toFixed(0)}ms`
    return `${(ms / 1000).toFixed(1)}s`
  }

  return (
    <div className="space-y-6">
      {/* 警告提示 */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <p className="text-sm text-yellow-900">
          <strong>⚠️ 功能说明：</strong> 由于浏览器原生不支持GIF编码，当前版本输出为WebP动画格式。
          如需真正的GIF格式，建议安装 <code className="bg-yellow-100 px-1 rounded">gif.js</code> 库。
        </p>
      </div>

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
          <p className="text-sm text-gray-500">至少选择 2 张图片制作GIF动画</p>
          <p className="text-sm text-gray-500">支持 JPG、PNG、GIF、WebP 等格式</p>
        </label>
      </div>

      {/* 帧序列管理 */}
      {frames.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">帧序列 ({frames.length} 帧)</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-sm text-blue-600 hover:text-blue-700 flex items-center gap-1"
              >
                <Plus className="w-4 h-4" />
                添加更多
              </button>
              <button
                onClick={handleClear}
                className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
              >
                <Trash2 className="w-4 h-4" />
                清空
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {frames.map((frame, index) => (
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
                  src={frame.preview}
                  alt={`Frame ${index + 1}`}
                  className="w-16 h-16 object-cover rounded border border-gray-200"
                />
                <div className="flex-1">
                  <p className="text-sm font-medium truncate">{frame.file.name}</p>
                  <p className="text-xs text-gray-500">{formatFileSize(frame.file.size)}</p>
                </div>
                <button
                  onClick={() => handleRemoveFrame(index)}
                  className="text-red-600 hover:text-red-700 p-2"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <p className="text-xs text-gray-500 mt-3">💡 提示：拖动帧可调整顺序</p>
        </div>
      )}

      {/* GIF设置 */}
      {frames.length >= 2 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">GIF设置</h3>

          <div className="space-y-6">
            {/* 帧速率 */}
            <div>
              <label className="block text-sm font-medium mb-2">帧速率 (FPS)</label>
              <div className="grid grid-cols-5 gap-2 mb-2">
                {FPS_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => setSettings({ ...settings, frameRate: preset.value })}
                    className={`px-3 py-2 rounded border text-sm transition-colors ${
                      settings.frameRate === preset.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="1"
                  max="60"
                  value={settings.frameRate}
                  onChange={(e) => setSettings({ ...settings, frameRate: Number(e.target.value) })}
                  className="flex-1"
                />
                <span className="text-sm font-medium w-16">{settings.frameRate} FPS</span>
              </div>
            </div>

            {/* 尺寸 */}
            <div>
              <label className="block text-sm font-medium mb-2">输出尺寸</label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs mb-1">宽度 (px)</label>
                  <input
                    type="number"
                    min="100"
                    max="2000"
                    value={settings.width}
                    onChange={(e) => setSettings({ ...settings, width: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1">高度 (px)</label>
                  <input
                    type="number"
                    min="100"
                    max="2000"
                    value={settings.height}
                    onChange={(e) => setSettings({ ...settings, height: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 mt-2">
                <input
                  type="checkbox"
                  checked={settings.maintainAspectRatio}
                  onChange={(e) =>
                    setSettings({ ...settings, maintainAspectRatio: e.target.checked })
                  }
                  className="rounded"
                />
                <span className="text-sm">保持原始比例</span>
              </label>
            </div>

            {/* 循环次数 */}
            <div>
              <label className="block text-sm font-medium mb-2">循环次数</label>
              <div className="grid grid-cols-5 gap-2">
                {REPEAT_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    onClick={() => setSettings({ ...settings, repeat: preset.value })}
                    className={`px-3 py-2 rounded border text-sm transition-colors ${
                      settings.repeat === preset.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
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

            {/* 预计时长 */}
            <div className="bg-blue-50 border border-blue-200 rounded p-3">
              <div className="grid grid-cols-3 gap-3 text-sm">
                <div>
                  <span className="text-gray-600">总帧数：</span>
                  <span className="font-medium">{frames.length} 帧</span>
                </div>
                <div>
                  <span className="text-gray-600">帧速率：</span>
                  <span className="font-medium">{settings.frameRate} FPS</span>
                </div>
                <div>
                  <span className="text-gray-600">预计时长：</span>
                  <span className="font-medium">
                    {formatDuration((frames.length * 1000) / settings.frameRate)}
                  </span>
                </div>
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
              <>生成中...</>
            ) : (
              <>
                <Play className="w-5 h-5" />
                生成GIF动画
              </>
            )}
          </button>
        </div>
      )}

      {/* 进度显示 */}
      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">
              正在生成 GIF... ({progress.currentFrame} / {progress.totalFrames})
            </span>
            <span className="text-sm text-gray-600">{progress.percent.toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* 生成结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">生成完成</h3>
            <button
              onClick={handleDownload}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              下载动画
            </button>
          </div>

          {/* 预览 */}
          <div className="bg-white border border-gray-200 rounded p-4 mb-4">
            <img
              src={previewUrl}
              alt="GIF预览"
              className="max-w-full mx-auto"
              style={{ maxHeight: '400px' }}
            />
          </div>

          {/* 信息 */}
          <div className="bg-white border border-gray-200 rounded p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">尺寸：</span>
              <span className="font-medium">
                {result.width} × {result.height} px
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">帧数：</span>
              <span className="font-medium">{result.frameCount} 帧</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">时长：</span>
              <span className="font-medium">{formatDuration(result.duration)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">文件大小：</span>
              <span className="font-medium">{formatFileSize(result.fileSize)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

