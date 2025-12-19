/**
 * 坐标转换工具
 * 功能：WGS84、GCJ02、BD09坐标互转，支持度分秒格式
 */

import { useState, useCallback, useRef } from 'react'
import { Copy, Download, Trash2, Upload, FileText } from 'lucide-react'
import * as XLSX from 'xlsx'
import { useNotification } from '../../components/common/Notification'
import type { CoordinateSystem, CoordinateFormat } from './types'
import {
  convertCoordinate,
  decimalToDMS,
  dmsToDecimal,
  validateCoordinate,
  formatCoordinate,
} from './utils'

export default function CoordinateConverter() {
  const { success, error: showError } = useNotification()

  // 单坐标转换
  const [inputSystem, setInputSystem] = useState<CoordinateSystem>('wgs84')
  const [inputFormat, setInputFormat] = useState<CoordinateFormat>('decimal')
  const [inputLat, setInputLat] = useState<string>('')
  const [inputLng, setInputLng] = useState<string>('')
  const [dmsInput, setDmsInput] = useState({
    latDegrees: '',
    latMinutes: '',
    latSeconds: '',
    latDirection: 'N' as 'N' | 'S',
    lngDegrees: '',
    lngMinutes: '',
    lngSeconds: '',
    lngDirection: 'E' as 'E' | 'W',
  })

  // 批量转换
  const [batchMode, setBatchMode] = useState(false)
  const [batchInput, setBatchInput] = useState<string>('')
  const [batchResults, setBatchResults] = useState<Array<{
    id: string
    input: string
    wgs84?: string
    gcj02?: string
    bd09?: string
  }>>([])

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
  const [processing, setProcessing] = useState(false)
  
  // 输出坐标系选择（多选）
  const [outputSystems, setOutputSystems] = useState<CoordinateSystem[]>(['wgs84', 'gcj02', 'bd09'])

  // 转换结果
  const [result, setResult] = useState<{
    wgs84: { lat: number; lng: number }
    gcj02: { lat: number; lng: number }
    bd09: { lat: number; lng: number }
    dms: ReturnType<typeof decimalToDMS>
  } | null>(null)

  // 清除结果
  const clearResult = useCallback(() => {
    setResult(null)
  }, [])

  // 单坐标转换
  const handleConvert = useCallback(() => {
    try {
      let lat: number
      let lng: number

      if (inputFormat === 'decimal') {
        lat = parseFloat(inputLat)
        lng = parseFloat(inputLng)

        if (isNaN(lat) || isNaN(lng)) {
          showError('请输入有效的坐标值')
          return
        }
      } else {
        // 度分秒格式
        const latDeg = parseFloat(dmsInput.latDegrees) || 0
        const latMin = parseFloat(dmsInput.latMinutes) || 0
        const latSec = parseFloat(dmsInput.latSeconds) || 0
        const lngDeg = parseFloat(dmsInput.lngDegrees) || 0
        const lngMin = parseFloat(dmsInput.lngMinutes) || 0
        const lngSec = parseFloat(dmsInput.lngSeconds) || 0

        if (isNaN(latDeg) || isNaN(lngDeg)) {
          showError('请输入有效的度分秒值')
          return
        }

        ;[lat, lng] = dmsToDecimal(
          latDeg,
          latMin,
          latSec,
          dmsInput.latDirection,
          lngDeg,
          lngMin,
          lngSec,
          dmsInput.lngDirection
        )
      }

      if (!validateCoordinate(lat, lng)) {
        showError('坐标超出有效范围（纬度：-90~90，经度：-180~180）')
        return
      }

      const converted = convertCoordinate(lat, lng, inputSystem)
      const dms = decimalToDMS(converted.wgs84.lat, converted.wgs84.lng)

      setResult({
        wgs84: converted.wgs84,
        gcj02: converted.gcj02,
        bd09: converted.bd09,
        dms,
      })

      success('转换成功')
    } catch (err) {
      showError(`转换失败: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [inputSystem, inputFormat, inputLat, inputLng, dmsInput, success, showError])

  // 批量转换
  const handleBatchConvert = useCallback(() => {
    if (outputSystems.length === 0) {
      showError('请至少选择一个输出坐标系')
      return
    }

    try {
      const lines = batchInput
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0)

      if (lines.length === 0) {
        showError('请输入坐标数据')
        return
      }

      const results: Array<{
        id: string
        input: string
        wgs84?: string
        gcj02?: string
        bd09?: string
      }> = []

      lines.forEach((line, index) => {
        const parts = line.split(/[,\s]+/).filter((p) => p.length > 0)
        if (parts.length < 2) {
          return
        }

        const lat = parseFloat(parts[0])
        const lng = parseFloat(parts[1])

        if (isNaN(lat) || isNaN(lng) || !validateCoordinate(lat, lng)) {
          return
        }

        const converted = convertCoordinate(lat, lng, inputSystem)

        const result: {
          id: string
          input: string
          wgs84?: string
          gcj02?: string
          bd09?: string
        } = {
          id: `item-${index}`,
          input: line,
        }

        if (outputSystems.includes('wgs84')) {
          result.wgs84 = formatCoordinate(converted.wgs84.lat, converted.wgs84.lng)
        }
        if (outputSystems.includes('gcj02')) {
          result.gcj02 = formatCoordinate(converted.gcj02.lat, converted.gcj02.lng)
        }
        if (outputSystems.includes('bd09')) {
          result.bd09 = formatCoordinate(converted.bd09.lat, converted.bd09.lng)
        }

        results.push(result)
      })

      if (results.length === 0) {
        showError('没有有效的坐标数据')
        return
      }

      setBatchResults(results)
      success(`成功转换 ${results.length} 个坐标`)
    } catch (err) {
      showError(`批量转换失败: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [batchInput, inputSystem, outputSystems, success, showError])

  // 复制到剪贴板
  const handleCopy = useCallback((text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      success('已复制到剪贴板')
    })
  }, [success])

  // 导出批量结果
  const handleExportBatch = useCallback(() => {
    if (batchResults.length === 0) return

    const headers = ['输入坐标']
    if (outputSystems.includes('wgs84')) headers.push('WGS84')
    if (outputSystems.includes('gcj02')) headers.push('GCJ02')
    if (outputSystems.includes('bd09')) headers.push('BD09')

    const csv = [
      headers.join(','),
      ...batchResults.map((r) => {
        const row = [r.input]
        if (outputSystems.includes('wgs84')) row.push(r.wgs84 || '')
        if (outputSystems.includes('gcj02')) row.push(r.gcj02 || '')
        if (outputSystems.includes('bd09')) row.push(r.bd09 || '')
        return row.join(',')
      }),
    ].join('\n')

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `coordinate_conversion_${Date.now()}.csv`
    link.click()
    URL.revokeObjectURL(url)

    success('导出成功')
  }, [batchResults, outputSystems, success])

  // 清除批量结果
  const handleClearBatch = useCallback(() => {
    setBatchInput('')
    setBatchResults([])
  }, [])

  // 自动识别坐标列
  const detectCoordinateColumns = useCallback((headers: string[]): {
    latIndex: number | null
    lngIndex: number | null
  } => {
    const latKeywords = ['纬度', 'lat', 'latitude', 'y', '北纬', 'n']
    const lngKeywords = ['经度', 'lng', 'lng', 'longitude', 'x', '东经', 'e']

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
      setProcessing(true)

      try {
        const ext = file.name.split('.').pop()?.toLowerCase()
        let rows: any[][] = []
        let headers: string[] = []

        if (ext === 'xlsx' || ext === 'xls') {
          // Excel文件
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
          // CSV/文本文件
          const text = await file.text()
          const lines = text.split('\n').filter((line) => line.trim().length > 0)

          if (lines.length === 0) {
            throw new Error('文件为空')
          }

          // 尝试解析CSV（支持逗号、制表符、空格分隔）
          const isSpaceDelimited = !text.includes('\t') && !text.includes(',')
          const delimiter = text.includes('\t') ? '\t' : text.includes(',') ? ',' : ' '
          rows = lines.map((line) => {
            if (isSpaceDelimited) {
              return line.trim().split(/\s+/)
            }
            return line.split(delimiter).map((cell) => cell.trim())
          })

          // 第一行作为表头
          if (rows.length > 0) {
            headers = rows[0].map((h, i) => String(h || `列${i + 1}`))
            rows = rows.slice(1)
          }
        } else {
          throw new Error('不支持的文件格式')
        }

        // 自动识别坐标列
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
        setProcessing(false)
      }
    },
    [detectCoordinateColumns, success, showError]
  )

  // 处理文件转换
  const handleFileConvert = useCallback(async () => {
    if (!fileData || fileData.latColumnIndex === null || fileData.lngColumnIndex === null) {
      showError('请选择坐标列')
      return
    }

    if (outputSystems.length === 0) {
      showError('请至少选择一个输出坐标系')
      return
    }

    setProcessing(true)

    try {
      const convertedRows: any[][] = []
      let successCount = 0
      let errorCount = 0

      // 处理每一行
      fileData.rows.forEach((row) => {
        const latStr = String(row[fileData.latColumnIndex!] || '').trim()
        const lngStr = String(row[fileData.lngColumnIndex!] || '').trim()

        if (!latStr || !lngStr) {
          errorCount++
          return
        }

        const lat = parseFloat(latStr)
        const lng = parseFloat(lngStr)

        if (isNaN(lat) || isNaN(lng) || !validateCoordinate(lat, lng)) {
          errorCount++
          return
        }

        // 转换坐标
        const converted = convertCoordinate(lat, lng, inputSystem)

        // 创建新行：保留原数据，只添加用户选择的输出坐标系
        const newRow = [...row]
        const newHeaders: string[] = []

        if (outputSystems.includes('wgs84')) {
          newRow.push(formatCoordinate(converted.wgs84.lat, converted.wgs84.lng))
          newHeaders.push('WGS84_纬度,经度')
        }
        if (outputSystems.includes('gcj02')) {
          newRow.push(formatCoordinate(converted.gcj02.lat, converted.gcj02.lng))
          newHeaders.push('GCJ02_纬度,经度')
        }
        if (outputSystems.includes('bd09')) {
          newRow.push(formatCoordinate(converted.bd09.lat, converted.bd09.lng))
          newHeaders.push('BD09_纬度,经度')
        }

        convertedRows.push(newRow)
        successCount++
      })

      if (convertedRows.length === 0) {
        showError('没有有效的坐标数据')
        return
      }

      // 准备导出（使用第一次循环时生成的headers）
      const systemHeaders: string[] = []
      if (outputSystems.includes('wgs84')) systemHeaders.push('WGS84_纬度,经度')
      if (outputSystems.includes('gcj02')) systemHeaders.push('GCJ02_纬度,经度')
      if (outputSystems.includes('bd09')) systemHeaders.push('BD09_纬度,经度')
      
      const newHeaders = [...fileData.headers, ...systemHeaders]

      // 导出文件
      if (fileData.fileType === 'excel') {
        // 导出Excel
        const wb = XLSX.utils.book_new()
        const ws = XLSX.utils.aoa_to_sheet([newHeaders, ...convertedRows])
        XLSX.utils.book_append_sheet(wb, ws, '转换结果')
        XLSX.writeFile(wb, `coordinate_conversion_${Date.now()}.xlsx`)
      } else {
        // 导出CSV
        const csv = [
          newHeaders.join(','),
          ...convertedRows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
        ].join('\n')

        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `coordinate_conversion_${Date.now()}.csv`
        link.click()
        URL.revokeObjectURL(url)
      }

      success(
        `转换完成！成功: ${successCount} 条，失败: ${errorCount} 条`,
        [
          { label: '成功', value: `${successCount} 条` },
          { label: '失败', value: `${errorCount} 条` },
        ]
      )
    } catch (err) {
      showError(`转换失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
    }
  }, [fileData, inputSystem, success, showError])

  return (
    <div className="space-y-6">
      {/* 模式切换 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex gap-3">
          <button
            onClick={() => setBatchMode(false)}
            className={`px-4 py-2 rounded border transition-colors ${
              !batchMode
                ? 'bg-blue-500 text-white border-blue-500'
                : 'bg-white border-gray-300 hover:border-blue-500'
            }`}
          >
            单坐标转换
          </button>
          <button
            onClick={() => setBatchMode(true)}
            className={`px-4 py-2 rounded border transition-colors ${
              batchMode
                ? 'bg-blue-500 text-white border-blue-500'
                : 'bg-white border-gray-300 hover:border-blue-500'
            }`}
          >
            批量转换
          </button>
        </div>
      </div>

      {!batchMode ? (
        <>
          {/* 输入设置 */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">输入设置</h3>

            <div className="space-y-4">
              {/* 坐标系选择 */}
              <div>
                <label className="block text-sm font-medium mb-2">输入坐标系</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['wgs84', 'gcj02', 'bd09'] as CoordinateSystem[]).map((system) => (
                    <button
                      key={system}
                      onClick={() => {
                        setInputSystem(system)
                        clearResult()
                      }}
                      className={`px-4 py-2 rounded border transition-colors ${
                        inputSystem === system
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white border-gray-300 hover:border-blue-500'
                      }`}
                    >
                      {system.toUpperCase()}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {inputSystem === 'wgs84' && 'GPS原始坐标（国际标准）'}
                  {inputSystem === 'gcj02' && '火星坐标（高德、腾讯地图）'}
                  {inputSystem === 'bd09' && '百度坐标（百度地图）'}
                </p>
              </div>

              {/* 格式选择 */}
              <div>
                <label className="block text-sm font-medium mb-2">输入格式</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['decimal', 'dms'] as CoordinateFormat[]).map((format) => (
                    <button
                      key={format}
                      onClick={() => {
                        setInputFormat(format)
                        clearResult()
                      }}
                      className={`px-4 py-2 rounded border transition-colors ${
                        inputFormat === format
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white border-gray-300 hover:border-blue-500'
                      }`}
                    >
                      {format === 'decimal' ? '十进制度数' : '度分秒'}
                    </button>
                  ))}
                </div>
              </div>

              {/* 坐标输入 */}
              {inputFormat === 'decimal' ? (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">纬度</label>
                    <input
                      type="number"
                      step="any"
                      value={inputLat}
                      onChange={(e) => {
                        setInputLat(e.target.value)
                        clearResult()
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
                      value={inputLng}
                      onChange={(e) => {
                        setInputLng(e.target.value)
                        clearResult()
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded"
                      placeholder="116.4074"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium mb-2">纬度（度分秒）</label>
                    <div className="grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        value={dmsInput.latDegrees}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, latDegrees: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="度"
                      />
                      <input
                        type="number"
                        value={dmsInput.latMinutes}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, latMinutes: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="分"
                      />
                      <input
                        type="number"
                        step="any"
                        value={dmsInput.latSeconds}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, latSeconds: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="秒"
                      />
                      <select
                        value={dmsInput.latDirection}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, latDirection: e.target.value as 'N' | 'S' })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                      >
                        <option value="N">北</option>
                        <option value="S">南</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-2">经度（度分秒）</label>
                    <div className="grid grid-cols-4 gap-2">
                      <input
                        type="number"
                        value={dmsInput.lngDegrees}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, lngDegrees: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="度"
                      />
                      <input
                        type="number"
                        value={dmsInput.lngMinutes}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, lngMinutes: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="分"
                      />
                      <input
                        type="number"
                        step="any"
                        value={dmsInput.lngSeconds}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, lngSeconds: e.target.value })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                        placeholder="秒"
                      />
                      <select
                        value={dmsInput.lngDirection}
                        onChange={(e) => {
                          setDmsInput({ ...dmsInput, lngDirection: e.target.value as 'E' | 'W' })
                          clearResult()
                        }}
                        className="px-3 py-2 border border-gray-300 rounded"
                      >
                        <option value="E">东</option>
                        <option value="W">西</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* 转换按钮 */}
              <button
                onClick={handleConvert}
                className="w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 flex items-center justify-center gap-2 font-medium"
              >
                转换坐标
              </button>
            </div>
          </div>

          {/* 转换结果 */}
          {result && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-6">
              <h3 className="font-medium text-green-900 mb-4">转换结果</h3>

              <div className="space-y-4">
                {/* WGS84 */}
                <div className="bg-white border border-gray-200 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">WGS84 (GPS坐标)</span>
                    <button
                      onClick={() => handleCopy(formatCoordinate(result.wgs84.lat, result.wgs84.lng))}
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-600 font-mono">
                    {formatCoordinate(result.wgs84.lat, result.wgs84.lng)}
                  </div>
                </div>

                {/* GCJ02 */}
                <div className="bg-white border border-gray-200 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">GCJ02 (火星坐标)</span>
                    <button
                      onClick={() => handleCopy(formatCoordinate(result.gcj02.lat, result.gcj02.lng))}
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-600 font-mono">
                    {formatCoordinate(result.gcj02.lat, result.gcj02.lng)}
                  </div>
                </div>

                {/* BD09 */}
                <div className="bg-white border border-gray-200 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">BD09 (百度坐标)</span>
                    <button
                      onClick={() => handleCopy(formatCoordinate(result.bd09.lat, result.bd09.lng))}
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-600 font-mono">
                    {formatCoordinate(result.bd09.lat, result.bd09.lng)}
                  </div>
                </div>

                {/* 度分秒格式 */}
                <div className="bg-white border border-gray-200 rounded p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">度分秒格式</span>
                    <button
                      onClick={() =>
                        handleCopy(
                          `${result.dms.lat.degrees}°${result.dms.lat.minutes}'${result.dms.lat.seconds.toFixed(2)}"${result.dms.lat.direction} ${result.dms.lng.degrees}°${result.dms.lng.minutes}'${result.dms.lng.seconds.toFixed(2)}"${result.dms.lng.direction}`
                        )
                      }
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-sm text-gray-600">
                    {result.dms.lat.degrees}°{result.dms.lat.minutes}'
                    {result.dms.lat.seconds.toFixed(2)}"{result.dms.lat.direction},{' '}
                    {result.dms.lng.degrees}°{result.dms.lng.minutes}'
                    {result.dms.lng.seconds.toFixed(2)}"{result.dms.lng.direction}
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          {/* 批量转换 */}
          <div className="bg-white border border-gray-200 rounded-lg p-6">
            <h3 className="font-medium mb-4">批量转换</h3>

            <div className="space-y-6">
              {/* 输入坐标系 */}
              <div>
                <label className="block text-sm font-medium mb-2">输入坐标系（原坐标）</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['wgs84', 'gcj02', 'bd09'] as CoordinateSystem[]).map((system) => (
                    <button
                      key={system}
                      onClick={() => setInputSystem(system)}
                      className={`px-4 py-2 rounded border transition-colors ${
                        inputSystem === system
                          ? 'bg-blue-500 text-white border-blue-500'
                          : 'bg-white border-gray-300 hover:border-blue-500'
                      }`}
                    >
                      {system.toUpperCase()}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  {inputSystem === 'wgs84' && 'GPS原始坐标（国际标准）'}
                  {inputSystem === 'gcj02' && '火星坐标（高德、腾讯地图）'}
                  {inputSystem === 'bd09' && '百度坐标（百度地图）'}
                </p>
              </div>

              {/* 输出坐标系选择 */}
              <div>
                <label className="block text-sm font-medium mb-2">输出坐标系（需要转换的坐标）</label>
                <div className="space-y-2">
                  {(['wgs84', 'gcj02', 'bd09'] as CoordinateSystem[]).map((system) => (
                    <label
                      key={system}
                      className="flex items-center gap-2 p-2 border border-gray-200 rounded hover:bg-gray-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={outputSystems.includes(system)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setOutputSystems([...outputSystems, system])
                          } else {
                            setOutputSystems(outputSystems.filter((s) => s !== system))
                          }
                        }}
                        className="rounded"
                      />
                      <span className="text-sm">
                        {system.toUpperCase()}
                        {system === 'wgs84' && ' (GPS坐标)'}
                        {system === 'gcj02' && ' (火星坐标)'}
                        {system === 'bd09' && ' (百度坐标)'}
                      </span>
                    </label>
                  ))}
                </div>
                {outputSystems.length === 0 && (
                  <p className="text-xs text-red-500 mt-2">请至少选择一个输出坐标系</p>
                )}
              </div>

              {/* 文件上传 */}
              <div>
                <label className="block text-sm font-medium mb-2">上传文件（Excel/CSV/文本）</label>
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
                          <span className="text-xs text-gray-500">
                            ({fileData.rows.length} 行)
                          </span>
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
              </div>

              {/* 列选择（文件上传后显示） */}
              {fileData && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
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
                        <div className="text-xs text-gray-600 mb-2">转换配置：</div>
                        <div className="text-xs space-y-1">
                          <div>输入坐标系：<span className="font-medium">{inputSystem.toUpperCase()}</span></div>
                          <div>输出坐标系：<span className="font-medium">{outputSystems.map(s => s.toUpperCase()).join(', ')}</span></div>
                        </div>
                      </div>
                      <button
                        onClick={handleFileConvert}
                        disabled={processing || outputSystems.length === 0}
                        className="mt-4 w-full bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        {processing ? '转换中...' : '开始转换'}
                      </button>
                    </>
                  )}
                </div>
              )}

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300"></div>
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-white px-2 text-gray-500">或</span>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  手动输入坐标数据（每行一个，格式：纬度,经度 或 纬度 经度）
                </label>
                <textarea
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  className="w-full h-48 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
                  placeholder="39.9042,116.4074&#10;31.2304,121.4737&#10;22.5431,114.0579"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={handleBatchConvert}
                  disabled={outputSystems.length === 0}
                  className="flex-1 bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
                >
                  批量转换
                </button>
                {batchResults.length > 0 && (
                  <>
                    <button
                      onClick={handleExportBatch}
                      className="px-4 py-3 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      导出CSV
                    </button>
                    <button
                      onClick={handleClearBatch}
                      className="px-4 py-3 border border-gray-300 rounded hover:bg-gray-50 flex items-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      清除
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 批量结果 */}
          {batchResults.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-6">
              <h3 className="font-medium mb-4">转换结果 ({batchResults.length} 个)</h3>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3">输入坐标</th>
                      {outputSystems.includes('wgs84') && (
                        <th className="text-left py-2 px-3">WGS84</th>
                      )}
                      {outputSystems.includes('gcj02') && (
                        <th className="text-left py-2 px-3">GCJ02</th>
                      )}
                      {outputSystems.includes('bd09') && (
                        <th className="text-left py-2 px-3">BD09</th>
                      )}
                      <th className="text-left py-2 px-3">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {batchResults.map((item) => {
                      const outputValues: string[] = []
                      if (outputSystems.includes('wgs84') && item.wgs84) {
                        outputValues.push(item.wgs84)
                      }
                      if (outputSystems.includes('gcj02') && item.gcj02) {
                        outputValues.push(item.gcj02)
                      }
                      if (outputSystems.includes('bd09') && item.bd09) {
                        outputValues.push(item.bd09)
                      }

                      return (
                        <tr key={item.id} className="border-b border-gray-100">
                          <td className="py-2 px-3 font-mono">{item.input}</td>
                          {outputSystems.includes('wgs84') && (
                            <td className="py-2 px-3 font-mono">{item.wgs84 || '-'}</td>
                          )}
                          {outputSystems.includes('gcj02') && (
                            <td className="py-2 px-3 font-mono">{item.gcj02 || '-'}</td>
                          )}
                          {outputSystems.includes('bd09') && (
                            <td className="py-2 px-3 font-mono">{item.bd09 || '-'}</td>
                          )}
                          <td className="py-2 px-3">
                            <button
                              onClick={() => handleCopy(outputValues.join('\n'))}
                              className="text-blue-600 hover:text-blue-700"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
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
    </div>
  )
}

