/**
 * 地点转坐标工具（地理编码）
 * 功能：输入地址/地点名称，转换为坐标
 */

import { useState, useCallback, useRef } from 'react'
import { MapContainer, Marker, Popup, useMap } from 'react-leaflet'
import { Search, Upload, Download, Trash2, FileText } from 'lucide-react'
import * as XLSX from 'xlsx'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useNotification } from '../../components/common/Notification'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { GeocodingResult, BatchGeocodingItem } from './types'
import { geocodeAddress } from './utils'
import { useTranslation } from '../../i18n'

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

export default function Geocoding() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [inputMode, setInputMode] = useState<'single' | 'batch' | 'file'>('single')
  const [address, setAddress] = useState<string>('')
  const [result, setResult] = useState<GeocodingResult | null>(null)
  const [processing, setProcessing] = useState(false)

  // 批量模式
  const [batchInput, setBatchInput] = useState<string>('')
  const [batchResults, setBatchResults] = useState<BatchGeocodingItem[]>([])
  const [currentApiSource, setCurrentApiSource] = useState<string>('')

  // 文件上传
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploadedFile, setUploadedFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<{
    headers: string[]
    rows: any[][]
    addressColumnIndex: number | null
    fileType: 'excel' | 'csv' | 'txt'
  } | null>(null)
  const [fileProcessing, setFileProcessing] = useState(false)

  // 单地址查询
  const handleGeocode = useCallback(async () => {
    if (!address.trim()) {
      showError('Please enter an address')
      return
    }

    setProcessing(true)
    setResult(null)

    try {
      const response = await geocodeAddress(
        address.trim(),
        0,
        (sourceName) => {
          if (sourceName !== currentApiSource) {
            setCurrentApiSource(sourceName)
            if (sourceName !== 'Nominatim (OpenStreetMap)') {
              // 只在切换到备用源时提示
              console.log(`已切换到备用API源: ${sourceName}`)
            }
          }
        }
      )

      if (!response.success || response.results.length === 0) {
        showError(response.error || 'No matching address found')
        return
      }

      // 选择重要性最高的结果（通常是第一个）
      const bestResult = response.results[0]
      setResult(bestResult)

      success('Query successful', [
        { label: 'Address', value: response.query },
        { label: 'Coordinates', value: `${bestResult.lat.toFixed(6)}, ${bestResult.lng.toFixed(6)}` },
      ])
    } catch (err) {
      showError(`查询失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [address, success, showError])

  // 批量查询
  const handleBatchGeocode = useCallback(async () => {
    const lines = batchInput
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0)

    if (lines.length === 0) {
      showError('Please enter address data')
      return
    }

    setProcessing(true)
    setBatchResults([])

    try {
      const results: BatchGeocodingItem[] = []

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i]
        const delay = i > 0 ? 1100 : 0 // 遵守1请求/秒的限制

        const response = await geocodeAddress(
          line,
          delay,
          (sourceName) => {
            if (sourceName !== currentApiSource) {
              setCurrentApiSource(sourceName)
            }
          }
        )

        results.push({
          id: `item-${i}`,
          input: line,
          result: response,
        })

        // 更新进度
        if ((i + 1) % 10 === 0 || i === lines.length - 1) {
          setBatchResults([...results])
        }
      }

      setBatchResults(results)
      const successCount = results.filter((r) => r.result.success && r.result.results.length > 0).length
      success(`Batch query completed! Success: ${successCount}/${lines.length}`)
    } catch (err) {
      showError(`批量查询失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [batchInput, success, showError])

  // 自动识别地址列
  const detectAddressColumn = useCallback((headers: string[]): number | null => {
    const keywords = ['address', 'location', 'name', '地点', '位置', '地址', '名称']
    
    for (let i = 0; i < headers.length; i++) {
      const lowerHeader = headers[i].toLowerCase()
      if (keywords.some((kw) => lowerHeader.includes(kw))) {
        return i
      }
    }
    
    return null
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

          headers = (jsonData[0] || []).map((h, i) => String(h || `Column ${i + 1}`))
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
            headers = rows[0].map((h, i) => String(h || `Column ${i + 1}`))
            rows = rows.slice(1)
          }
        } else {
          throw new Error('不支持的文件格式')
        }

        const addressIndex = detectAddressColumn(headers)

        setFileData({
          headers,
          rows,
          addressColumnIndex: addressIndex,
          fileType: ext === 'xlsx' || ext === 'xls' ? 'excel' : ext === 'csv' ? 'csv' : 'txt',
        })

        success(`File loaded successfully, ${rows.length} rows of data`)
      } catch (err) {
        showError(`文件读取失败: ${err instanceof Error ? err.message : String(err)}`)
        setUploadedFile(null)
      } finally {
        setFileProcessing(false)
      }
    },
    [detectAddressColumn, success, showError]
  )

  // 处理文件批量查询
  const handleFileGeocode = useCallback(async () => {
    if (!fileData || fileData.addressColumnIndex === null) {
      showError('Please select address column')
      return
    }

    setFileProcessing(true)

    try {
      const convertedRows: any[][] = []
      let successCount = 0
      let errorCount = 0

      for (let i = 0; i < fileData.rows.length; i++) {
        const row = fileData.rows[i]
        const addressStr = String(row[fileData.addressColumnIndex!] || '').trim()

        if (!addressStr) {
          errorCount++
          continue
        }

        const delay = i > 0 ? 1100 : 0
        const response = await geocodeAddress(
          addressStr,
          delay,
          (sourceName) => {
            if (sourceName !== currentApiSource) {
              setCurrentApiSource(sourceName)
            }
          }
        )

        const newRow = [...row]

        if (response.success && response.results.length > 0) {
          const bestResult = response.results[0]
          newRow.push(bestResult.lat.toFixed(6)) // Latitude
          newRow.push(bestResult.lng.toFixed(6)) // Longitude
          newRow.push(bestResult.displayName) // Full Address
          successCount++
        } else {
          newRow.push('') // 纬度
          newRow.push('') // 经度
          newRow.push('未找到') // 完整地址
          errorCount++
        }

        convertedRows.push(newRow)

        // 每10条更新一次进度
        if ((i + 1) % 10 === 0) {
          // 可以添加进度显示
        }
      }

      if (convertedRows.length === 0) {
        showError(t('ui.common.noValidAddressData'))
        return
      }

      // 准备导出
      const newHeaders = [
        ...fileData.headers,
        '纬度',
        '经度',
        '完整地址',
      ]

      // 导出文件
      if (fileData.fileType === 'excel') {
        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([newHeaders, ...convertedRows])
        XLSX.utils.book_append_sheet(wb, ws, '地理编码结果')
        XLSX.writeFile(wb, `geocoding_result_${Date.now()}.xlsx`)
      } else {
        const csv = [
          newHeaders.join(','),
          ...convertedRows.map((row) => row.map((cell) => `"${String(cell)}"`).join(',')),
        ].join('\n')

        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `geocoding_result_${Date.now()}.csv`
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
  }, [fileData, success, showError])

  // 清除结果
  const clearResult = useCallback(() => {
    setResult(null)
    setAddress('')
  }, [])

  return (
    <div className="space-y-6">
      {/* 输入模式选择 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">Input Mode</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'single' as const, label: 'Single Query', icon: Search },
            { value: 'batch' as const, label: 'Batch Query', icon: FileText },
            { value: 'file' as const, label: 'File Upload', icon: Upload },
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

      {/* 单个查询模式 */}
      {inputMode === 'single' && (
        <>
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">地址查询</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Enter Address</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value)
                      setResult(null)
                    }}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !processing) {
                        handleGeocode()
                      }
                    }}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded"
                    placeholder="e.g., Tiananmen Square, Beijing"
                  />
                  <button
                    onClick={handleGeocode}
                    disabled={processing}
                    className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    <Search className="w-4 h-4" />
                    {processing ? 'Querying...' : 'Query'}
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  支持中文地址、地点名称、地标等
                </p>
              </div>
            </div>
          </div>

          {/* 查询结果 */}
          {result && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-6">
              <h3 className="font-medium text-green-900 mb-4">查询结果</h3>
              <div className="bg-white border border-gray-200 rounded p-4 space-y-3">
                <div>
                  <div className="text-xs text-gray-500 mb-1">坐标</div>
                  <div className="font-mono text-sm">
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
              <div>
                <label className="block text-sm font-medium mb-2">
                  地址列表（每行一个地址）
                </label>
                <textarea
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  className="w-full h-48 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
                  placeholder={t('ui.common.addressExample')}
                />
                <p className="text-xs text-gray-500 mt-2">
                  注意：由于API限制，批量查询速度较慢（约1秒/条）
                </p>
              </div>
              <button
                onClick={handleBatchGeocode}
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
                      '地址,纬度,经度,完整地址',
                      ...batchResults.map((item) => {
                        if (item.result.success && item.result.results.length > 0) {
                          const r = item.result.results[0]
                          return `${item.input},${r.lat.toFixed(6)},${r.lng.toFixed(6)},"${r.displayName}"`
                        }
                        return `${item.input},,,"未找到"`
                      }),
                    ].join('\n')

                    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
                    const url = URL.createObjectURL(blob)
                    const link = document.createElement('a')
                    link.href = url
                    link.download = `geocoding_batch_${Date.now()}.csv`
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
                      <th className="text-left py-2 px-3">地址</th>
                      <th className="text-left py-2 px-3">纬度</th>
                      <th className="text-left py-2 px-3">经度</th>
                      <th className="text-left py-2 px-3">完整地址</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResults.map((item) => {
                      const hasResult = item.result.success && item.result.results.length > 0
                      const result = hasResult ? item.result.results[0] : null

                      return (
                        <tr key={item.id} className="border-b border-gray-100">
                          <td className="py-2 px-3">{item.input}</td>
                          <td className="py-2 px-3 font-mono">
                            {result ? result.lat.toFixed(6) : '-'}
                          </td>
                          <td className="py-2 px-3 font-mono">
                            {result ? result.lng.toFixed(6) : '-'}
                          </td>
                          <td className="py-2 px-3 text-xs">
                            {result ? result.displayName : '未找到'}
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
                  <div className="text-sm font-medium mb-3">选择地址列</div>
                  <div>
                    <select
                      value={fileData.addressColumnIndex ?? ''}
                      onChange={(e) => {
                        const index = e.target.value ? parseInt(e.target.value) : null
                        setFileData({ ...fileData, addressColumnIndex: index })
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
                  {fileData.addressColumnIndex !== null && (
                    <>
                      <div className="mt-4 p-3 bg-white rounded border border-gray-200">
                        <div className="text-xs text-gray-600 mb-2">处理说明：</div>
                        <div className="text-xs space-y-1">
                          <div>• 由于API限制，处理速度约1秒/条</div>
                          <div>• 处理完成后会自动下载结果文件</div>
                          <div>• 结果文件包含：原数据 + 纬度 + 经度 + 完整地址</div>
                        </div>
                      </div>
                      <button
                        onClick={handleFileGeocode}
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

