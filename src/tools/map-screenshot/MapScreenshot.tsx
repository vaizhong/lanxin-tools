/**
 * 地图截图/导出工具
 * 功能：自定义截图区域，导出为PNG/JPG/PDF
 */

import { useState, useRef, useCallback, useEffect } from 'react'
import { MapContainer, useMap } from 'react-leaflet'
import { Camera, Download, Settings, X } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { ScreenshotSettings, ExportFormat, ExportQuality } from './types'
import { captureMap, formatFileSize } from './utils'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 地图组件（用于截图）
function MapComponent({ onMapReady }: { onMapReady: (map: L.Map) => void }) {
  const map = useMap()

  useEffect(() => {
    onMapReady(map)
  }, [map, onMapReady])

  return (
    <>
      <AutoFallbackTileLayer />
    </>
  )
}

export default function MapScreenshot() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const mapRef = useRef<L.Map | null>(null)
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<{
    url: string
    size: number
    format: ExportFormat
    width: number
    height: number
  } | null>(null)

  // 设置面板
  const [showSettings, setShowSettings] = useState(false)
  const [settings, setSettings] = useState<ScreenshotSettings>({
    format: 'png',
    quality: 'high',
    dpi: 300,
    width: 800,
    height: 600,
  })

  // 地图初始化
  const handleMapReady = useCallback((map: L.Map) => {
    mapRef.current = map
  }, [])

  // 截图
  const handleCapture = useCallback(async () => {
    if (!mapContainerRef.current) {
      showError(t('ui.common.mapContainerNotFound'))
      return
    }

    setProcessing(true)
    setResult(null)

    try {
      const result = await captureMap(mapContainerRef.current, settings)

      setResult({
        url: result.url,
        size: result.size,
        format: result.format,
        width: result.width,
        height: result.height,
      })

      success(t('ui.common.screenshotSuccess'), [
        { label: t('ui.common.format'), value: result.format.toUpperCase() },
        { label: t('ui.common.size'), value: `${result.width} × ${result.height} px` },
        { label: '文件大小', value: formatFileSize(result.size) },
      ])
    } catch (err) {
      showError(`截图失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [settings, success, showError])

  // 下载
  const handleDownload = useCallback(() => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.url
    const ext = result.format === 'pdf' ? 'pdf' : result.format === 'jpg' ? 'jpg' : 'png'
    link.download = `map_screenshot_${Date.now()}.${ext}`
    link.click()
    URL.revokeObjectURL(result.url)
    success(t('ui.common.downloadSuccess'))
  }, [result, success])

  // 清除结果
  const clearResult = useCallback(() => {
    if (result?.url) {
      URL.revokeObjectURL(result.url)
    }
    setResult(null)
  }, [result])

  useEffect(() => {
    return () => {
      if (result?.url) {
        URL.revokeObjectURL(result.url)
      }
    }
  }, [result])

  return (
    <div className="space-y-6">
      {/* 设置面板 */}
      {showSettings && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">导出设置</h3>
            <button
              onClick={() => setShowSettings(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            {/* 格式选择 */}
            <div>
              <label className="block text-sm font-medium mb-2">导出格式</label>
              <div className="flex gap-3">
                {(['png', 'jpg', 'pdf'] as ExportFormat[]).map((format) => (
                  <button
                    key={format}
                    onClick={() => setSettings({ ...settings, format })}
                    className={`px-4 py-2 rounded border text-sm ${
                      settings.format === format
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {format.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            {/* 质量选择（PNG/JPG） */}
            {settings.format !== 'pdf' && (
              <div>
                <label className="block text-sm font-medium mb-2">图片质量</label>
                <div className="flex gap-3">
                  {(['low', 'medium', 'high', 'ultra'] as ExportQuality[]).map((quality) => (
                    <button
                      key={quality}
                      onClick={() => setSettings({ ...settings, quality })}
                      className={`px-4 py-2 rounded border text-sm ${
                        settings.quality === quality
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white border-gray-300 hover:border-blue-500'
                      }`}
                    >
                      {quality === 'low' ? '低' : quality === 'medium' ? '中' : quality === 'high' ? '高' : '超高'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* DPI设置 */}
            <div>
              <label className="block text-sm font-medium mb-2">
                DPI（分辨率）: {settings.dpi}
              </label>
              <input
                type="range"
                min="72"
                max="600"
                step="24"
                value={settings.dpi}
                onChange={(e) => setSettings({ ...settings, dpi: parseInt(e.target.value) })}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>72 (屏幕)</span>
                <span>300 (打印)</span>
                <span>600 (高清)</span>
              </div>
            </div>

            {/* 尺寸设置 */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">宽度 (px)</label>
                <input
                  type="number"
                  value={settings.width}
                  onChange={(e) => setSettings({ ...settings, width: parseInt(e.target.value) || 800 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                  min="100"
                  max="10000"
                />
                <p className="text-xs text-gray-500 mt-1">截图时的宽度（地图预览宽度固定为100%）</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">高度 (px)</label>
                <input
                  type="number"
                  value={settings.height}
                  onChange={(e) => setSettings({ ...settings, height: parseInt(e.target.value) || 600 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                  min="100"
                  max="10000"
                />
                <p className="text-xs text-gray-500 mt-1">截图时的高度（地图预览最大800px）</p>
              </div>
            </div>

            {/* 水印设置 */}
            <div className="border-t border-gray-200 pt-4">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium">添加水印</label>
                <button
                  onClick={() => {
                    if (settings.watermark) {
                      const { watermark, ...rest } = settings
                      setSettings(rest)
                    } else {
                      setSettings({
                        ...settings,
                        watermark: {
                          text: '地图截图',
                          position: 'bottom-right',
                          fontSize: 16,
                          color: '#000000',
                          opacity: 0.5,
                        },
                      })
                    }
                  }}
                  className={`px-3 py-1 rounded text-sm ${
                    settings.watermark
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {settings.watermark ? '已启用' : '启用'}
                </button>
              </div>

              {settings.watermark && (
                <div className="space-y-3 bg-gray-50 p-3 rounded">
                  <div>
                    <label className="block text-xs mb-1">水印文字</label>
                    <input
                      type="text"
                      value={settings.watermark.text}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          watermark: { ...settings.watermark!, text: e.target.value },
                        })
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">位置</label>
                    <div className="grid grid-cols-2 gap-2">
                      {(['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const).map((pos) => (
                        <button
                          key={pos}
                          onClick={() =>
                            setSettings({
                              ...settings,
                              watermark: { ...settings.watermark!, position: pos },
                            })
                          }
                          className={`px-2 py-1 rounded text-xs ${
                            settings.watermark?.position === pos
                              ? 'bg-blue-500 text-white'
                              : 'bg-white border border-gray-300'
                          }`}
                        >
                          {pos === 'top-left' ? '左上' : pos === 'top-right' ? '右上' : pos === 'bottom-left' ? '左下' : '右下'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs mb-1">字体大小</label>
                      <input
                        type="number"
                        value={settings.watermark.fontSize}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            watermark: { ...settings.watermark!, fontSize: parseInt(e.target.value) || 16 },
                          })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                        min="10"
                        max="72"
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1">透明度</label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={settings.watermark.opacity}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            watermark: { ...settings.watermark!, opacity: parseFloat(e.target.value) },
                          })
                        }
                        className="w-full"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 标题设置 */}
            <div className="border-t border-gray-200 pt-4">
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium">添加标题</label>
                <button
                  onClick={() => {
                    if (settings.title) {
                      const { title, ...rest } = settings
                      setSettings(rest)
                    } else {
                      setSettings({
                        ...settings,
                        title: {
                          text: '地图标题',
                          fontSize: 24,
                          color: '#000000',
                          position: 'top',
                        },
                      })
                    }
                  }}
                  className={`px-3 py-1 rounded text-sm ${
                    settings.title ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {settings.title ? '已启用' : '启用'}
                </button>
              </div>

              {settings.title && (
                <div className="space-y-3 bg-gray-50 p-3 rounded">
                  <div>
                    <label className="block text-xs mb-1">标题文字</label>
                    <input
                      type="text"
                      value={settings.title.text}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          title: { ...settings.title!, text: e.target.value },
                        })
                      }
                      className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs mb-1">字体大小</label>
                      <input
                        type="number"
                        value={settings.title.fontSize}
                        onChange={(e) =>
                          setSettings({
                            ...settings,
                            title: { ...settings.title!, fontSize: parseInt(e.target.value) || 24 },
                          })
                        }
                        className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                        min="12"
                        max="72"
                      />
                    </div>
                    <div>
                      <label className="block text-xs mb-1">位置</label>
                      <div className="flex gap-2">
                        {(['top', 'bottom'] as const).map((pos) => (
                          <button
                            key={pos}
                            onClick={() =>
                              setSettings({
                                ...settings,
                                title: { ...settings.title!, position: pos },
                              })
                            }
                            className={`px-2 py-1 rounded text-xs ${
                              settings.title?.position === pos
                                ? 'bg-blue-500 text-white'
                                : 'bg-white border border-gray-300'
                            }`}
                          >
                            {pos === 'top' ? '顶部' : '底部'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 操作栏 */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              设置
            </button>
            <button
              onClick={handleCapture}
              disabled={processing}
              className="px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Camera className="w-4 h-4" />
              {processing ? '截图中...' : '截图'}
            </button>
          </div>
          {result && (
            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-600">
                {result.format.toUpperCase()} · {formatFileSize(result.size)}
              </span>
              <button
                onClick={handleDownload}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                下载
              </button>
              <button
                onClick={clearResult}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 地图容器 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">地图预览</h3>
        <div
          ref={mapContainerRef}
          className="w-full rounded border border-gray-300 overflow-hidden"
          style={{ 
            height: `${Math.min(settings.height, 800)}px`, 
            width: '100%',
            maxWidth: '100%',
            minHeight: '400px'
          }}
        >
          <MapContainer
            center={[39.9042, 116.4074]}
            zoom={13}
            style={{ height: '100%', width: '100%', zIndex: 0 }}
            zoomControl={true}
            scrollWheelZoom={true}
          >
            <MapComponent onMapReady={handleMapReady} />
          </MapContainer>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          当前尺寸: {settings.width} × {settings.height} px · DPI: {settings.dpi}
        </p>
      </div>

      {/* 预览结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <h3 className="font-medium text-green-900 mb-4">截图预览</h3>
          <div className="bg-white border border-gray-200 rounded p-4">
            <img
              src={result.url}
              alt={t('ui.common.screenshotPreview')}
              className="max-w-full h-auto rounded"
              style={{ maxHeight: '600px' }}
            />
            <div className="mt-4 text-xs text-gray-600 space-y-1">
              <div>格式: {result.format.toUpperCase()}</div>
              <div>尺寸: {result.width} × {result.height} px</div>
              <div>文件大小: {formatFileSize(result.size)}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

