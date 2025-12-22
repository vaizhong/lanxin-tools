/**
 * 路径规划可视化工具
 * 功能：添加起点、终点和途经点，可视化路径，计算距离
 */

import { useState, useCallback } from 'react'
import { MapContainer, Polyline, Marker, Popup, useMapEvents } from 'react-leaflet'
import { Plus, Trash2, Download, Navigation, MapPin } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import * as XLSX from 'xlsx'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { Route, RoutePoint } from './types'
import {
  calculateTotalDistance,
  generateSegments,
  formatDistance,
  formatDuration,
} from './utils'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 自定义图标
const startIcon = L.divIcon({
  className: 'custom-marker',
  html: '<div style="background-color: #10B981; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

const endIcon = L.divIcon({
  className: 'custom-marker',
  html: '<div style="background-color: #EF4444; width: 24px; height: 24px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
  iconSize: [24, 24],
  iconAnchor: [12, 12],
})

const waypointIcon = L.divIcon({
  className: 'custom-marker',
  html: '<div style="background-color: #3B82F6; width: 20px; height: 20px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
})

// 地图点击事件处理
function MapClickHandler({
  onMapClick,
  addingPoint,
}: {
  onMapClick: (lat: number, lng: number) => void
  addingPoint: boolean
}) {
  useMapEvents({
    click: (e) => {
      if (addingPoint) {
        onMapClick(e.latlng.lat, e.latlng.lng)
      }
    },
  })
  return null
}

export default function RoutePlanner() {
  const { success } = useNotification()
  const { t } = useTranslation()

  const [routes, setRoutes] = useState<Route[]>([])
  const [currentRoute, setCurrentRoute] = useState<Route | null>(null)
  const [addingPoint, setAddingPoint] = useState(false)
  const [pointMode, setPointMode] = useState<'start' | 'waypoint' | 'end'>('waypoint')

  // 添加路径点
  const handleAddPoint = useCallback(
    (lat: number, lng: number) => {
      if (!currentRoute) {
        // 创建新路径
        const newRoute: Route = {
          id: `route-${Date.now()}`,
          name: `路径 ${routes.length + 1}`,
          points: [],
          segments: [],
          totalDistance: 0,
          color: '#3B82F6',
        }
        setCurrentRoute(newRoute)
        setRoutes([...routes, newRoute])
      }

      const point: RoutePoint = {
        id: `point-${Date.now()}`,
        lat,
        lng,
        type: pointMode,
      }

      const updatedRoute = { ...currentRoute! }
      
      if (pointMode === 'start') {
        // 起点：替换或插入到第一个位置
        updatedRoute.points = [point, ...updatedRoute.points.filter((p) => p.type !== 'start')]
      } else if (pointMode === 'end') {
        // 终点：替换或插入到最后一个位置
        updatedRoute.points = [...updatedRoute.points.filter((p) => p.type !== 'end'), point]
      } else {
        // 途经点：添加到中间
        const startPoints = updatedRoute.points.filter((p) => p.type === 'start')
        const endPoints = updatedRoute.points.filter((p) => p.type === 'end')
        const waypoints = updatedRoute.points.filter((p) => p.type === 'waypoint')
        updatedRoute.points = [...startPoints, ...waypoints, point, ...endPoints]
      }

      // 重新计算路径
      updatedRoute.segments = generateSegments(updatedRoute.points)
      updatedRoute.totalDistance = calculateTotalDistance(updatedRoute.points)
      updatedRoute.totalDuration = updatedRoute.segments.reduce(
        (sum, seg) => sum + (seg.duration || 0),
        0
      )

      setCurrentRoute(updatedRoute)
      setRoutes(routes.map((r) => (r.id === updatedRoute.id ? updatedRoute : r)))
      setAddingPoint(false)

      success(t('ui.common.routePointAdded'))
    },
    [currentRoute, routes, pointMode, success]
  )

  // 删除路径点
  const handleDeletePoint = useCallback(
    (routeId: string, pointId: string) => {
      const route = routes.find((r) => r.id === routeId)
      if (!route) return

      const updatedRoute = {
        ...route,
        points: route.points.filter((p) => p.id !== pointId),
      }

      updatedRoute.segments = generateSegments(updatedRoute.points)
      updatedRoute.totalDistance = calculateTotalDistance(updatedRoute.points)
      updatedRoute.totalDuration = updatedRoute.segments.reduce(
        (sum, seg) => sum + (seg.duration || 0),
        0
      )

      setRoutes(routes.map((r) => (r.id === routeId ? updatedRoute : r)))
      if (currentRoute?.id === routeId) {
        setCurrentRoute(updatedRoute)
      }
      success(t('ui.common.routePointDeleted'))
    },
    [routes, currentRoute, success]
  )

  // 创建新路径
  const handleCreateRoute = useCallback(() => {
    const newRoute: Route = {
      id: `route-${Date.now()}`,
      name: `路径 ${routes.length + 1}`,
      points: [],
      segments: [],
      totalDistance: 0,
      color: '#3B82F6',
    }
    setCurrentRoute(newRoute)
    setRoutes([...routes, newRoute])
    success(t('ui.common.newRouteCreated'))
  }, [routes, success])

  // 导出路径
  const handleExportRoute = useCallback(
    (route: Route) => {
      const data = [
        ['路径名称', route.name],
        ['总距离', formatDistance(route.totalDistance)],
        ['总时间', route.totalDuration ? formatDuration(route.totalDuration) : '未知'],
        [],
        ['序号', '类型', '纬度', '经度', '名称'],
        ...route.points.map((point, index) => [
          index + 1,
          point.type === 'start' ? '起点' : point.type === 'end' ? '终点' : '途经点',
          point.lat.toFixed(6),
          point.lng.toFixed(6),
          point.name || '',
        ]),
        [],
        ['段', '起点', '终点', '距离', '时间'],
        ...route.segments.map((seg, index) => [
          index + 1,
          `${seg.from.lat.toFixed(6)}, ${seg.from.lng.toFixed(6)}`,
          `${seg.to.lat.toFixed(6)}, ${seg.to.lng.toFixed(6)}`,
          formatDistance(seg.distance),
          seg.duration ? formatDuration(seg.duration) : '未知',
        ]),
      ]

      const wb = XLSX.utils.book_new()
      const ws = XLSX.utils.aoa_to_sheet(data)
      XLSX.utils.book_append_sheet(wb, ws, '路径规划')
      XLSX.writeFile(wb, `route_${Date.now()}.xlsx`)
      success(t('ui.common.routeExported'))
    },
    [success]
  )

  return (
    <div className="space-y-6">
      {/* 路径管理 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium">路径管理</h3>
          <button
            onClick={handleCreateRoute}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            创建新路径
          </button>
        </div>

        {/* 路径列表 */}
        {routes.length > 0 && (
          <div className="space-y-2">
            {routes.map((route) => (
              <div
                key={route.id}
                className={`p-3 border rounded cursor-pointer transition-colors ${
                  currentRoute?.id === route.id
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
                onClick={() => setCurrentRoute(route)}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium text-sm">{route.name}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {route.points.length} 个点 · {formatDistance(route.totalDistance)}
                      {route.totalDuration && ` · ${formatDuration(route.totalDuration)}`}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      handleExportRoute(route)
                    }}
                    className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1 text-sm"
                  >
                    <Download className="w-3 h-3" />
                    导出
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 添加路径点 */}
      {currentRoute && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">添加路径点</h3>
          <div className="space-y-4">
            <div className="flex gap-3">
              {[
                { value: 'start' as const, label: '起点', icon: MapPin },
                { value: 'waypoint' as const, label: '途经点', icon: Plus },
                { value: 'end' as const, label: '终点', icon: Navigation },
              ].map((mode) => (
                <button
                  key={mode.value}
                  onClick={() => {
                    setPointMode(mode.value)
                    setAddingPoint(true)
                  }}
                  className={`px-4 py-2 rounded border flex items-center gap-2 ${
                    pointMode === mode.value && addingPoint
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white border-gray-300 hover:border-blue-500'
                  }`}
                >
                  <mode.icon className="w-4 h-4" />
                  {mode.label}
                </button>
              ))}
            </div>
            {addingPoint && (
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <p className="text-sm text-blue-900">
                  请在地图上点击添加
                  {pointMode === 'start' ? '起点' : pointMode === 'end' ? '终点' : '途经点'}
                </p>
              </div>
            )}
          </div>

          {/* 路径点列表 */}
          {currentRoute.points.length > 0 && (
            <div className="mt-4 border-t border-gray-200 pt-4">
              <h4 className="font-medium mb-3">路径点列表</h4>
              <div className="space-y-2">
                {currentRoute.points.map((point, index) => (
                  <div
                    key={point.id}
                    className="flex items-center justify-between p-2 border border-gray-200 rounded"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-8">{index + 1}</span>
                      <span className="text-xs">
                        {point.type === 'start' ? '起点' : point.type === 'end' ? '终点' : '途经点'}
                      </span>
                      <span className="text-xs font-mono">
                        {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeletePoint(currentRoute.id, point.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 路径统计 */}
          {currentRoute.points.length >= 2 && (
            <div className="mt-4 border-t border-gray-200 pt-4">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <div className="text-xs text-gray-500 mb-1">总距离</div>
                  <div className="font-medium">{formatDistance(currentRoute.totalDistance)}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">总时间</div>
                  <div className="font-medium">
                    {currentRoute.totalDuration
                      ? formatDuration(currentRoute.totalDuration)
                      : '未知'}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">路径点数</div>
                  <div className="font-medium">{currentRoute.points.length}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 地图 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">地图</h3>
        <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
          <MapContainer
            center={[39.9042, 116.4074]}
            zoom={13}
            style={{ height: '100%', width: '100%' }}
          >
            <AutoFallbackTileLayer />
            <MapClickHandler onMapClick={handleAddPoint} addingPoint={addingPoint} />

            {/* 绘制所有路径 */}
            {routes.map((route) => {
              if (route.points.length < 2) return null

              return (
                <Polyline
                  key={route.id}
                  positions={route.points.map((p) => [p.lat, p.lng])}
                  pathOptions={{
                    color: route.color,
                    weight: route.id === currentRoute?.id ? 4 : 2,
                    opacity: route.id === currentRoute?.id ? 0.8 : 0.5,
                  }}
                />
              )
            })}

            {/* 绘制路径点 */}
            {routes.map((route) =>
              route.points.map((point) => {
                let icon = waypointIcon
                if (point.type === 'start') icon = startIcon
                if (point.type === 'end') icon = endIcon

                return (
                  <Marker key={point.id} position={[point.lat, point.lng]} icon={icon}>
                    <Popup>
                      <div className="text-sm">
                        <div className="font-medium">
                          {point.type === 'start'
                            ? '起点'
                            : point.type === 'end'
                            ? '终点'
                            : '途经点'}
                        </div>
                        <div className="text-xs font-mono mt-1">
                          {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                )
              })
            )}
          </MapContainer>
        </div>
      </div>
    </div>
  )
}

