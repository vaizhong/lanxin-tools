/**
 * 距离测量工具
 * 功能：点击地图测量距离和面积
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import { MapContainer, Marker, Polyline, Polygon, useMapEvents } from 'react-leaflet'
import { Trash2, Download, Ruler, Square, Upload, FileText, MapPin } from 'lucide-react'
import * as XLSX from 'xlsx'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import * as turf from '@turf/turf'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { MeasurementPoint, MeasurementMode } from './types'
export type InputMode = 'map' | 'manual' | 'file'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 地图点击事件处理组件
function MapClickHandler({
  onMapClick,
}: {
  onMapClick: (lat: number, lng: number) => void
}) {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}

export default function DistanceMeasurement() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [inputMode, setInputMode] = useState<InputMode>('map')
  const [mode, setMode] = useState<MeasurementMode>('distance')
  const [points, setPoints] = useState<MeasurementPoint[]>([])
  const [result, setResult] = useState<{
    totalDistance: number
    totalArea?: number
  } | null>(null)

  // 手动输入坐标
  const [manualInput, setManualInput] = useState({
    point1: { lat: '', lng: '' },
    point2: { lat: '', lng: '' },
  })

  // 文件上传
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<{
    headers: string[]
    rows: any[][]
    lat1ColumnIndex: number | null
    lng1ColumnIndex: number | null
    lat2ColumnIndex: number | null
    lng2ColumnIndex: number | null
    fileType: 'excel' | 'csv' | 'txt'
  } | null>(null)
  const [fileResults, setFileResults] = useState<Array<{
    point1: { lat: number; lng: number }
    point2: { lat: number; lng: number }
    distance: number
  }>>([])
  const [processing, setProcessing] = useState(false)

  // 清除结果
  const clearResult = useCallback(() => {
    setResult(null)
  }, [])

  // 地图点击处理
  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      const newPoint: MeasurementPoint = {
        id: `point-${Date.now()}-${Math.random()}`,
        lat,
        lng,
        label: `点 ${points.length + 1}`,
      }

      const newPoints = [...points, newPoint]
      setPoints(newPoints)
      clearResult()

      // 自动计算
      if (newPoints.length >= 2) {
        calculateMeasurement(newPoints)
      }
    },
    [points, clearResult]
  )

  // 计算测量结果
  const calculateMeasurement = useCallback((measurePoints: MeasurementPoint[]) => {
    try {
      if (measurePoints.length < 2) {
        setResult(null)
        return
      }

      // 计算总距离
      let totalDistance = 0
      for (let i = 0; i < measurePoints.length - 1; i++) {
        const from = measurePoints[i]
        const to = measurePoints[i + 1]
        const distance = turf.distance(
          [from.lng, from.lat],
          [to.lng, to.lat],
          { units: 'kilometers' }
        )
        totalDistance += distance * 1000 // 转换为米
      }

      // 计算面积（如果是多边形）
      let totalArea: number | undefined
      if (mode === 'area' && measurePoints.length >= 3) {
        const coordinates = measurePoints.map((p) => [p.lng, p.lat])
        // 闭合多边形
        coordinates.push(coordinates[0])
        const polygon = turf.polygon([coordinates])
        totalArea = turf.area(polygon) // 平方米
      }

      setResult({
        totalDistance,
        totalArea,
      })
    } catch (err) {
      showError(`计算失败: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [mode, showError])

  // 切换模式时重新计算
  useEffect(() => {
    if (points.length >= 2) {
      calculateMeasurement(points)
    }
  }, [mode, points, calculateMeasurement])

  // 删除点
  const handleDeletePoint = useCallback((id: string) => {
    const newPoints = points.filter((p) => p.id !== id)
    setPoints(newPoints)
    clearResult()
    if (newPoints.length >= 2) {
      calculateMeasurement(newPoints)
    }
  }, [points, clearResult, calculateMeasurement])

  // 清除所有点
  const handleClearAll = useCallback(() => {
    setPoints([])
    setResult(null)
    success('All measurement points cleared')
  }, [success])

  // 格式化距离
  const formatDistance = useCallback((meters: number): string => {
    if (meters < 1000) {
      return `${meters.toFixed(2)} m`
    }
    return `${(meters / 1000).toFixed(2)} km`
  }, [])

  // 格式化面积
  const formatArea = useCallback((squareMeters: number): string => {
    if (squareMeters < 10000) {
      return `${squareMeters.toFixed(2)} m²`
    }
    return `${(squareMeters / 10000).toFixed(2)} ha`
  }, [])

  // 导出结果
  const handleExport = useCallback(() => {
    if (!result || points.length === 0) return

    const data = {
      mode,
      points: points.map((p) => ({
        lat: p.lat,
        lng: p.lng,
        label: p.label,
      })),
      result: {
        totalDistance: result.totalDistance,
        totalArea: result.totalArea,
      },
    }

    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `distance_measurement_${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)

    success('Export successful')
  }, [result, points, mode, success])

  // 获取路径坐标（用于绘制）
  const getPathCoordinates = useCallback(() => {
    return points.map((p) => [p.lat, p.lng] as [number, number])
  }, [points])

  // 手动输入计算
  const handleManualCalculate = useCallback(() => {
    const lat1 = parseFloat(manualInput.point1.lat)
    const lng1 = parseFloat(manualInput.point1.lng)
    const lat2 = parseFloat(manualInput.point2.lat)
    const lng2 = parseFloat(manualInput.point2.lng)

    if (isNaN(lat1) || isNaN(lng1) || isNaN(lat2) || isNaN(lng2)) {
      showError('Please enter valid coordinate values')
      return
    }

    if (lat1 < -90 || lat1 > 90 || lat2 < -90 || lat2 > 90) {
      showError('Latitude must be between -90 and 90')
      return
    }

    if (lng1 < -180 || lng1 > 180 || lng2 < -180 || lng2 > 180) {
      showError('Longitude must be between -180 and 180')
      return
    }

    const distance = turf.distance(
      [lng1, lat1],
      [lng2, lat2],
      { units: 'kilometers' }
    ) * 1000 // 转换为米

    setPoints([
      { id: 'point1', lat: lat1, lng: lng1, label: 'Start Point' },
      { id: 'point2', lat: lat2, lng: lng2, label: 'End Point' },
    ])

    setResult({
      totalDistance: distance,
    })

    success(t('ui.common.calculationComplete'))
  }, [manualInput, success, showError])

  // 自动识别坐标列
  const detectCoordinateColumns = useCallback((headers: string[]): {
    lat1Index: number | null
    lng1Index: number | null
    lat2Index: number | null
    lng2Index: number | null
  } => {
    const latKeywords = ['纬度', 'lat', 'latitude', 'y', '起点纬度', '终点纬度']
    const lngKeywords = ['经度', 'lng', 'longitude', 'x', '起点经度', '终点经度']

    let lat1Index: number | null = null
    let lng1Index: number | null = null
    let lat2Index: number | null = null
    let lng2Index: number | null = null

    headers.forEach((header, index) => {
      const lowerHeader = header.toLowerCase()
      if (lat1Index === null && (lowerHeader.includes('起点') || lowerHeader.includes('1')) && latKeywords.some((kw) => lowerHeader.includes(kw))) {
        lat1Index = index
      } else if (lat2Index === null && (lowerHeader.includes('终点') || lowerHeader.includes('2')) && latKeywords.some((kw) => lowerHeader.includes(kw))) {
        lat2Index = index
      } else if (lat1Index === null && latKeywords.some((kw) => lowerHeader.includes(kw))) {
        lat1Index = index
      }

      if (lng1Index === null && (lowerHeader.includes('起点') || lowerHeader.includes('1')) && lngKeywords.some((kw) => lowerHeader.includes(kw))) {
        lng1Index = index
      } else if (lng2Index === null && (lowerHeader.includes('终点') || lowerHeader.includes('2')) && lngKeywords.some((kw) => lowerHeader.includes(kw))) {
        lng2Index = index
      } else if (lng1Index === null && lngKeywords.some((kw) => lowerHeader.includes(kw))) {
        lng1Index = index
      }
    })

    return { lat1Index, lng1Index, lat2Index, lng2Index }
  }, [])

  // 处理文件上传
  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      setUploadedFile(file)
      setFileData(null)
      setFileResults([])
      setProcessing(true)

      try {
        const ext = file.name.split('.').pop()?.toLowerCase()
        let rows: any[][] = []
        let headers: string[] = []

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

          headers = (jsonData[0] || []).map((h, i) => String(h || `列${i + 1}`))
          rows = jsonData.slice(1)
        } else if (ext === 'csv' || ext === 'txt') {
          const text = await file.text()
          const lines = text.split('\n').filter((line) => line.trim().length > 0)

          if (lines.length === 0) {
            throw new Error('文件为空')
          }

          const isSpaceDelimited = !text.includes('\t') && !text.includes(',')
          const delimiter = text.includes('\t') ? '\t' : text.includes(',') ? ',' : ' '
          rows = lines.map((line) => {
            if (isSpaceDelimited) {
              return line.trim().split(/\s+/)
            }
            return line.split(delimiter).map((cell) => cell.trim())
          })

          if (rows.length > 0) {
            headers = rows[0].map((h, i) => String(h || `列${i + 1}`))
            rows = rows.slice(1)
          }
        } else {
          throw new Error('不支持的文件格式')
        }

        const { lat1Index, lng1Index, lat2Index, lng2Index } = detectCoordinateColumns(headers)

        setFileData({
          headers,
          rows,
          lat1ColumnIndex: lat1Index,
          lng1ColumnIndex: lng1Index,
          lat2ColumnIndex: lat2Index,
          lng2ColumnIndex: lng2Index,
          fileType: ext === 'xlsx' || ext === 'xls' ? 'excel' : ext === 'csv' ? 'csv' : 'txt',
        })

        success(`文件读取成功，共 ${rows.length} 行数据`)
      } catch (err) {
        showError(`文件读取失败: ${err instanceof Error ? err.message : String(err)}`)
        setUploadedFile(null)
      } finally {
        setProcessing(false)
      }
    },
    [detectCoordinateColumns, success, showError]
  )

  // 处理文件批量计算
  const handleFileCalculate = useCallback(async () => {
    if (!fileData || fileData.lat1ColumnIndex === null || fileData.lng1ColumnIndex === null ||
        fileData.lat2ColumnIndex === null || fileData.lng2ColumnIndex === null) {
      showError('Please select all coordinate columns')
      return
    }

    setProcessing(true)

    try {
      const results: Array<{
        point1: { lat: number; lng: number }
        point2: { lat: number; lng: number }
        distance: number
      }> = []

      let successCount = 0
      let errorCount = 0

      fileData.rows.forEach((row) => {
        const lat1Str = String(row[fileData.lat1ColumnIndex!] || '').trim()
        const lng1Str = String(row[fileData.lng1ColumnIndex!] || '').trim()
        const lat2Str = String(row[fileData.lat2ColumnIndex!] || '').trim()
        const lng2Str = String(row[fileData.lng2ColumnIndex!] || '').trim()

        if (!lat1Str || !lng1Str || !lat2Str || !lng2Str) {
          errorCount++
          return
        }

        const lat1 = parseFloat(lat1Str)
        const lng1 = parseFloat(lng1Str)
        const lat2 = parseFloat(lat2Str)
        const lng2 = parseFloat(lng2Str)

        if (isNaN(lat1) || isNaN(lng1) || isNaN(lat2) || isNaN(lng2)) {
          errorCount++
          return
        }

        if (lat1 < -90 || lat1 > 90 || lat2 < -90 || lat2 > 90 ||
            lng1 < -180 || lng1 > 180 || lng2 < -180 || lng2 > 180) {
          errorCount++
          return
        }

        const distance = turf.distance(
          [lng1, lat1],
          [lng2, lat2],
          { units: 'kilometers' }
        ) * 1000

        results.push({
          point1: { lat: lat1, lng: lng1 },
          point2: { lat: lat2, lng: lng2 },
          distance,
        })

        successCount++
      })

      if (results.length === 0) {
        showError(t('ui.common.noValidCoordinateData'))
        return
      }

      setFileResults(results)

      // 准备导出
      const newHeaders = [
        ...fileData.headers,
        '距离(米)',
        '距离(公里)',
      ]

      const convertedRows = results.map((result, index) => {
        const row = [...fileData.rows[index]]
        row.push(result.distance.toFixed(2))
        row.push((result.distance / 1000).toFixed(4))
        return row
      })

      // 导出文件
      if (fileData.fileType === 'excel') {
        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([newHeaders, ...convertedRows])
        XLSX.utils.book_append_sheet(wb, ws, 'Distance Calculation Results')
        XLSX.writeFile(wb, `distance_calculation_${Date.now()}.xlsx`)
      } else {
        const csv = [
          newHeaders.join(','),
          ...convertedRows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
        ].join('\n')

        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `distance_calculation_${Date.now()}.csv`
        link.click()
        URL.revokeObjectURL(url)
      }

      success(
        `计算完成！成功: ${successCount} 条，失败: ${errorCount} 条`,
        [
          { label: '成功', value: `${successCount} 条` },
          { label: '失败', value: `${errorCount} 条` },
        ]
      )
    } catch (err) {
      showError(`计算失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [fileData, success, showError])

  return (
    <div className="space-y-6">
      {/* 输入模式选择 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">输入方式</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'map' as InputMode, label: '地图点击', icon: MapPin },
            { value: 'manual' as InputMode, label: '手动输入', icon: Ruler },
            { value: 'file' as InputMode, label: '文件上传', icon: Upload },
          ].map((modeOption) => (
            <button
              key={modeOption.value}
              onClick={() => {
                setInputMode(modeOption.value)
                if (modeOption.value !== 'map') {
                  setMode('distance')
                }
                setPoints([])
                setResult(null)
              }}
              className={`px-4 py-3 rounded border transition-colors flex items-center justify-center gap-2 ${
                inputMode === modeOption.value
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <modeOption.icon className="w-5 h-5" />
              {modeOption.label}
            </button>
          ))}
        </div>
      </div>

      {/* 测量模式（仅地图模式显示） */}
      {inputMode === 'map' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">测量模式</h3>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setMode('distance')
                  clearResult()
                }}
                className={`px-4 py-2 rounded border transition-colors flex items-center gap-2 ${
                  mode === 'distance'
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                <Ruler className="w-4 h-4" />
                距离测量
              </button>
              <button
                onClick={() => {
                  setMode('area')
                  clearResult()
                }}
                className={`px-4 py-2 rounded border transition-colors flex items-center gap-2 ${
                  mode === 'area'
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                <Square className="w-4 h-4" />
                面积测量
              </button>
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {mode === 'distance'
                ? '点击地图添加测量点，自动计算总距离'
                : '点击地图添加至少3个点形成多边形，自动计算面积'}
            </p>
          </div>

          {/* 地图容器 */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-medium">地图</h3>
              <div className="flex gap-2">
                {points.length > 0 && (
                  <>
                    <button
                      onClick={handleClearAll}
                      className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      清除
                    </button>
                    {result && (
                      <button
                        onClick={handleExport}
                        className="px-3 py-1 text-sm border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-1"
                      >
                        <Download className="w-4 h-4" />
                        导出
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
              <MapContainer
                center={[39.9042, 116.4074]}
                zoom={13}
                style={{ height: '100%', width: '100%' }}
              >
                <AutoFallbackTileLayer />
                <MapClickHandler onMapClick={handleMapClick} />

                {/* 标记点 */}
                {points.map((point) => (
                  <Marker
                    key={point.id}
                    position={[point.lat, point.lng]}
                    icon={L.divIcon({
                      className: 'custom-marker',
                      html: `<div style="background-color: #3B82F6; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);">${points.indexOf(point) + 1}</div>`,
                      iconSize: [24, 24],
                      iconAnchor: [12, 12],
                    })}
                  />
                ))}

                {/* 路径线 */}
                {points.length >= 2 && (
                  <Polyline
                    positions={getPathCoordinates()}
                    color="#3B82F6"
                    weight={3}
                    opacity={0.7}
                  />
                )}

                {/* 多边形（面积模式） */}
                {mode === 'area' && points.length >= 3 && (
                  <Polygon
                    positions={getPathCoordinates()}
                    color="#3B82F6"
                    fillColor="#3B82F6"
                    fillOpacity={0.2}
                    weight={2}
                  />
                )}
              </MapContainer>
            </div>
          </div>

          {/* 测量点列表 */}
          {points.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-medium mb-4">测量点 ({points.length})</h3>
              <div className="space-y-2">
                {points.map((point, index) => (
                  <div
                    key={point.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-200"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-blue-500 text-white rounded-full flex items-center justify-center text-sm font-medium">
                        {index + 1}
                      </div>
                      <div>
                        <div className="text-sm font-medium">{point.label}</div>
                        <div className="text-xs text-gray-500 font-mono">
                          {point.lat.toFixed(6)}, {point.lng.toFixed(6)}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeletePoint(point.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 测量结果（地图模式） */}
          {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <h3 className="font-medium text-green-900 mb-4">测量结果</h3>

          <div className="bg-white border border-gray-200 rounded p-4 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-gray-600">总距离：</span>
              <span className="font-medium text-lg">{formatDistance(result.totalDistance)}</span>
            </div>

            {mode === 'area' && result.totalArea !== undefined && (
              <div className="flex justify-between items-center">
                <span className="text-gray-600">总面积：</span>
                <span className="font-medium text-lg">{formatArea(result.totalArea)}</span>
              </div>
            )}

            {points.length >= 2 && (
              <div className="pt-3 border-t border-gray-200">
                <div className="text-xs text-gray-500 mb-2">分段距离：</div>
                <div className="space-y-1">
                  {points.slice(0, -1).map((point, index) => {
                    const nextPoint = points[index + 1]
                    const segmentDistance = turf.distance(
                      [point.lng, point.lat],
                      [nextPoint.lng, nextPoint.lat],
                      { units: 'kilometers' }
                    ) * 1000
                    return (
                      <div key={point.id} className="flex justify-between text-xs">
                        <span className="text-gray-600">
                          点 {index + 1} → 点 {index + 2}：
                        </span>
                        <span className="font-mono">{formatDistance(segmentDistance)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
          )}
        </>
      )}

      {/* 手动输入模式 */}
      {inputMode === 'manual' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">输入两个坐标</h3>

            <div className="space-y-6">
              {/* 起点坐标 */}
              <div>
                <label className="block text-sm font-medium mb-2">起点坐标</label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs mb-1">纬度</label>
                    <input
                      type="number"
                      step="any"
                      value={manualInput.point1.lat}
                      onChange={(e) =>
                        setManualInput({ ...manualInput, point1: { ...manualInput.point1, lat: e.target.value } })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                      placeholder="39.9042"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">经度</label>
                    <input
                      type="number"
                      step="any"
                      value={manualInput.point1.lng}
                      onChange={(e) =>
                        setManualInput({ ...manualInput, point1: { ...manualInput.point1, lng: e.target.value } })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                      placeholder="116.4074"
                    />
                  </div>
                </div>
              </div>

              {/* 终点坐标 */}
              <div>
                <label className="block text-sm font-medium mb-2">终点坐标</label>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs mb-1">纬度</label>
                    <input
                      type="number"
                      step="any"
                      value={manualInput.point2.lat}
                      onChange={(e) =>
                        setManualInput({ ...manualInput, point2: { ...manualInput.point2, lat: e.target.value } })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                      placeholder="31.2304"
                    />
                  </div>
                  <div>
                    <label className="block text-xs mb-1">经度</label>
                    <input
                      type="number"
                      step="any"
                      value={manualInput.point2.lng}
                      onChange={(e) =>
                        setManualInput({ ...manualInput, point2: { ...manualInput.point2, lng: e.target.value } })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                      placeholder="121.4737"
                    />
                  </div>
                </div>
              </div>

              <button
                onClick={handleManualCalculate}
                className="w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 flex items-center justify-center gap-2 font-medium"
              >
                <Ruler className="w-5 h-5" />
                计算距离
              </button>
            </div>
          </div>

          {/* 手动输入结果 */}
          {result && points.length === 2 && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-6">
              <h3 className="font-medium text-green-900 mb-4">计算结果</h3>
              <div className="bg-white border border-gray-200 rounded p-4">
                <div className="flex justify-between items-center mb-4">
                  <span className="text-gray-600">距离：</span>
                  <span className="font-medium text-lg">{formatDistance(result.totalDistance)}</span>
                </div>
                <div className="text-xs text-gray-500 space-y-1">
                  <div>起点：{points[0].lat.toFixed(6)}, {points[0].lng.toFixed(6)}</div>
                  <div>终点：{points[1].lat.toFixed(6)}, {points[1].lng.toFixed(6)}</div>
                </div>
              </div>
            </div>
          )}

          {/* 地图显示（手动输入时） */}
          {points.length === 2 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-medium mb-4">地图预览</h3>
              <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
                <MapContainer
                  center={[(points[0].lat + points[1].lat) / 2, (points[0].lng + points[1].lng) / 2]}
                  zoom={10}
                  style={{ height: '100%', width: '100%' }}
                >
                  <AutoFallbackTileLayer />
                  <Marker position={[points[0].lat, points[0].lng]} />
                  <Marker position={[points[1].lat, points[1].lng]} />
                  <Polyline
                    positions={[[points[0].lat, points[0].lng], [points[1].lat, points[1].lng]]}
                    color="#3B82F6"
                    weight={3}
                  />
                </MapContainer>
              </div>
            </div>
          )}
        </>
      )}

      {/* 文件上传模式 */}
      {inputMode === 'file' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">上传文件</h3>

            <div className="space-y-4">
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-blue-500 transition-colors">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex flex-col items-center gap-2 text-gray-600 hover:text-blue-600"
                >
                  <Upload className="w-8 h-8" />
                  <span className="text-sm">点击上传或拖拽文件到此处</span>
                  <span className="text-xs text-gray-400">支持 Excel (.xlsx, .xls)、CSV (.csv)、文本 (.txt)</span>
                </button>
                {uploadedFile && (
                  <div className="mt-4 p-3 bg-gray-50 rounded flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-gray-500" />
                      <span className="text-sm">{uploadedFile.name}</span>
                      {fileData && (
                        <span className="text-xs text-gray-500">({fileData.rows.length} 行)</span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setUploadedFile(null)
                        setFileData(null)
                        setFileResults([])
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* 列选择 */}
              {fileData && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="text-sm font-medium mb-3">选择坐标列</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs mb-1">起点纬度列</label>
                      <select
                        value={fileData.lat1ColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, lat1ColumnIndex: index })
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {fileData.headers.map((header, index) => (
                          <option key={index} value={index}>
                            {header} (列{index + 1})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs mb-1">起点经度列</label>
                      <select
                        value={fileData.lng1ColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, lng1ColumnIndex: index })
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {fileData.headers.map((header, index) => (
                          <option key={index} value={index}>
                            {header} (列{index + 1})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs mb-1">终点纬度列</label>
                      <select
                        value={fileData.lat2ColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, lat2ColumnIndex: index })
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {fileData.headers.map((header, index) => (
                          <option key={index} value={index}>
                            {header} (列{index + 1})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs mb-1">终点经度列</label>
                      <select
                        value={fileData.lng2ColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, lng2ColumnIndex: index })
                        }}
                        className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                      >
                        <option value="">请选择</option>
                        {fileData.headers.map((header, index) => (
                          <option key={index} value={index}>
                            {header} (列{index + 1})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {fileData.lat1ColumnIndex !== null && fileData.lng1ColumnIndex !== null &&
                   fileData.lat2ColumnIndex !== null && fileData.lng2ColumnIndex !== null && (
                    <button
                      onClick={handleFileCalculate}
                      disabled={processing}
                      className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {processing ? '计算中...' : '开始计算'}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* 文件计算结果 */}
          {fileResults.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-medium mb-4">计算结果 ({fileResults.length} 条)</h3>
              <div className="text-sm text-gray-600 mb-4">
                文件已自动下载，包含距离计算结果
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3">起点</th>
                      <th className="text-left py-2 px-3">终点</th>
                      <th className="text-left py-2 px-3">距离</th>
                    </tr>
                  </thead>
                  <tbody>
                    {fileResults.slice(0, 10).map((item, index) => (
                      <tr key={index} className="border-b border-gray-100">
                        <td className="py-2 px-3 font-mono text-xs">
                          {item.point1.lat.toFixed(4)}, {item.point1.lng.toFixed(4)}
                        </td>
                        <td className="py-2 px-3 font-mono text-xs">
                          {item.point2.lat.toFixed(4)}, {item.point2.lng.toFixed(4)}
                        </td>
                        <td className="py-2 px-3 font-mono">{formatDistance(item.distance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {fileResults.length > 10 && (
                  <div className="text-xs text-gray-500 mt-2 text-center">
                    仅显示前10条，完整结果请查看下载的文件
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

