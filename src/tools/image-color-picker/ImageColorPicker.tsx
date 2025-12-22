/**
 * 图片取色器工具
 * 功能：点击图片提取颜色，显示RGB/HEX/HSL值，生成调色板
 */

import { useState, useCallback, useRef } from 'react'
import { Upload, Droplet, Trash2, Copy, Download, Palette } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type { ImageFile, ColorInfo, PaletteColor, ColorHistory } from './types'

export default function ImageColorPicker() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const imageRef = useRef<HTMLImageElement>(null)

  // 状态管理
  const [imageFile, setImageFile] = useState<ImageFile | null>(null)
  const [colors, setColors] = useState<ColorInfo[]>([])
  const [palette, setPalette] = useState<PaletteColor[]>([])
  const [history, setHistory] = useState<ColorHistory[]>([])
  const [selectedColor, setSelectedColor] = useState<ColorInfo | null>(null)

  // 文件上传处理
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      if (!file.type.startsWith('image/')) {
        showError(t('ui.common.pleaseUploadImage'))
        return
      }

      try {
        const img = await loadImage(file)
        setImageFile({
          file,
          preview: URL.createObjectURL(file),
          width: img.width,
          height: img.height,
        })
        setColors([])
        setPalette([])
        success(t('ui.common.imageLoadSuccess'))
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

  // 初始化Canvas
  const initCanvas = useCallback(() => {
    if (!imageFile || !canvasRef.current || !imageRef.current) return

    const canvas = canvasRef.current
    const img = imageRef.current
    const ctx = canvas.getContext('2d')!

    // 设置Canvas尺寸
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
  }, [imageFile])

  // 图片加载完成后初始化Canvas
  const handleImageLoad = useCallback(() => {
    initCanvas()
  }, [initCanvas])

  // 点击图片取色
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (!canvasRef.current) return

      const canvas = canvasRef.current
      const rect = canvas.getBoundingClientRect()
      const x = Math.floor((e.clientX - rect.left) * (canvas.width / rect.width))
      const y = Math.floor((e.clientY - rect.top) * (canvas.height / rect.height))

      const ctx = canvas.getContext('2d')!
      const imageData = ctx.getImageData(x, y, 1, 1)
      const [r, g, b, a] = imageData.data

      const colorInfo: ColorInfo = {
        r,
        g,
        b,
        a: Math.round((a / 255) * 100) / 100,
        hex: rgbToHex(r, g, b),
        rgb: `rgb(${r}, ${g}, ${b})`,
        rgba: `rgba(${r}, ${g}, ${b}, ${(a / 255).toFixed(2)})`,
        hsl: rgbToHsl(r, g, b),
        x,
        y,
      }

      setSelectedColor(colorInfo)
      setColors((prev) => [colorInfo, ...prev].slice(0, 20))
      setHistory((prev) => [
        { color: colorInfo, timestamp: Date.now() },
        ...prev.slice(0, 50),
      ])

      success(`颜色已提取: ${colorInfo.hex}`)
    },
    [success]
  )

  // RGB转HEX
  const rgbToHex = (r: number, g: number, b: number): string => {
    return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase()}`
  }

  // RGB转HSL
  const rgbToHsl = (r: number, g: number, b: number): string => {
    r /= 255
    g /= 255
    b /= 255

    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    let h = 0
    let s = 0
    const l = (max + min) / 2

    if (max !== min) {
      const d = max - min
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min)

      switch (max) {
        case r:
          h = ((g - b) / d + (g < b ? 6 : 0)) / 6
          break
        case g:
          h = ((b - r) / d + 2) / 6
          break
        case b:
          h = ((r - g) / d + 4) / 6
          break
      }
    }

    return `hsl(${Math.round(h * 360)}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`
  }

  // 生成调色板（提取主色调）
  const handleGeneratePalette = useCallback(() => {
    if (!canvasRef.current) {
      showError(t('ui.common.pleaseUploadImageFirst'))
      return
    }

    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')!
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imageData.data

    // 简化采样（每10个像素采样一次）
    const colorMap = new Map<string, { r: number; g: number; b: number; count: number }>()

    for (let i = 0; i < data.length; i += 40) {
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      const key = `${Math.floor(r / 10) * 10},${Math.floor(g / 10) * 10},${Math.floor(b / 10) * 10}`

      if (colorMap.has(key)) {
        const existing = colorMap.get(key)!
        existing.count++
        existing.r = (existing.r * (existing.count - 1) + r) / existing.count
        existing.g = (existing.g * (existing.count - 1) + g) / existing.count
        existing.b = (existing.b * (existing.count - 1) + b) / existing.count
      } else {
        colorMap.set(key, { r, g, b, count: 1 })
      }
    }

    // 转换为调色板并排序
    const totalPixels = Array.from(colorMap.values()).reduce((sum, c) => sum + c.count, 0)
    const paletteColors: PaletteColor[] = Array.from(colorMap.values())
      .map((c) => ({
        color: {
          r: Math.round(c.r),
          g: Math.round(c.g),
          b: Math.round(c.b),
          a: 1,
          hex: rgbToHex(Math.round(c.r), Math.round(c.g), Math.round(c.b)),
          rgb: `rgb(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)})`,
          rgba: `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, 1)`,
          hsl: rgbToHsl(Math.round(c.r), Math.round(c.g), Math.round(c.b)),
          x: 0,
          y: 0,
        },
        percentage: (c.count / totalPixels) * 100,
      }))
      .sort((a, b) => b.percentage - a.percentage)
      .slice(0, 10)

    setPalette(paletteColors)
    success(`已生成调色板: ${paletteColors.length} 种主色调`)
  }, [success, showError])

  // 复制颜色值
  const handleCopyColor = (color: ColorInfo, format: 'hex' | 'rgb' | 'hsl') => {
    let text = ''
    switch (format) {
      case 'hex':
        text = color.hex
        break
      case 'rgb':
        text = color.rgb
        break
      case 'hsl':
        text = color.hsl
        break
    }

    navigator.clipboard.writeText(text).then(() => {
      success(`已复制: ${text}`)
    })
  }

  // 导出调色板
  const handleExportPalette = () => {
    if (palette.length === 0) {
      showError(t('ui.common.generatePaletteFirst'))
      return
    }

    const data = {
      palette: palette.map((p) => ({
        hex: p.color.hex,
        rgb: p.color.rgb,
        hsl: p.color.hsl,
        percentage: p.percentage.toFixed(2) + '%',
      })),
      generatedAt: new Date().toISOString(),
    }

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `palette_${Date.now()}.json`
    link.click()

    success(t('ui.common.paletteExported'))
  }

  // 清空
  const handleClear = () => {
    if (imageFile) URL.revokeObjectURL(imageFile.preview)
    setImageFile(null)
    setColors([])
    setPalette([])
    setHistory([])
    setSelectedColor(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          id="image-upload"
        />
        <label htmlFor="image-upload" className="cursor-pointer">
          <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-lg font-medium mb-2">点击上传图片</p>
          <p className="text-sm text-gray-500">支持 JPG、PNG、GIF、WebP 等格式</p>
        </label>
      </div>

      {/* 图片预览和取色 */}
      {imageFile && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">图片预览</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleGeneratePalette}
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 flex items-center gap-2 text-sm"
              >
                <Palette className="w-4 h-4" />
                生成调色板
              </button>
              <button
                onClick={handleClear}
                className="text-red-600 hover:text-red-700 flex items-center gap-1 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                清空
              </button>
            </div>
          </div>

          <div className="relative inline-block">
            <img
              ref={imageRef}
              src={imageFile.preview}
              alt={t('ui.common.imagePreview')}
              onLoad={handleImageLoad}
              className="max-w-full h-auto rounded border border-gray-200"
              style={{ display: 'none' }}
            />
            <canvas
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="max-w-full h-auto rounded border border-gray-200 cursor-crosshair hover:ring-2 hover:ring-blue-500 transition-all"
              style={{ maxHeight: '600px' }}
            />
            <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white px-2 py-1 rounded text-xs">
              <Droplet className="w-3 h-3 inline mr-1" />
              点击图片取色
            </div>
          </div>
        </div>
      )}

      {/* 当前选中颜色 */}
      {selectedColor && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">当前选中颜色</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 颜色预览 */}
            <div className="space-y-3">
              <div
                className="w-full h-32 rounded border border-gray-300"
                style={{ backgroundColor: selectedColor.rgba }}
              />
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <span className="text-gray-600">R:</span>
                  <span className="font-medium ml-1">{selectedColor.r}</span>
                </div>
                <div>
                  <span className="text-gray-600">G:</span>
                  <span className="font-medium ml-1">{selectedColor.g}</span>
                </div>
                <div>
                  <span className="text-gray-600">B:</span>
                  <span className="font-medium ml-1">{selectedColor.b}</span>
                </div>
              </div>
            </div>

            {/* 颜色值 */}
            <div className="space-y-2">
              {[
                { label: 'HEX', value: selectedColor.hex, format: 'hex' as const },
                { label: 'RGB', value: selectedColor.rgb, format: 'rgb' as const },
                { label: 'HSL', value: selectedColor.hsl, format: 'hsl' as const },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <span className="text-sm font-medium w-12">{item.label}:</span>
                  <code className="flex-1 px-2 py-1 bg-white border border-gray-300 rounded text-sm">
                    {item.value}
                  </code>
                  <button
                    onClick={() => handleCopyColor(selectedColor, item.format)}
                    className="p-1 hover:bg-gray-200 rounded"
                    title={t('ui.common.copy')}
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 提取的颜色列表 */}
      {colors.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">提取的颜色 ({colors.length})</h3>
          <div className="grid grid-cols-5 gap-3">
            {colors.map((color, index) => (
              <div
                key={index}
                onClick={() => setSelectedColor(color)}
                className={`cursor-pointer rounded border-2 transition-all ${
                  selectedColor?.hex === color.hex
                    ? 'border-blue-500 ring-2 ring-blue-200'
                    : 'border-gray-200 hover:border-blue-300'
                }`}
              >
                <div
                  className="w-full h-16 rounded-t"
                  style={{ backgroundColor: color.rgba }}
                />
                <div className="p-2 bg-gray-50 rounded-b">
                  <div className="text-xs font-mono font-medium">{color.hex}</div>
                  <div className="text-xs text-gray-500 mt-1">
                    ({color.x}, {color.y})
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 调色板 */}
      {palette.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">主色调调色板 ({palette.length})</h3>
            <button
              onClick={handleExportPalette}
              className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 flex items-center gap-2 text-sm"
            >
              <Download className="w-4 h-4" />
              导出调色板
            </button>
          </div>
          <div className="space-y-2">
            {palette.map((item, index) => (
              <div key={index} className="flex items-center gap-3">
                <div
                  className="w-16 h-16 rounded border border-gray-300"
                  style={{ backgroundColor: item.color.rgba }}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <code className="text-sm font-mono font-medium">{item.color.hex}</code>
                    <button
                      onClick={() => handleCopyColor(item.color, 'hex')}
                      className="p-1 hover:bg-gray-200 rounded"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="text-xs text-gray-600">
                    {item.color.rgb} · {item.percentage.toFixed(1)}%
                  </div>
                </div>
                <div className="w-32 bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-500 h-2 rounded-full"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 颜色历史 */}
      {history.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">颜色历史 ({history.length})</h3>
          <div className="grid grid-cols-10 gap-2">
            {history.slice(0, 20).map((item, index) => (
              <div
                key={index}
                onClick={() => setSelectedColor(item.color)}
                className="cursor-pointer rounded border border-gray-200 hover:border-blue-500 transition-colors"
                title={item.color.hex}
              >
                <div
                  className="w-full h-12 rounded"
                  style={{ backgroundColor: item.color.rgba }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

