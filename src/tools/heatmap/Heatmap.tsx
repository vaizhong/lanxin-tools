/**
 * 热力图生成工具
 * 功能：根据坐标点数据生成热力图，可视化数据密度
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { MapContainer, useMap } from 'react-leaflet'
import { Upload, Download, Settings, Trash2 } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import * as XLSX from 'xlsx'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { HeatPoint, HeatmapSettings } from './types'
import { drawHeatmap, defaultGradient } from './utils'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 地图就绪处理器
function MapReadyHandler({ onMapReady }: { onMapReady: (map: L.Map) => void }) {
  const map = useMap()
  useEffect(() => {
    onMapReady(map)
  }, [map, onMapReady])
  return null
}

// 热力图图层组件
function HeatmapLayer({
  points,
  settings,
  mapBounds,
}: {
  points: HeatPoint[]
  settings: HeatmapSettings
  mapBounds: L.LatLngBounds | null
}) {
  const map = useMap()
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const overlayRef = useRef<L.ImageOverlay | null>(null)

  useEffect(() => {
    if (!mapBounds || points.length === 0) return

    // 创建canvas
    const canvas = document.createElement('canvas')
    canvas.width = 1024
    canvas.height = 1024
    canvasRef.current = canvas

    // 绘制热力图
    drawHeatmap(canvas, points, settings)

    // 创建图片覆盖层
    const imageUrl = canvas.toDataURL('image/png')
    const bounds = mapBounds

    if (overlayRef.current) {
      map.removeLayer(overlayRef.current)
    }

    const overlay = L.imageOverlay(imageUrl, bounds, {
      opacity: 0.6,
    })
    overlay.addTo(map)
    overlayRef.current = overlay

    return () => {
      if (overlayRef.current) {
        map.removeLayer(overlayRef.current)
      }
    }
  }, [points, settings, mapBounds, map])

  return null
}

export default function Heatmap() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [points, setPoints] = useState<HeatPoint[]>([])
  const [mapBounds, setMapBounds] = useState<L.LatLngBounds | null>(null)
  const [settings, setSettings] = useState<HeatmapSettings>({
    radius: 25,
    blur: 15,
    maxOpacity: 0.8,
    minOpacity: 0.1,
    gradient: defaultGradient,
  })
  const [showSettings, setShowSettings] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  // 地图边界更新
  const handleMapReady = useCallback((map: L.Map) => {
    const updateBounds = () => {
      setMapBounds(map.getBounds())
    }
    map.on('moveend', updateBounds)
    map.on('zoomend', updateBounds)
    updateBounds()
  }, [])

  // 处理文件上传
  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      try {
        const ext = file.name.split('.').pop()?.toLowerCase()
        let newPoints: HeatPoint[] = []

        if (ext === 'xlsx' || ext === 'xls') {
          const data = await file.arrayBuffer()
          const workbook = XLSX.read(data, { type: 'array' })
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
          const jsonData = XLSX.utils.sheet_to_json(firstSheet, {
            header: 1,
            defval: '',
          }) as any[][]

          if (jsonData.length === 0) {
            throw new Error('文件为空')
          }

          // 假设第一列是纬度，第二列是经度，第三列是强度（可选）
          newPoints = jsonData
            .slice(1) // 跳过表头
            .map((row) => {
              const lat = parseFloat(String(row[0] || ''))
              const lng = parseFloat(String(row[1] || ''))
              const intensity = row[2] !== undefined ? parseFloat(String(row[2] || '1')) : 1

              if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                return {
                  lat,
                  lng,
                  intensity: Math.max(0, Math.min(1, intensity)),
                }
              }
              return null
            })
            .filter((p): p is HeatPoint => p !== null)
        } else if (ext === 'csv' || ext === 'txt') {
          const text = await file.text()
          const lines = text.split('\n').filter((line) => line.trim().length > 0)

          newPoints = lines
            .slice(1) // 跳过表头
            .map((line) => {
              const parts = line.split(/[,\s]+/).filter((p) => p.length > 0)
              if (parts.length >= 2) {
                const lat = parseFloat(parts[0])
                const lng = parseFloat(parts[1])
                const intensity = parts[2] ? parseFloat(parts[2]) : 1

                if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
                  return {
                    lat,
                    lng,
                    intensity: Math.max(0, Math.min(1, intensity)),
                  }
                }
              }
              return null
            })
            .filter((p): p is HeatPoint => p !== null)
        } else {
          throw new Error('不支持的文件格式')
        }

        if (newPoints.length === 0) {
          throw new Error('没有有效的坐标数据')
        }

        setPoints(newPoints)
        success(`文件读取成功，共 ${newPoints.length} 个数据点`)
      } catch (err) {
        showError(`文件读取失败: ${err instanceof Error ? err.message : String(err)}`)
      }
    },
    [success, showError]
  )

  // 导出热力图
  const handleExport = useCallback(() => {
    // 创建临时canvas
    const canvas = document.createElement('canvas')
    canvas.width = 1920
    canvas.height = 1080
    drawHeatmap(canvas, points, settings)
    canvas.toBlob((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `heatmap_${Date.now()}.png`
        link.click()
        URL.revokeObjectURL(url)
        success(t('ui.common.heatmapExported'))
      }
    }, 'image/png')
  }, [points, settings, success])

  return (
    <div className="space-y-6">
      {/* 设置面板 */}
      {showSettings && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">热力图设置</h3>
            <button
              onClick={() => setShowSettings(false)}
              className="text-gray-500 hover:text-gray-700"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">半径: {settings.radius}px</label>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={settings.radius}
                onChange={(e) => setSettings({ ...settings, radius: parseInt(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">模糊: {settings.blur}px</label>
              <input
                type="range"
                min="5"
                max="50"
                step="5"
                value={settings.blur}
                onChange={(e) => setSettings({ ...settings, blur: parseInt(e.target.value) })}
                className="w-full"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                最大透明度: {settings.maxOpacity.toFixed(2)}
              </label>
              <input
                type="range"
                min="0"
                max="1"
                step="0.1"
                value={settings.maxOpacity}
                onChange={(e) => setSettings({ ...settings, maxOpacity: parseFloat(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
        </div>
      )}

      {/* 操作栏 */}
      <div className="bg-white border border-gray-200 rounded-lg p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
            >
              <Upload className="w-4 h-4" />
              上传数据文件
            </button>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
            >
              <Settings className="w-4 h-4" />
              设置
            </button>
            {points.length > 0 && (
              <button
                onClick={handleExport}
                className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                导出图片
              </button>
            )}
          </div>
          {points.length > 0 && (
            <div className="text-sm text-gray-600">
              数据点: {points.length}
            </div>
          )}
        </div>
      </div>

      {/* 地图 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">热力图</h3>
        <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
          <MapContainer
            center={[39.9042, 116.4074]}
            zoom={13}
            style={{ height: '100%', width: '100%' }}
          >
            <MapReadyHandler onMapReady={handleMapReady} />
            <AutoFallbackTileLayer />
            <HeatmapLayer points={points} settings={settings} mapBounds={mapBounds} />
          </MapContainer>
        </div>
        <p className="text-xs text-gray-500 mt-2">
          上传包含坐标数据的Excel/CSV文件，系统将自动生成热力图
        </p>
      </div>
    </div>
  )
}

