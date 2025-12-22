/**
 * 地理围栏工具
 * 功能：绘制围栏，检测坐标点是否在围栏内
 */

import { useState, useCallback, useRef } from 'react'
import { MapContainer, Circle, Polygon, Marker, Popup, useMapEvents } from 'react-leaflet'
import { Plus, Trash2, Upload, Download, CheckCircle, XCircle, Edit2, Save } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import * as XLSX from 'xlsx'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { Geofence, GeofenceCheckResult } from './types'
import { isPointInGeofence, batchCheckPoints, calculatePolygonArea, formatArea } from './utils'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 地图点击事件处理（用于绘制多边形）
function MapClickHandler({
  onMapClick,
  drawingPolygon,
}: {
  onMapClick: (lat: number, lng: number) => void
  drawingPolygon: boolean
}) {
  useMapEvents({
    click: (e) => {
      if (drawingPolygon) {
        onMapClick(e.latlng.lat, e.latlng.lng)
      }
    },
  })
  return null
}

export default function Geofence() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [geofences, setGeofences] = useState<Geofence[]>([])
  const [drawingMode, setDrawingMode] = useState<'circle' | 'polygon' | null>(null)
  const [currentCircle, setCurrentCircle] = useState<{ center: [number, number]; radius: number } | null>(null)
  const [currentPolygon, setCurrentPolygon] = useState<[number, number][]>([])
  const [editingGeofence, setEditingGeofence] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  // 批量检测
  const [checkMode, setCheckMode] = useState<'single' | 'batch' | 'file'>('single')
  const [checkPoint, setCheckPoint] = useState({ lat: '', lng: '' })
  const [checkResults, setCheckResults] = useState<GeofenceCheckResult[]>([])
  const [batchInput, setBatchInput] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 创建圆形围栏
  const handleCreateCircle = useCallback(() => {
    setDrawingMode('circle')
    setCurrentCircle(null)
    setCurrentPolygon([])
    success(t('ui.common.clickToSetCenter'))
  }, [success])

  // 创建多边形围栏
  const handleCreatePolygon = useCallback(() => {
    setDrawingMode('polygon')
    setCurrentCircle(null)
    setCurrentPolygon([])
    success(t('ui.common.clickToDrawPolygon'))
  }, [success])

  // 地图点击处理
  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      if (drawingMode === 'circle') {
        if (!currentCircle) {
          setCurrentCircle({ center: [lat, lng], radius: 1000 })
        }
      } else if (drawingMode === 'polygon') {
        setCurrentPolygon([...currentPolygon, [lat, lng]])
      }
    },
    [drawingMode, currentCircle, currentPolygon]
  )

  // 完成绘制
  const handleFinishDrawing = useCallback(() => {
    if (drawingMode === 'circle' && currentCircle) {
      const name = `圆形围栏 ${geofences.length + 1}`
      const newGeofence: Geofence = {
        id: `geofence-${Date.now()}`,
        type: 'circle',
        name,
        color: '#3B82F6',
        opacity: 0.3,
        center: currentCircle.center,
        radius: currentCircle.radius,
      }
      setGeofences([...geofences, newGeofence])
      setDrawingMode(null)
      setCurrentCircle(null)
      success(t('ui.common.circleGeofenceCreated'))
    } else if (drawingMode === 'polygon' && currentPolygon.length >= 3) {
      const name = `多边形围栏 ${geofences.length + 1}`
      const newGeofence: Geofence = {
        id: `geofence-${Date.now()}`,
        type: 'polygon',
        name,
        color: '#10B981',
        opacity: 0.3,
        points: currentPolygon.map((p) => [p[0], p[1]]),
      }
      setGeofences([...geofences, newGeofence])
      setDrawingMode(null)
      setCurrentPolygon([])
      success(t('ui.common.polygonGeofenceCreated'))
    } else {
      showError(t('ui.common.pleaseCompleteGeofenceDrawing'))
    }
  }, [drawingMode, currentCircle, currentPolygon, geofences, success, showError])

  // 删除围栏
  const handleDeleteGeofence = useCallback(
    (id: string) => {
      setGeofences(geofences.filter((g) => g.id !== id))
      success(t('ui.common.geofenceDeleted'))
    },
    [geofences, success]
  )

  // 编辑围栏名称
  const handleEditName = useCallback(
    (id: string) => {
      const geofence = geofences.find((g) => g.id === id)
      if (geofence) {
        setEditingGeofence(id)
        setEditingName(geofence.name)
      }
    },
    [geofences]
  )

  const handleSaveName = useCallback(() => {
    if (editingGeofence) {
      setGeofences(
        geofences.map((g) => (g.id === editingGeofence ? { ...g, name: editingName } : g))
      )
      setEditingGeofence(null)
      setEditingName('')
      success(t('ui.common.nameUpdated'))
    }
  }, [editingGeofence, editingName, geofences, success])

  // 单点检测
  const handleSingleCheck = useCallback(() => {
    const lat = parseFloat(checkPoint.lat)
    const lng = parseFloat(checkPoint.lng)

    if (isNaN(lat) || isNaN(lng)) {
      showError(t('ui.common.pleaseEnterValidCoordinate'))
      return
    }

    if (geofences.length === 0) {
      showError(t('ui.common.pleaseCreateGeofenceFirst'))
      return
    }

    const results: GeofenceCheckResult[] = geofences.map((geofence) => ({
      coordinate: { lat, lng },
      inside: isPointInGeofence({ lat, lng }, geofence),
      geofenceId: geofence.id,
      geofenceName: geofence.name,
    }))

    setCheckResults(results)
    const insideCount = results.filter((r) => r.inside).length
    success(`检测完成：${insideCount}/${results.length} 个围栏内`)
  }, [checkPoint, geofences, success, showError])

  // 批量检测
  const handleBatchCheck = useCallback(() => {
    const lines = batchInput
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    if (lines.length === 0) {
      showError(t('ui.common.pleaseEnterCoordinateData'))
      return
    }

    if (geofences.length === 0) {
      showError(t('ui.common.pleaseCreateGeofenceFirst'))
      return
    }

    const points: Array<{ lat: number; lng: number }> = []

    for (const line of lines) {
      const parts = line.split(/[,\s]+/).filter((p) => p.length > 0)
      if (parts.length >= 2) {
        const lat = parseFloat(parts[0])
        const lng = parseFloat(parts[1])
        if (!isNaN(lat) && !isNaN(lng)) {
          points.push({ lat, lng })
        }
      }
    }

    if (points.length === 0) {
      showError(t('ui.common.noValidCoordinateDataForCheck'))
      return
    }

    const results = batchCheckPoints(points, geofences)
    setCheckResults(results)

    const insideCount = results.filter((r) => r.inside).length
    success(`批量检测完成：${points.length} 个点，${insideCount} 个在围栏内`)
  }, [batchInput, geofences, success, showError])

  // 文件检测
  const handleFileCheck = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      if (geofences.length === 0) {
        showError(t('ui.common.pleaseCreateGeofenceFirst'))
        return
      }

      try {
        const ext = file.name.split('.').pop()?.toLowerCase()
        let points: Array<{ lat: number; lng: number }> = []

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

          // 假设第一列是纬度，第二列是经度
          points = jsonData
            .slice(1) // 跳过表头
            .map((row) => {
              const lat = parseFloat(String(row[0] || ''))
              const lng = parseFloat(String(row[1] || ''))
              if (!isNaN(lat) && !isNaN(lng)) {
                return { lat, lng }
              }
              return null
            })
            .filter((p): p is { lat: number; lng: number } => p !== null)
        } else if (ext === 'csv' || ext === 'txt') {
          const text = await file.text()
          const lines = text.split('\n').filter((line) => line.trim().length > 0)

          points = lines
            .slice(1) // 跳过表头
            .map((line) => {
              const parts = line.split(/[,\s]+/).filter((p) => p.length > 0)
              if (parts.length >= 2) {
                const lat = parseFloat(parts[0])
                const lng = parseFloat(parts[1])
                if (!isNaN(lat) && !isNaN(lng)) {
                  return { lat, lng }
                }
              }
              return null
            })
            .filter((p): p is { lat: number; lng: number } => p !== null)
        } else {
          throw new Error('不支持的文件格式')
        }

        if (points.length === 0) {
          throw new Error('没有有效的坐标数据')
        }

        const results = batchCheckPoints(points, geofences)
        setCheckResults(results)

        const insideCount = results.filter((r) => r.inside).length
        success(`文件检测完成：${points.length} 个点，${insideCount} 个在围栏内`)
      } catch (err) {
        showError(`文件读取失败: ${err instanceof Error ? err.message : String(err)}`)
      }
    },
    [geofences, success, showError]
  )

  // 导出结果
  const handleExportResults = useCallback(() => {
    if (checkResults.length === 0) {
      showError(t('ui.common.noCheckResults'))
      return
    }

    const csv = [
      '纬度,经度,围栏名称,是否在围栏内',
      ...checkResults.map((r) =>
        `${r.coordinate.lat.toFixed(6)},${r.coordinate.lng.toFixed(6)},"${r.geofenceName}",${r.inside ? '是' : '否'}`
      ),
    ].join('\n')

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `geofence_check_${Date.now()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    success(t('ui.common.exportSuccess'))
  }, [checkResults, success, showError])

  return (
    <div className="space-y-6">
      {/* 围栏绘制工具 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">围栏管理</h3>
        <div className="flex gap-3 mb-4">
          <button
            onClick={handleCreateCircle}
            className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            创建圆形围栏
          </button>
          <button
            onClick={handleCreatePolygon}
            className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            创建多边形围栏
          </button>
          {drawingMode && (
            <button
              onClick={handleFinishDrawing}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              完成绘制
            </button>
          )}
        </div>

        {/* 围栏列表 */}
        {geofences.length > 0 && (
          <div className="space-y-2">
            {geofences.map((geofence) => (
              <div
                key={geofence.id}
                className="flex items-center justify-between p-3 border border-gray-200 rounded"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: geofence.color }}
                  />
                  {editingGeofence === geofence.id ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        className="px-2 py-1 border border-gray-300 rounded text-sm"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            handleSaveName()
                          }
                        }}
                      />
                      <button
                        onClick={handleSaveName}
                        className="text-green-600 hover:text-green-700"
                      >
                        <Save className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="text-sm">{geofence.name}</span>
                      <span className="text-xs text-gray-500">
                        {geofence.type === 'circle'
                          ? `半径: ${geofence.radius?.toFixed(0)}m`
                          : `面积: ${formatArea(calculatePolygonArea(geofence.points || []))}`}
                      </span>
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleEditName(geofence.id)}
                    className="text-blue-600 hover:text-blue-700"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteGeofence(geofence.id)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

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
            <MapClickHandler onMapClick={handleMapClick} drawingPolygon={drawingMode === 'polygon'} />

            {/* 绘制中的圆形 */}
            {currentCircle && (
              <Circle
                center={currentCircle.center}
                radius={currentCircle.radius}
                pathOptions={{ color: '#3B82F6', fillOpacity: 0.3 }}
              />
            )}

            {/* 绘制中的多边形 */}
            {currentPolygon.length > 0 && (
              <Polygon
                positions={currentPolygon}
                pathOptions={{ color: '#10B981', fillOpacity: 0.3 }}
              />
            )}

            {/* 已创建的围栏 */}
            {geofences.map((geofence) => {
              if (geofence.type === 'circle' && geofence.center && geofence.radius) {
                return (
                  <Circle
                    key={geofence.id}
                    center={geofence.center}
                    radius={geofence.radius}
                    pathOptions={{
                      color: geofence.color,
                      fillOpacity: geofence.opacity,
                    }}
                  />
                )
              } else if (geofence.type === 'polygon' && geofence.points) {
                return (
                  <Polygon
                    key={geofence.id}
                    positions={geofence.points}
                    pathOptions={{
                      color: geofence.color,
                      fillOpacity: geofence.opacity,
                    }}
                  />
                )
              }
              return null
            })}

            {/* 检测结果标记 */}
            {checkResults.map((result, index) => (
              <Marker
                key={`result-${index}`}
                position={[result.coordinate.lat, result.coordinate.lng]}
              >
                <Popup>
                  <div className="text-sm">
                    <div className="font-medium">{result.geofenceName}</div>
                    <div className={result.inside ? 'text-green-600' : 'text-red-600'}>
                      {result.inside ? '在围栏内' : '在围栏外'}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>

      {/* 坐标检测 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">坐标检测</h3>
        <div className="space-y-4">
          {/* 检测模式选择 */}
          <div className="flex gap-3">
            {[
              { value: 'single' as const, label: '单个检测' },
              { value: 'batch' as const, label: '批量检测' },
              { value: 'file' as const, label: '文件上传' },
            ].map((mode) => (
              <button
                key={mode.value}
                onClick={() => setCheckMode(mode.value)}
                className={`px-4 py-2 rounded border ${
                  checkMode === mode.value
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {/* 单个检测 */}
          {checkMode === 'single' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">纬度</label>
                  <input
                    type="number"
                    step="any"
                    value={checkPoint.lat}
                    onChange={(e) => setCheckPoint({ ...checkPoint, lat: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">经度</label>
                  <input
                    type="number"
                    step="any"
                    value={checkPoint.lng}
                    onChange={(e) => setCheckPoint({ ...checkPoint, lng: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
              </div>
              <button
                onClick={handleSingleCheck}
                className="w-full bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
              >
                检测
              </button>
            </div>
          )}

          {/* 批量检测 */}
          {checkMode === 'batch' && (
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium mb-2">
                  坐标列表（每行一个，格式：纬度,经度）
                </label>
                <textarea
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  className="w-full h-32 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
                  placeholder="39.9042,116.4074&#10;31.2304,121.4737"
                />
              </div>
              <button
                onClick={handleBatchCheck}
                className="w-full bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600"
              >
                批量检测
              </button>
            </div>
          )}

          {/* 文件上传 */}
          {checkMode === 'file' && (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv,.txt"
                onChange={handleFileCheck}
                className="hidden"
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full px-6 py-3 border-2 border-dashed border-gray-300 rounded hover:border-blue-500 flex items-center justify-center gap-2"
              >
                <Upload className="w-5 h-5" />
                上传文件（Excel/CSV/TXT）
              </button>
            </div>
          )}

          {/* 检测结果 */}
          {checkResults.length > 0 && (
            <div className="border-t border-gray-200 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium">检测结果 ({checkResults.length} 条)</h4>
                <button
                  onClick={handleExportResults}
                  className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  导出CSV
                </button>
              </div>
              <div className="max-h-64 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3">坐标</th>
                      <th className="text-left py-2 px-3">围栏</th>
                      <th className="text-left py-2 px-3">状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {checkResults.map((result, index) => (
                      <tr key={index} className="border-b border-gray-100">
                        <td className="py-2 px-3 font-mono text-xs">
                          {result.coordinate.lat.toFixed(6)}, {result.coordinate.lng.toFixed(6)}
                        </td>
                        <td className="py-2 px-3 text-xs">{result.geofenceName}</td>
                        <td className="py-2 px-3">
                          {result.inside ? (
                            <span className="text-green-600 flex items-center gap-1">
                              <CheckCircle className="w-4 h-4" />
                              在围栏内
                            </span>
                          ) : (
                            <span className="text-red-600 flex items-center gap-1">
                              <XCircle className="w-4 h-4" />
                              在围栏外
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

