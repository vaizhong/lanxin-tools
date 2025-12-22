import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { 
  Upload, 
  Link2, 
  Settings, 
  Play, 
  CheckCircle,
  XCircle,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Columns
} from 'lucide-react'
import type { FileInfo, JoinResult, JoinType, ProcessLog } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelVlookup() {
  const { t } = useTranslation()
  // 文件状态
  const [mainFile, setMainFile] = useState<FileInfo | null>(null)
  const [lookupFile, setLookupFile] = useState<FileInfo | null>(null)
  
  // 配置状态
  const [joinType, setJoinType] = useState<JoinType>('left')
  const [mainKeyColumns, setMainKeyColumns] = useState<string[]>([])
  const [lookupKeyColumns, setLookupKeyColumns] = useState<string[]>([])
  const [mainColumns, setMainColumns] = useState<string[]>([])
  const [lookupColumns, setLookupColumns] = useState<string[]>([])
  const [ignoreCase, setIgnoreCase] = useState(true)
  const [trimSpaces, setTrimSpaces] = useState(true)
  const [unmatchedValue, setUnmatchedValue] = useState('')
  const [exportUnmatched, setExportUnmatched] = useState(true)
  
  // 处理状态
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<JoinResult | null>(null)
  const [logs, setLogs] = useState<ProcessLog[]>([])
  
  const mainFileInputRef = useRef<HTMLInputElement>(null)
  const lookupFileInputRef = useRef<HTMLInputElement>(null)

  /**
   * 添加日志
   */
  const addLog = (type: ProcessLog['type'], message: string) => {
    const log: ProcessLog = {
      timestamp: new Date().toLocaleTimeString(),
      type,
      message
    }
    setLogs(prev => [...prev, log])
  }

  /**
   * 处理文件上传
   */
  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    isMainFile: boolean
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      addLog('info', `Reading ${isMainFile ? 'main table' : 'lookup table'}: ${file.name}`)
      
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (data.length === 0) {
        addLog('error', 'File is empty')
        return
      }

      const headers = data[0].map(h => String(h || ''))
      const dataRows = data.slice(1)

      const fileInfo: FileInfo = {
        name: file.name,
        sheetName,
        sheets: workbook.SheetNames,
        rows: dataRows.length,
        columns: headers.length,
        headers,
        data
      }

      if (isMainFile) {
        setMainFile(fileInfo)
        setMainColumns(headers)
        addLog('success', `Main table loaded successfully: ${dataRows.length} rows × ${headers.length} columns`)
      } else {
        setLookupFile(fileInfo)
        setLookupColumns(headers)
        addLog('success', `Lookup table loaded successfully: ${dataRows.length} rows × ${headers.length} columns`)
      }
    } catch (error) {
      addLog('error', `File read failed: ${error}`)
    }
  }

  /**
   * 构建查找索引（提升性能）
   */
  const buildLookupIndex = (
    data: any[][],
    keyColumns: string[],
    headers: string[]
  ): Map<string, any[][]> => {
    const index = new Map<string, any[][]>()
    const keyIndices = keyColumns.map(col => headers.indexOf(col))

    data.forEach(row => {
      let key = keyIndices.map(idx => {
        let value = row[idx]
        if (trimSpaces && typeof value === 'string') {
          value = value.trim()
        }
        if (ignoreCase && typeof value === 'string') {
          value = value.toLowerCase()
        }
        return value
      }).join('|')

      if (!index.has(key)) {
        index.set(key, [])
      }
      index.get(key)!.push(row)
    })

    return index
  }

  /**
   * 执行数据关联
   */
  const performJoin = () => {
    if (!mainFile || !lookupFile) {
      addLog('error', 'Please upload main table and lookup table first')
      return
    }

    if (mainKeyColumns.length === 0 || lookupKeyColumns.length === 0) {
      addLog('error', 'Please select key columns')
      return
    }

    if (mainKeyColumns.length !== lookupKeyColumns.length) {
      addLog('error', 'Main table and lookup table must have the same number of key columns')
      return
    }

    setProcessing(true)
    setProgress(0)
    setResult(null)
    addLog('info', `Starting ${joinType.toUpperCase()} JOIN...`)

    const startTime = Date.now()

    try {
      const mainHeaders = mainFile.headers
      const lookupHeaders = lookupFile.headers
      const mainData = mainFile.data.slice(1)
      const lookupData = lookupFile.data.slice(1)

      // 构建查找表索引
      addLog('info', 'Building lookup index...')
      const lookupIndex = buildLookupIndex(lookupData, lookupKeyColumns, lookupHeaders)

      // 准备结果数据
      const resultData: any[][] = []
      const unmatchedData: any[][] = []
      let matchedCount = 0

      // 确定要保留的列
      const mainColIndices = mainColumns.map(col => mainHeaders.indexOf(col))
      const lookupColIndices = lookupColumns.map(col => lookupHeaders.indexOf(col))

      // 构建结果表头
      const resultHeaders = [
        ...mainColumns,
        ...lookupColumns.map(col => {
          // 如果列名冲突，添加后缀
          return mainColumns.includes(col) ? `${col}_lookup` : col
        })
      ]

      addLog('info', 'Performing data join...')

      // 执行关联
      mainData.forEach((mainRow, index) => {
        // 构建主表的key
        const mainKeyIndices = mainKeyColumns.map(col => mainHeaders.indexOf(col))
        let key = mainKeyIndices.map(idx => {
          let value = mainRow[idx]
          if (trimSpaces && typeof value === 'string') {
            value = value.trim()
          }
          if (ignoreCase && typeof value === 'string') {
            value = value.toLowerCase()
          }
          return value
        }).join('|')

        const matches = lookupIndex.get(key)

        if (matches && matches.length > 0) {
          // 匹配成功
          matchedCount++
          matches.forEach(lookupRow => {
            const mergedRow = [
              ...mainColIndices.map(idx => mainRow[idx]),
              ...lookupColIndices.map(idx => lookupRow[idx])
            ]
            resultData.push(mergedRow)
          })
        } else {
          // 匹配失败
          if (joinType === 'left' || joinType === 'outer') {
            const mergedRow = [
              ...mainColIndices.map(idx => mainRow[idx]),
              ...lookupColIndices.map(() => unmatchedValue)
            ]
            resultData.push(mergedRow)
          }
          
          if (exportUnmatched) {
            unmatchedData.push(mainColIndices.map(idx => mainRow[idx]))
          }
        }

        // 更新进度
        if ((index + 1) % 100 === 0) {
          setProgress(Math.floor((index + 1) / mainData.length * 50))
        }
      })

      // Right Join: 添加查找表中未匹配的行
      if (joinType === 'right' || joinType === 'outer') {
        addLog('info', 'Processing unmatched lookup table data...')
        const mainIndex = buildLookupIndex(mainData, mainKeyColumns, mainHeaders)
        
        lookupData.forEach(lookupRow => {
          const lookupKeyIndices = lookupKeyColumns.map(col => lookupHeaders.indexOf(col))
          let key = lookupKeyIndices.map(idx => {
            let value = lookupRow[idx]
            if (trimSpaces && typeof value === 'string') {
              value = value.trim()
            }
            if (ignoreCase && typeof value === 'string') {
              value = value.toLowerCase()
            }
            return value
          }).join('|')

          if (!mainIndex.has(key)) {
            const mergedRow = [
              ...mainColIndices.map(() => unmatchedValue),
              ...lookupColIndices.map(idx => lookupRow[idx])
            ]
            resultData.push(mergedRow)
          }
        })
      }

      setProgress(75)

      const timeElapsed = Date.now() - startTime
      const matchRate = mainData.length > 0 ? (matchedCount / mainData.length) * 100 : 0

      const joinResult: JoinResult = {
        totalRows: resultData.length,
        matchedRows: matchedCount,
        unmatchedRows: mainData.length - matchedCount,
        matchRate,
        timeElapsed,
        resultData,
        resultHeaders,
        unmatchedData,
        unmatchedHeaders: mainColumns
      }

      setResult(joinResult)
      setProgress(100)
      addLog('success', `Join completed! Total rows: ${resultData.length}, Match rate: ${matchRate.toFixed(2)}%`)
      addLog('info', `Time elapsed: ${timeElapsed}ms`)
    } catch (error) {
      addLog('error', `Join failed: ${error}`)
    } finally {
      setProcessing(false)
    }
  }

  /**
   * 下载结果
   */
  const downloadResults = async () => {
    if (!result || !mainFile) return

    try {
      addLog('info', 'Generating files...')

      const zip = new JSZip()

      // 1. 关联结果
      const resultWorkbook = XLSX.utils.book_new()
      const resultSheet = XLSX.utils.aoa_to_sheet([
        result.resultHeaders,
        ...result.resultData
      ])
      XLSX.utils.book_append_sheet(resultWorkbook, resultSheet, 'Join Results')
      const resultBuffer = XLSX.write(resultWorkbook, { type: 'array', bookType: 'xlsx' })
      zip.file('join_results.xlsx', resultBuffer)

      // 2. 未匹配数据
      if (result.unmatchedData.length > 0) {
        const unmatchedWorkbook = XLSX.utils.book_new()
        const unmatchedSheet = XLSX.utils.aoa_to_sheet([
          result.unmatchedHeaders,
          ...result.unmatchedData
        ])
        XLSX.utils.book_append_sheet(unmatchedWorkbook, unmatchedSheet, 'Unmatched Data')
        const unmatchedBuffer = XLSX.write(unmatchedWorkbook, { type: 'array', bookType: 'xlsx' })
        zip.file('unmatched_data.xlsx', unmatchedBuffer)
      }

      // 3. 统计报告
      const reportData = [
        ['Data Join Statistics Report'],
        [''],
        ['Main Table File', mainFile.name],
        ['Lookup Table File', lookupFile?.name || ''],
        ['Join Type', joinType.toUpperCase()],
        [''],
        ['Result Statistics'],
        ['Total Rows', result.totalRows],
        ['Matched Rows', result.matchedRows],
        ['Unmatched Rows', result.unmatchedRows],
        [t('ui.common.matchRateReport'), `${result.matchRate.toFixed(2)}%`],
        [t('ui.common.processingTimeLabel'), `${result.timeElapsed}ms`]
      ]
      const reportWorkbook = XLSX.utils.book_new()
      const reportSheet = XLSX.utils.aoa_to_sheet(reportData)
      XLSX.utils.book_append_sheet(reportWorkbook, reportSheet, 'Statistics Report')
      const reportBuffer = XLSX.write(reportWorkbook, { type: 'array', bookType: 'xlsx' })
      zip.file('statistics_report.xlsx', reportBuffer)

      // 生成ZIP
      const blob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `data_join_results_${Date.now()}.zip`
      a.click()
      URL.revokeObjectURL(url)

      addLog('success', 'ZIP file downloaded successfully')
    } catch (error) {
      addLog('error', `Download failed: ${error}`)
    }
  }

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto px-6 py-8">
        {/* 标题 */}
        <div className="mb-8">
          <h1 className="text-3xl font-light text-gray-900 mb-2">Data Join Tool</h1>
          <p className="text-gray-500">Similar to Excel VLOOKUP or SQL JOIN, supports multiple join types</p>
        </div>

        {/* 文件上传区 */}
        <div className="grid grid-cols-2 gap-6 mb-8">
          {/* 主表上传 */}
          <div className="border-2 border-dashed border-gray-200 rounded p-6 hover:border-blue-500 transition-colors">
            <input
              ref={mainFileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleFileUpload(e, true)}
              className="hidden"
            />
            <button
              onClick={() => mainFileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center space-y-3"
            >
              <Upload className="w-12 h-12 text-gray-400" />
              <div className="text-center">
                <p className="font-medium text-gray-900">Main Table (Left Table)</p>
                <p className="text-sm text-gray-500">Click to upload Excel file</p>
              </div>
            </button>
            {mainFile && (
              <div className="mt-4 pt-4 border-t border-gray-200 text-sm">
                <p className="font-medium text-gray-900">{mainFile.name}</p>
                <p className="text-gray-500 mt-1">
                  {mainFile.rows} rows × {mainFile.columns} columns
                </p>
              </div>
            )}
          </div>

          {/* 查找表上传 */}
          <div className="border-2 border-dashed border-gray-200 rounded p-6 hover:border-blue-500 transition-colors">
            <input
              ref={lookupFileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleFileUpload(e, false)}
              className="hidden"
            />
            <button
              onClick={() => lookupFileInputRef.current?.click()}
              className="w-full flex flex-col items-center justify-center space-y-3"
            >
              <Upload className="w-12 h-12 text-gray-400" />
              <div className="text-center">
                <p className="font-medium text-gray-900">Lookup Table (Right Table)</p>
                <p className="text-sm text-gray-500">Click to upload Excel file</p>
              </div>
            </button>
            {lookupFile && (
              <div className="mt-4 pt-4 border-t border-gray-200 text-sm">
                <p className="font-medium text-gray-900">{lookupFile.name}</p>
                <p className="text-gray-500 mt-1">
                  {lookupFile.rows} rows × {lookupFile.columns} columns
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 配置区 */}
        {mainFile && lookupFile && (
          <div className="space-y-6 mb-8">
            {/* 连接类型 */}
            <div className="border border-gray-200 rounded p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Link2 className="w-5 h-5 text-gray-700" />
                <h3 className="font-medium text-gray-900">Join Type</h3>
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { value: 'left' as JoinType, label: 'Left Join', icon: ArrowLeft, desc: 'Keep all rows from main table' },
                  { value: 'right' as JoinType, label: 'Right Join', icon: ArrowRight, desc: 'Keep all rows from lookup table' },
                  { value: 'inner' as JoinType, label: 'Inner Join', icon: Link2, desc: 'Keep only matched rows' },
                  { value: 'outer' as JoinType, label: 'Outer Join', icon: Columns, desc: 'Keep all rows' }
                ].map(({ value, label, icon: Icon, desc }) => (
                  <button
                    key={value}
                    onClick={() => {
                      setJoinType(value)
                      // 配置变化，清空旧结果
                      setResult(null)
                    }}
                    className={`p-4 border-2 rounded transition-all ${
                      joinType === value
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Icon className="w-6 h-6 mx-auto mb-2" />
                    <p className="font-medium text-sm">{label}</p>
                    <p className="text-xs text-gray-500 mt-1">{desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 关键列选择 */}
            <div className="grid grid-cols-2 gap-6">
              <div className="border border-gray-200 rounded p-6">
                <h3 className="font-medium text-gray-900 mb-4">Main Table Key Column</h3>
                <select
                  value={mainKeyColumns[0] || ''}
                  onChange={(e) => {
                    setMainKeyColumns([e.target.value])
                    // 配置变化，清空旧结果
                    setResult(null)
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                >
                  <option value="">{t('ui.common.pleaseSelect')}</option>
                  {mainFile.headers.map((header, idx) => (
                    <option key={idx} value={header}>{header}</option>
                  ))}
                </select>
              </div>

              <div className="border border-gray-200 rounded p-6">
                <h3 className="font-medium text-gray-900 mb-4">Lookup Table Key Columns</h3>
                <select
                  value={lookupKeyColumns[0] || ''}
                  onChange={(e) => {
                    setLookupKeyColumns([e.target.value])
                    // 配置变化，清空旧结果
                    setResult(null)
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                >
                  <option value="">{t('ui.common.pleaseSelect')}</option>
                  {lookupFile.headers.map((header, idx) => (
                    <option key={idx} value={header}>{header}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* 匹配选项 */}
            <div className="border border-gray-200 rounded p-6">
              <div className="flex items-center space-x-2 mb-4">
                <Settings className="w-5 h-5 text-gray-700" />
                <h3 className="font-medium text-gray-900">{t('ui.common.matchOptions')}</h3>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ignoreCase}
                    onChange={(e) => setIgnoreCase(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-gray-700">{t('ui.common.ignoreCaseLabel')}</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={trimSpaces}
                    onChange={(e) => setTrimSpaces(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-gray-700">{t('ui.common.trimSpaces')}</span>
                </label>
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportUnmatched}
                    onChange={(e) => setExportUnmatched(e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-gray-700">{t('ui.common.exportUnmatchedData')}</span>
                </label>
                <div>
                  <label className="text-gray-700 text-sm mb-1 block">{t('ui.common.unmatchedFillValue')}</label>
                  <input
                    type="text"
                    value={unmatchedValue}
                    onChange={(e) => setUnmatchedValue(e.target.value)}
                    placeholder={t('ui.common.defaultValue')}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* 开始关联按钮 */}
            <button
              onClick={performJoin}
              disabled={processing || mainKeyColumns.length === 0 || lookupKeyColumns.length === 0}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
            >
              <Play className="w-5 h-5" />
              <span>{processing ? t('ui.common.joining') : t('ui.common.startJoin')}</span>
            </button>

            {/* 进度条 */}
            {processing && (
              <div className="bg-gray-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-blue-600 h-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* 结果统计 */}
        {result && (
          <div className="mb-8">
            <h3 className="text-lg font-medium text-gray-900 mb-4">{t('ui.common.joinResult')}</h3>
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="border border-gray-200 rounded p-4">
                <p className="text-gray-500 text-sm mb-1">{t('ui.common.totalRowsLabel')}</p>
                <p className="text-2xl font-light text-gray-900">{result.totalRows}</p>
              </div>
              <div className="border border-gray-200 rounded p-4">
                <p className="text-gray-500 text-sm mb-1">{t('ui.common.matchedRowsLabel')}</p>
                <p className="text-2xl font-light text-green-600">{result.matchedRows}</p>
              </div>
              <div className="border border-gray-200 rounded p-4">
                <p className="text-gray-500 text-sm mb-1">{t('ui.common.unmatchedRowsLabel')}</p>
                <p className="text-2xl font-light text-orange-600">{result.unmatchedRows}</p>
              </div>
              <div className="border border-gray-200 rounded p-4">
                <p className="text-gray-500 text-sm mb-1">{t('ui.common.matchRateLabel')}</p>
                <p className="text-2xl font-light text-blue-600">{result.matchRate.toFixed(1)}%</p>
              </div>
            </div>

            <button
              onClick={downloadResults}
              className="w-full bg-gray-900 hover:bg-gray-800 text-white py-4 rounded font-medium transition-colors"
            >
              {t('ui.common.downloadJoinResult')}
            </button>
          </div>
        )}

        {/* 处理日志 */}
        {logs.length > 0 && (
          <div className="border border-gray-200 rounded">
            <div className="p-4 border-b border-gray-200">
              <h3 className="font-medium text-gray-900">{t('ui.common.processingLogLabel')}</h3>
            </div>
            <div className="p-4 space-y-2 max-h-64 overflow-y-auto">
              {logs.map((log, idx) => (
                <div key={idx} className="flex items-start space-x-2 text-sm">
                  {log.type === 'success' && <CheckCircle className="w-4 h-4 text-green-600 mt-0.5" />}
                  {log.type === 'error' && <XCircle className="w-4 h-4 text-red-600 mt-0.5" />}
                  {log.type === 'warning' && <AlertCircle className="w-4 h-4 text-orange-600 mt-0.5" />}
                  {log.type === 'info' && <AlertCircle className="w-4 h-4 text-blue-600 mt-0.5" />}
                  <span className="text-gray-500">{log.timestamp}</span>
                  <span className="text-gray-700 flex-1">{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

