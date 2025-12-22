/**
 * 坐标转地点工具（逆地理编码）
 * 功能：输入坐标，转换为地址信息
 */

import { useState, useCallback, useRef } from 'react'
import { MapContainer, Marker, Popup, useMap } from 'react-leaflet'
import { Search, Upload, Download, Trash2, FileText } from 'lucide-react'
import * as XLSX from 'xlsx'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { ReverseGeocodingResult, BatchReverseGeocodingItem } from './types'
import type { CoordinateSystem } from '../coordinate-converter/types'
import { reverseGeocode } from './utils'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 地图自动居中组件
function MapCenter({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  map.setView([lat, lng], map.getZoom())
  return null
}

export default function ReverseGeocoding() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [inputMode, setInputMode] = useState<'single' | 'batch' | 'file'>('single')
  const [coordinateSystem, setCoordinateSystem] = useState<CoordinateSystem>('wgs84')
  const [coordinate, setCoordinate] = useState({ lat: '', lng: '' })
  const [result, setResult] = useState<ReverseGeocodingResult | null>(null)
  const [processing, setProcessing] = useState(false)

  // 批量模式
  const [batchInput, setBatchInput] = useState<string>('')
  const [batchResults, setBatchResults] = useState<BatchReverseGeocodingItem[]>([])

  // 文件上传
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<{
    headers: string[]
    rows: any[][]
    latColumnIndex: number | null
    lngColumnIndex: number | null
    fileType: 'excel' | 'csv' | 'txt'
  } | null>(null)
  const [fileProcessing, setFileProcessing] = useState(false)
  const [currentApiSource, setCurrentApiSource] = useState<string>('')

  // 验证坐标
  const validateCoordinate = useCallback((lat: number, lng: number): boolean => {
    return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
  }, [])

  // 单坐标查询
  const handleReverseGeocode = useCallback(async () => {
    const lat = parseFloat(coordinate.lat)
    const lng = parseFloat(coordinate.lng)

    if (isNaN(lat) || isNaN(lng)) {
      showError(t('ui.common.pleaseEnterValidCoordinates'))
      return
    }

    if (!validateCoordinate(lat, lng)) {
      showError(t('ui.common.coordinatesOutOfRange'))
      return
    }

    setProcessing(true)
    setResult(null)

    try {
      const response = await reverseGeocode(
        lat,
        lng,
        0,
        coordinateSystem,
        (sourceName) => {
          if (sourceName !== currentApiSource) {
            setCurrentApiSource(sourceName)
            if (sourceName !== 'Nominatim (OpenStreetMap)') {
              console.log(`已切换到备用API源: ${sourceName}`)
            }
          }
        }
      )

      if (!response.success || !response.result) {
        showError(response.error || '未找到匹配的地址')
        return
      }

      setResult(response.result)

      success(t('ui.common.querySuccess'), [
        { label: t('ui.common.inputCoordinates'), value: `${lat.toFixed(6)}, ${lng.toFixed(6)} (${coordinateSystem.toUpperCase()})` },
        { label: t('ui.common.wgs84Coordinates'), value: `${response.lat.toFixed(6)}, ${response.lng.toFixed(6)}` },
        { label: '地址', value: response.result.displayName },
      ])
    } catch (err) {
      showError(`查询失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [coordinate, coordinateSystem, validateCoordinate, success, showError])

  // 批量查询
  const handleBatchReverseGeocode = useCallback(async () => {
    const lines = batchInput
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    if (lines.length === 0) {
      showError(t('ui.common.pleaseEnterCoordinateData'))
      return
    }

    setProcessing(true)
    setBatchResults([])

    try {
      const results: BatchReverseGeocodingItem[] = []

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const parts = line.split(/[,\s]+/).filter((p) => p.length > 0)

        if (parts.length < 2) {
          continue
        }

        const lat = parseFloat(parts[0])
        const lng = parseFloat(parts[1])

        if (isNaN(lat) || isNaN(lng) || !validateCoordinate(lat, lng)) {
          continue
        }

        const delay = i > 0 ? 1100 : 0
        const response = await reverseGeocode(
          lat,
          lng,
          delay,
          coordinateSystem,
          (sourceName) => {
            if (sourceName !== currentApiSource) {
              setCurrentApiSource(sourceName)
            }
          }
        )

        results.push({
          id: `item-${i}`,
          lat,
          lng,
          response,
        })

        // 更新进度
        if ((i + 1) % 10 === 0 || i === lines.length - 1) {
          setBatchResults([...results])
        }
      }

      setBatchResults(results)
      const successCount = results.filter((r) => r.response.success && r.response.result).length
      success(`批量查询完成！成功: ${successCount}/${results.length}`)
    } catch (err) {
      showError(`批量查询失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [batchInput, coordinateSystem, validateCoordinate, success, showError])

  // 自动识别坐标列
  const detectCoordinateColumns = useCallback((headers: string[]): {
    latIndex: number | null
    lngIndex: number | null
  } => {
    const latKeywords = ['纬度', 'lat', 'latitude', 'y']
    const lngKeywords = ['经度', 'lng', 'longitude', 'x']

    let latIndex: number | null = null
    let lngIndex: number | null = null

    headers.forEach((header, index) => {
      const lowerHeader = header.toLowerCase()
      if (latIndex === null && latKeywords.some((kw) => lowerHeader.includes(kw))) {
        latIndex = index
      }
      if (lngIndex === null && lngKeywords.some((kw) => lowerHeader.includes(kw))) {
        lngIndex = index
      }
    })

    return { latIndex, lngIndex }
  }, [])

  // 处理文件上传
  const handleFileUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      setUploadedFile(file)
      setFileData(null)
      setFileProcessing(true)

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

        const { latIndex, lngIndex } = detectCoordinateColumns(headers)

        setFileData({
          headers,
          rows,
          latColumnIndex: latIndex,
          lngColumnIndex: lngIndex,
          fileType: ext === 'xlsx' || ext === 'xls' ? 'excel' : ext === 'csv' ? 'csv' : 'txt',
        })

        success(`文件读取成功，共 ${rows.length} 行数据`)
      } catch (err) {
        showError(`文件读取失败: ${err instanceof Error ? err.message : String(err)}`)
        setUploadedFile(null)
      } finally {
        setFileProcessing(false)
      }
    },
    [detectCoordinateColumns, success, showError]
  )

  // 处理文件批量查询
  const handleFileReverseGeocode = useCallback(async () => {
    if (!fileData || fileData.latColumnIndex === null || fileData.lngColumnIndex === null) {
      showError(t('ui.common.pleaseSelectCoordinateColumns'))
      return
    }

    setFileProcessing(true)

    try {
      const convertedRows: any[][] = []
      let successCount = 0
      let errorCount = 0

      for (let i = 0; i < fileData.rows.length; i++) {
        const row = fileData.rows[i]
        const latStr = String(row[fileData.latColumnIndex!] || '').trim()
        const lngStr = String(row[fileData.lngColumnIndex!] || '').trim()

        if (!latStr || !lngStr) {
          errorCount++
          continue
        }

        const lat = parseFloat(latStr)
        const lng = parseFloat(lngStr)

        if (isNaN(lat) || isNaN(lng) || !validateCoordinate(lat, lng)) {
          errorCount++
          continue
        }

        const delay = i > 0 ? 1100 : 0
        const response = await reverseGeocode(
          lat,
          lng,
          delay,
          coordinateSystem,
          (sourceName) => {
            if (sourceName !== currentApiSource) {
              setCurrentApiSource(sourceName)
            }
          }
        )

        const newRow = [...row]

        if (response.success && response.result) {
          newRow.push(lat.toFixed(6)) // 输入坐标纬度
          newRow.push(lng.toFixed(6)) // 输入坐标经度
          newRow.push(response.lat.toFixed(6)) // WGS84纬度
          newRow.push(response.lng.toFixed(6)) // WGS84经度
          newRow.push(response.result.displayName) // 完整地址
          newRow.push(response.result.address.country || '') // 国家
          newRow.push(response.result.address.state || '') // 省/州
          newRow.push(response.result.address.city || '') // 城市
          newRow.push(response.result.address.district || '') // 区/县
          newRow.push(response.result.address.street || '') // 街道
          successCount++
        } else {
          newRow.push(lat.toFixed(6), lng.toFixed(6), response.lat.toFixed(6), response.lng.toFixed(6), '未找到', '', '', '', '', '')
          errorCount++
        }

        convertedRows.push(newRow)
      }

      if (convertedRows.length === 0) {
        showError(t('ui.common.noValidCoordinateData'))
        return
      }

      // 准备导出
      const newHeaders = [
        ...fileData.headers,
        `输入坐标(${coordinateSystem.toUpperCase()})纬度`,
        `输入坐标(${coordinateSystem.toUpperCase()})经度`,
        'WGS84纬度',
        'WGS84经度',
        '完整地址',
        '国家',
        '省/州',
        '城市',
        '区/县',
        '街道',
      ]

      // 导出文件
      if (fileData.fileType === 'excel') {
        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([newHeaders, ...convertedRows])
        XLSX.utils.book_append_sheet(wb, ws, '逆地理编码结果')
        XLSX.writeFile(wb, `reverse_geocoding_result_${Date.now()}.xlsx`)
      } else {
        const csv = [
          newHeaders.join(','),
          ...convertedRows.map((row) => row.map((cell) => `"${String(cell)}"`).join(',')),
        ].join('\n')

        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `reverse_geocoding_result_${Date.now()}.csv`
        link.click()
        URL.revokeObjectURL(url)
      }

      success(
        `查询完成！成功: ${successCount} 条，失败: ${errorCount} 条`,
        [
          { label: '成功', value: `${successCount} 条` },
          { label: '失败', value: `${errorCount} 条` },
        ]
      )
    } catch (err) {
      showError(`查询失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setFileProcessing(false)
    }
  }, [fileData, coordinateSystem, validateCoordinate, success, showError])

  // 清除结果
  const clearResult = useCallback(() => {
    setResult(null)
    setCoordinate({ lat: '', lng: '' })
  }, [])

  return (
    <div className="space-y-6">
      {/* 输入模式选择 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">输入方式</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'single' as const, label: '单个查询', icon: Search },
            { value: 'batch' as const, label: '批量查询', icon: FileText },
            { value: 'file' as const, label: '文件上传', icon: Upload },
          ].map((mode) => (
            <button
              key={mode.value}
              onClick={() => {
                setInputMode(mode.value)
                clearResult()
                setBatchResults([])
              }}
              className={`px-4 py-3 rounded border transition-colors flex items-center justify-center gap-2 ${
                inputMode === mode.value
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <mode.icon className="w-5 h-5" />
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* 坐标系统选择 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">坐标系统</h3>
        <div className="space-y-2">
          <p className="text-xs text-gray-600 mb-3">
            请选择输入坐标的坐标系统。OpenStreetMap API使用WGS84，其他坐标系统会自动转换。
          </p>
          <div className="flex gap-3">
            {[
              { value: 'wgs84' as const, label: 'WGS84', desc: 'GPS标准坐标' },
              { value: 'gcj02' as const, label: 'GCJ02', desc: '高德/腾讯地图' },
              { value: 'bd09' as const, label: 'BD09', desc: '百度地图' },
            ].map((system) => (
              <button
                key={system.value}
                onClick={() => {
                  setCoordinateSystem(system.value)
                  setResult(null)
                  setBatchResults([])
                }}
                className={`px-4 py-2 rounded border transition-colors text-sm ${
                  coordinateSystem === system.value
                    ? 'bg-blue-500 text-white border-blue-500'
                    : 'bg-white border-gray-300 hover:border-blue-500'
                }`}
              >
                <div className="font-medium">{system.label}</div>
                <div className="text-xs opacity-75">{system.desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 单个查询模式 */}
      {inputMode === 'single' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">坐标查询</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">纬度</label>
                  <input
                    type="number"
                    step="any"
                    value={coordinate.lat}
                    onChange={(e) => {
                      setCoordinate({ ...coordinate, lat: e.target.value })
                      setResult(null)
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                    placeholder="39.9042"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">经度</label>
                  <input
                    type="number"
                    step="any"
                    value={coordinate.lng}
                    onChange={(e) => {
                      setCoordinate({ ...coordinate, lng: e.target.value })
                      setResult(null)
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                    placeholder="116.4074"
                  />
                </div>
              </div>
              <button
                onClick={handleReverseGeocode}
                disabled={processing}
                className="w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
              >
                <Search className="w-5 h-5" />
                {processing ? '查询中...' : '查询地址'}
              </button>
            </div>
          </div>

          {/* 查询结果 */}
          {result && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-6">
              <h3 className="font-medium text-green-900 mb-4">查询结果</h3>
              <div className="bg-white border border-gray-200 rounded p-4 space-y-3">
                <div>
                  <div className="text-xs text-gray-500 mb-1">输入坐标</div>
                  <div className="text-sm font-mono">
                    {coordinate.lat}, {coordinate.lng} ({coordinateSystem.toUpperCase()})
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">WGS84坐标</div>
                  <div className="text-sm font-mono">
                    {result.lat.toFixed(6)}, {result.lng.toFixed(6)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">完整地址</div>
                  <div className="text-sm">{result.displayName}</div>
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">地址详情</div>
                  <div className="text-xs space-y-1">
                    {result.address.country && (
                      <div>国家：{result.address.country}</div>
                    )}
                    {result.address.state && (
                      <div>省/州：{result.address.state}</div>
                    )}
                    {result.address.city && (
                      <div>城市：{result.address.city}</div>
                    )}
                    {result.address.district && (
                      <div>区/县：{result.address.district}</div>
                    )}
                    {result.address.street && (
                      <div>街道：{result.address.street}</div>
                    )}
                    {result.address.houseNumber && (
                      <div>门牌号：{result.address.houseNumber}</div>
                    )}
                    {result.address.postcode && (
                      <div>邮编：{result.address.postcode}</div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 地图显示 */}
          {result && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-medium mb-4">地图位置</h3>
              <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
                <MapContainer
                  center={[result.lat, result.lng]}
                  zoom={15}
                  style={{ height: '100%', width: '100%' }}
                >
                  <AutoFallbackTileLayer />
                  <MapCenter lat={result.lat} lng={result.lng} />
                  <Marker position={[result.lat, result.lng]}>
                    <Popup>
                      <div className="p-2">
                        <div className="font-medium mb-1">{result.displayName}</div>
                        <div className="text-xs text-gray-600 font-mono">
                          {result.lat.toFixed(6)}, {result.lng.toFixed(6)}
                        </div>
                      </div>
                    </Popup>
                  </Marker>
                </MapContainer>
              </div>
            </div>
          )}
        </>
      )}

      {/* 批量查询模式 */}
      {inputMode === 'batch' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">批量查询</h3>
            <div className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded p-3">
                <div className="text-xs text-blue-900 mb-1">当前坐标系统：{coordinateSystem.toUpperCase()}</div>
                <div className="text-xs text-blue-700">
                  所有坐标将按此系统处理，并自动转换为WGS84进行查询
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  坐标列表（每行一个，格式：纬度,经度 或 纬度 经度）
                </label>
                <textarea
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  className="w-full h-48 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
                  placeholder="39.9042,116.4074&#10;31.2304,121.4737&#10;22.5431,114.0579"
                />
                <p className="text-xs text-gray-500 mt-2">
                  注意：由于API限制，批量查询速度较慢（约1秒/条）
                </p>
              </div>
              <button
                onClick={handleBatchReverseGeocode}
                disabled={processing}
                className="w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
              >
                {processing ? '查询中...' : '开始批量查询'}
              </button>
            </div>
          </div>

          {/* 批量结果 */}
          {batchResults.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium">查询结果 ({batchResults.length} 条)</h3>
                <button
                  onClick={() => {
                    const csv = [
                      `输入坐标(${coordinateSystem.toUpperCase()})纬度,输入坐标(${coordinateSystem.toUpperCase()})经度,WGS84纬度,WGS84经度,完整地址,国家,省/州,城市,区/县,街道`,
                      ...batchResults.map((item) => {
                        if (item.response.success && item.response.result) {
                          const r = item.response.result
                          return `${item.lat.toFixed(6)},${item.lng.toFixed(6)},${item.response.lat.toFixed(6)},${item.response.lng.toFixed(6)},"${r.displayName}","${r.address.country || ''}","${r.address.state || ''}","${r.address.city || ''}","${r.address.district || ''}","${r.address.street || ''}"`
                        }
                        return `${item.lat.toFixed(6)},${item.lng.toFixed(6)},${item.response.lat.toFixed(6)},${item.response.lng.toFixed(6)},未找到,,,,,,`
                      }),
                    ].join('\n')

                    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
                    const url = URL.createObjectURL(blob)
                    const link = document.createElement('a')
                    link.href = url
                    link.download = `reverse_geocoding_batch_${Date.now()}.csv`
                    link.click()
                    URL.revokeObjectURL(url)
                    success(t('ui.common.exportSuccess'))
                  }}
                  className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  导出CSV
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3">纬度</th>
                      <th className="text-left py-2 px-3">经度</th>
                      <th className="text-left py-2 px-3">完整地址</th>
                      <th className="text-left py-2 px-3">城市</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResults.map((item) => {
                      const hasResult = item.response.success && item.response.result

                      return (
                        <tr key={item.id} className="border-b border-gray-100">
                          <td className="py-2 px-3 font-mono text-xs">
                            {item.lat.toFixed(6)} ({coordinateSystem.toUpperCase()})
                          </td>
                          <td className="py-2 px-3 font-mono text-xs">
                            {item.lng.toFixed(6)} ({coordinateSystem.toUpperCase()})
                          </td>
                          <td className="py-2 px-3 text-xs">
                            {hasResult ? item.response.result!.displayName : '未找到'}
                          </td>
                          <td className="py-2 px-3 text-xs">
                            {hasResult ? item.response.result!.address.city || '-' : '-'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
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
                  <div className="text-xs text-blue-900 mb-3">
                    当前坐标系统：{coordinateSystem.toUpperCase()} - 所有坐标将按此系统处理
                  </div>
                  <div className="text-sm font-medium mb-3">选择坐标列</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs mb-1">纬度列</label>
                      <select
                        value={fileData.latColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, latColumnIndex: index })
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
                      <label className="block text-xs mb-1">经度列</label>
                      <select
                        value={fileData.lngColumnIndex ?? ''}
                        onChange={(e) => {
                          const index = e.target.value ? parseInt(e.target.value) : null
                          setFileData({ ...fileData, lngColumnIndex: index })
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
                  {fileData.latColumnIndex !== null && fileData.lngColumnIndex !== null && (
                    <>
                      <div className="mt-4 p-3 bg-white rounded border border-gray-200">
                        <div className="text-xs text-gray-600 mb-2">处理说明：</div>
                        <div className="text-xs space-y-1">
                          <div>• 由于API限制，处理速度约1秒/条</div>
                          <div>• 处理完成后会自动下载结果文件</div>
                          <div>• 结果文件包含：原数据 + 完整地址 + 地址详情</div>
                        </div>
                      </div>
                      <button
                        onClick={handleFileReverseGeocode}
                        disabled={fileProcessing}
                        className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {fileProcessing ? '处理中...' : '开始查询'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

