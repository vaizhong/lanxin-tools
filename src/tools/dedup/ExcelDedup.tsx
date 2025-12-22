import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { Upload, CheckCircle, Filter as FilterIcon } from 'lucide-react'
import type { DedupMode, DedupConfig, DedupResult, DuplicateGroup } from './types'
import { useTranslation } from '../../i18n'
export default function ExcelDedup() {
  // 状态管理
  const [file, setFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<any[][] | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sheetNames, setSheetNames] = useState<string[]>([])
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<DedupResult | null>(null)

  // 去重配置
  const [config, setConfig] = useState<DedupConfig>({
    mode: 'full',
    keepStrategy: 'first',
    keyColumns: [],
    caseSensitive: false,
    trimSpaces: true,
    similarityThreshold: 0.9,
    exportDuplicates: true,
    exportReport: true
  })

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { t } = useTranslation()

  // 添加日志
  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    const prefix = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' }[type]
    setLogMessages(prev => [...prev, `[${timestamp}] ${prefix} ${message}`])
  }

  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0]
    if (!uploadedFile) return

    setFile(uploadedFile)
    setLogMessages([])
    setResult(null)
    addLog(`Reading file: ${uploadedFile.name}`, 'info')

    try {
      const data = await uploadedFile.arrayBuffer()
      const workbook = XLSX.read(data, {
        type: 'array',
        cellStyles: true,
        cellDates: true,
      })

      setSheetNames(workbook.SheetNames)
      setSelectedSheet(workbook.SheetNames[0])

      const worksheet = workbook.Sheets[workbook.SheetNames[0]]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]
      
      if (jsonData.length === 0) {
        throw new Error('File is empty')
      }

      setFileData(jsonData)
      setHeaders(jsonData[0].map((h, i) => String(h || `Column ${i + 1}`)))
      
      // 默认选中所有列作为关键列
      setConfig(prev => ({ ...prev, keyColumns: jsonData[0].map((h, i) => String(h || `列${i + 1}`)) }))

      addLog(`✓ File read successfully, ${jsonData.length - 1} rows of data`, 'success')

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      addLog(`✗ File read failed: ${error}`, 'error')
    }
  }

  // 更换Sheet
  const handleSheetChange = async (sheetName: string) => {
    if (!file) return

    setSelectedSheet(sheetName)
    setResult(null)

    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: 'array' })
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      setFileData(jsonData)
      setHeaders(jsonData[0].map((h, i) => String(h || `Column ${i + 1}`)))
      setConfig(prev => ({ ...prev, keyColumns: jsonData[0].map((h, i) => String(h || `列${i + 1}`)) }))

      addLog(`Switched to sheet: ${sheetName}, ${jsonData.length - 1} rows of data`, 'info')
    } catch (error) {
      addLog(`Sheet switch failed: ${error}`, 'error')
    }
  }

  // 切换关键列
  const toggleKeyColumn = (column: string) => {
    setConfig(prev => ({
      ...prev,
      keyColumns: prev.keyColumns.includes(column)
        ? prev.keyColumns.filter(c => c !== column)
        : [...prev.keyColumns, column]
    }))
  }

  // 标准化单元格值
  const normalizeValue = (value: any): string => {
    let str = String(value || '')
    if (config.trimSpaces) {
      str = str.trim()
    }
    if (!config.caseSensitive) {
      str = str.toLowerCase()
    }
    return str
  }

  // 生成行的key
  const generateRowKey = (row: any[]): string => {
    if (config.mode === 'full') {
      // 完全重复：使用所有列
      return row.map(cell => normalizeValue(cell)).join('|')
    } else if (config.mode === 'key') {
      // 关键列去重
      const keyIndices = config.keyColumns.map(col => headers.indexOf(col))
      return keyIndices.map(idx => normalizeValue(row[idx])).join('|')
    } else {
      // fuzzy模式暂时使用full模式的key
      return row.map(cell => normalizeValue(cell)).join('|')
    }
  }

  // 计算字符串相似度（Levenshtein距离）- 预留用于模糊匹配
  // const calculateSimilarity = (str1: string, str2: string): number => {
  //   const len1 = str1.length
  //   const len2 = str2.length
  //   const matrix: number[][] = []

  //   for (let i = 0; i <= len1; i++) {
  //     matrix[i] = [i]
  //   }
  //   for (let j = 0; j <= len2; j++) {
  //     matrix[0][j] = j
  //   }

  //   for (let i = 1; i <= len1; i++) {
  //     for (let j = 1; j <= len2; j++) {
  //       if (str1[i - 1] === str2[j - 1]) {
  //         matrix[i][j] = matrix[i - 1][j - 1]
  //       } else {
  //         matrix[i][j] = Math.min(
  //           matrix[i - 1][j - 1] + 1,
  //           matrix[i][j - 1] + 1,
  //           matrix[i - 1][j] + 1
  //         )
  //       }
  //     }
  //   }

  //   const maxLen = Math.max(len1, len2)
  //   return maxLen === 0 ? 1 : 1 - matrix[len1][len2] / maxLen
  // }

  // 开始去重
  const handleDedup = async () => {
    if (!fileData || !file) {
      addLog(t('ui.common.pleaseUploadFileFirst'), 'warning')
      return
    }

    if (config.mode === 'key' && config.keyColumns.length === 0) {
      addLog('Please select at least one key column', 'warning')
      return
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`Starting deduplication, mode: ${getModeLabel(config.mode)}`, 'info')

    const startTime = performance.now()

    try {
      const headerRow = fileData[0]
      const dataRows = fileData.slice(1)
      const originalCount = dataRows.length

      addLog(`Original data: ${originalCount} rows`, 'info')

      // 去重处理
      const keyMap = new Map<string, number[]>()  // key -> row indices
      const uniqueRows: any[][] = []
      const duplicateGroups: DuplicateGroup[] = []

      // 第一遍：找出所有重复
      dataRows.forEach((row, index) => {
        const key = generateRowKey(row)
        
        if (!keyMap.has(key)) {
          keyMap.set(key, [])
        }
        keyMap.get(key)!.push(index)
      })

      // 统计重复组
      keyMap.forEach((indices, key) => {
        if (indices.length > 1) {
          duplicateGroups.push({
            key,
            count: indices.length,
            rows: indices.map(i => i + 2),  // +2 因为标题行和0-based索引
            data: indices.map(i => dataRows[i])
          })
        }
      })

      addLog(`Found ${duplicateGroups.length} duplicate groups`, 'info')

      // 第二遍：根据策略保留数据
      keyMap.forEach((indices) => {
        if (indices.length === 1) {
          uniqueRows.push(dataRows[indices[0]])
        } else {
          // 有重复，根据策略保留
          const keepIndex = config.keepStrategy === 'first' ? 0 : indices.length - 1
          uniqueRows.push(dataRows[indices[keepIndex]])
        }
      })

      const uniqueCount = uniqueRows.length
      const duplicateCount = originalCount - uniqueCount
      const dedupRate = ((duplicateCount / originalCount) * 100).toFixed(2)
      const timeElapsed = performance.now() - startTime

      const dedupResult: DedupResult = {
        originalCount,
        uniqueCount,
        duplicateCount,
        removedCount: duplicateCount,
        dedupRate: parseFloat(dedupRate),
        timeElapsed
      }

      setResult(dedupResult)

      addLog(`✓ Deduplication completed!`, 'success')
      addLog(`  - Original data: ${originalCount} rows`, 'info')
      addLog(`  - Unique data: ${uniqueCount} rows`, 'info')
      addLog(`  - Duplicate data: ${duplicateCount} rows`, 'info')
      addLog(`  - Deduplication rate: ${dedupRate}%`, 'info')
      addLog(`  - Time elapsed: ${timeElapsed.toFixed(0)}ms`, 'info')

      // 生成文件
      await generateFiles(headerRow, uniqueRows, duplicateGroups, dedupResult)

    } catch (error) {
      addLog(`✗ Deduplication failed: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成文件
  const generateFiles = async (
    headerRow: any[],
    uniqueRows: any[][],
    duplicateGroups: DuplicateGroup[],
    dedupResult: DedupResult
  ) => {
    const baseName = file!.name.replace(/\.[^.]+$/, '')
    const files: { name: string; blob: Blob }[] = []

    // 1. 去重后的数据
    addLog('Generating deduplicated data file...', 'info')
    const uniqueWorkbook = XLSX.utils.book_new()
    const uniqueSheet = XLSX.utils.aoa_to_sheet([headerRow, ...uniqueRows])
    XLSX.utils.book_append_sheet(uniqueWorkbook, uniqueSheet, 'Deduplicated Data')
    const uniqueWbout = XLSX.write(uniqueWorkbook, { bookType: 'xlsx', type: 'array' })
    files.push({
      name: `${baseName}_deduplicated.xlsx`,
      blob: new Blob([uniqueWbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    })

    // 2. 重复数据（如果需要）
    if (config.exportDuplicates && duplicateGroups.length > 0) {
      addLog('Generating duplicate data file...', 'info')
      const duplicateWorkbook = XLSX.utils.book_new()
      
      const allDuplicates: any[][] = [['Duplicate Group', ...headerRow]]
      duplicateGroups.forEach((group, index) => {
        group.data.forEach(row => {
          allDuplicates.push([`Group ${index + 1}`, ...row])
        })
      })

      const duplicateSheet = XLSX.utils.aoa_to_sheet(allDuplicates)
      XLSX.utils.book_append_sheet(duplicateWorkbook, duplicateSheet, 'Duplicate Data')
      const duplicateWbout = XLSX.write(duplicateWorkbook, { bookType: 'xlsx', type: 'array' })
      files.push({
        name: `${baseName}_duplicates.xlsx`,
        blob: new Blob([duplicateWbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      })
    }

    // 3. 去重报告（如果需要）
    if (config.exportReport) {
      addLog('Generating deduplication report...', 'info')
      const reportWorkbook = XLSX.utils.book_new()

      // 汇总信息
      const summaryData = [
        ['Deduplication Report', ''],
        ['File Name', file!.name],
        ['Processing Time', new Date().toLocaleString()],
        ['', ''],
        ['Statistics', ''],
        ['Original Rows', dedupResult.originalCount],
        ['Unique Rows', dedupResult.uniqueCount],
        ['Duplicate Rows', dedupResult.duplicateCount],
        ['Deduplication Rate', `${dedupResult.dedupRate}%`],
        ['Processing Time', `${dedupResult.timeElapsed.toFixed(0)}ms`],
        ['', ''],
        ['Deduplication Config', ''],
        ['Deduplication Mode', getModeLabel(config.mode)],
        ['Keep Strategy', config.keepStrategy === 'first' ? 'Keep First Occurrence' : 'Keep Last Occurrence'],
        ['Case Sensitive', config.caseSensitive ? 'Yes' : 'No'],
        ['Trim Spaces', config.trimSpaces ? 'Yes' : 'No'],
      ]

      if (config.mode === 'key') {
        summaryData.push(['Key Columns', config.keyColumns.join(', ')])
      }

      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
      XLSX.utils.book_append_sheet(reportWorkbook, summarySheet, 'Summary')

      // 重复组详情
      if (duplicateGroups.length > 0) {
        const groupData = [
          ['Duplicate Group', 'Duplicate Count', 'Row Numbers'],
          ...duplicateGroups.map((group, index) => [
            `Group ${index + 1}`,
            group.count,
            group.rows.join(', ')
          ])
        ]
        const groupSheet = XLSX.utils.aoa_to_sheet(groupData)
        XLSX.utils.book_append_sheet(reportWorkbook, groupSheet, 'Duplicate Groups')
      }

      const reportWbout = XLSX.write(reportWorkbook, { bookType: 'xlsx', type: 'array' })
      files.push({
        name: `${baseName}_deduplication_report.xlsx`,
        blob: new Blob([reportWbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      })
    }

    // 打包下载
    if (files.length === 1) {
      // 只有一个文件，直接下载
      const url = URL.createObjectURL(files[0].blob)
      const a = document.createElement('a')
      a.href = url
      a.download = files[0].name
      a.click()
      URL.revokeObjectURL(url)
      addLog(`✓ 文件已下载: ${files[0].name}`, 'success')
    } else {
      // 多个文件，打包成ZIP
      addLog(t('ui.common.packingFiles'), 'info')
      const zip = new JSZip()
      files.forEach(({ name, blob }) => {
        zip.file(name, blob)
      })

      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${baseName}_去重结果.zip`
      a.click()
      URL.revokeObjectURL(url)
      addLog(`✓ 文件已打包下载: ${baseName}_去重结果.zip`, 'success')
    }
  }

  const getModeLabel = (mode: DedupMode): string => {
    return {
      full: '完全重复（所有列）',
      key: '关键列去重',
      fuzzy: '模糊去重'
    }[mode]
  }

  return (
    <div className="space-y-8">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-black transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileUpload}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <Upload className="mx-auto mb-4 text-gray-400" size={48} strokeWidth={1.5} />
          <p className="text-lg font-medium mb-2">点击上传Excel文件</p>
          <p className="text-sm text-gray-500">支持 .xlsx 和 .xls 格式</p>
        </label>
      </div>

      {/* 文件信息 */}
      {file && fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold">{file.name}</h3>
            <p className="text-sm text-gray-600 mt-1">
              {fileData.length - 1} 行数据 × {headers.length} 列
            </p>
          </div>

          {/* Sheet选择 */}
          {sheetNames.length > 1 && (
            <div>
              <label className="block text-sm font-medium mb-2">选择工作表</label>
              <select
                value={selectedSheet}
                onChange={(e) => handleSheetChange(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
              >
                {sheetNames.map(name => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* 去重配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">去重设置</h3>

          {/* 去重模式 */}
          <div>
            <label className="block text-sm font-medium mb-3">去重模式</label>
            <div className="space-y-2">
              {(['full', 'key'] as DedupMode[]).map(mode => (
                <label
                  key={mode}
                  className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-all ${
                    config.mode === mode
                      ? 'border-black bg-gray-50'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="dedupMode"
                    value={mode}
                    checked={config.mode === mode}
                    onChange={(e) => setConfig(prev => ({ ...prev, mode: e.target.value as DedupMode }))}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="font-medium text-sm">{getModeLabel(mode)}</div>
                    <div className="text-xs text-gray-600 mt-1">
                      {mode === 'full' && '所有列的值完全相同才视为重复'}
                      {mode === 'key' && '仅比较选中的关键列，其他列忽略'}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* 关键列选择 */}
          {config.mode === 'key' && (
            <div>
              <label className="block text-sm font-medium mb-3">
                选择关键列 ({config.keyColumns.length} / {headers.length})
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 border border-gray-200 rounded-lg">
                {headers.map(header => (
                  <label
                    key={header}
                    className={`flex items-center space-x-2 p-2 rounded cursor-pointer transition-colors ${
                      config.keyColumns.includes(header)
                        ? 'bg-black text-white'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={config.keyColumns.includes(header)}
                      onChange={() => toggleKeyColumn(header)}
                      className="rounded"
                    />
                    <span className="text-sm truncate">{header}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 保留策略 */}
          <div>
            <label className="block text-sm font-medium mb-3">保留策略</label>
            <div className="flex space-x-3">
              <label className={`flex-1 flex items-center justify-center space-x-2 p-3 border rounded-lg cursor-pointer transition-all ${
                config.keepStrategy === 'first'
                  ? 'border-black bg-black text-white'
                  : 'border-gray-200 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  name="keepStrategy"
                  value="first"
                  checked={config.keepStrategy === 'first'}
                  onChange={() => setConfig(prev => ({ ...prev, keepStrategy: 'first' }))}
                  className="hidden"
                />
                <span className="text-sm font-medium">保留首次出现</span>
              </label>

              <label className={`flex-1 flex items-center justify-center space-x-2 p-3 border rounded-lg cursor-pointer transition-all ${
                config.keepStrategy === 'last'
                  ? 'border-black bg-black text-white'
                  : 'border-gray-200 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  name="keepStrategy"
                  value="last"
                  checked={config.keepStrategy === 'last'}
                  onChange={() => setConfig(prev => ({ ...prev, keepStrategy: 'last' }))}
                  className="hidden"
                />
                <span className="text-sm font-medium">保留末次出现</span>
              </label>
            </div>
          </div>

          {/* 其他选项 */}
          <div className="space-y-3 pt-4 border-t border-gray-200">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="caseSensitive"
                checked={config.caseSensitive}
                onChange={(e) => setConfig(prev => ({ ...prev, caseSensitive: e.target.checked }))}
              />
              <label htmlFor="caseSensitive" className="text-sm">大小写敏感</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="trimSpaces"
                checked={config.trimSpaces}
                onChange={(e) => setConfig(prev => ({ ...prev, trimSpaces: e.target.checked }))}
              />
              <label htmlFor="trimSpaces" className="text-sm">自动去除前后空格</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="exportDuplicates"
                checked={config.exportDuplicates}
                onChange={(e) => setConfig(prev => ({ ...prev, exportDuplicates: e.target.checked }))}
              />
              <label htmlFor="exportDuplicates" className="text-sm">导出重复数据（单独文件）</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="exportReport"
                checked={config.exportReport}
                onChange={(e) => setConfig(prev => ({ ...prev, exportReport: e.target.checked }))}
              />
              <label htmlFor="exportReport" className="text-sm">生成去重报告</label>
            </div>
          </div>

          {/* 开始按钮 */}
          <div className="pt-4">
            <button
              onClick={handleDedup}
              disabled={isProcessing || !fileData || (config.mode === 'key' && config.keyColumns.length === 0)}
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <FilterIcon size={20} strokeWidth={1.5} />
              <span>{isProcessing ? '处理中...' : '开始去重'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 去重结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">去重结果</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-black">{result.originalCount}</div>
              <div className="text-xs text-gray-600 mt-1">原始行数</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{result.uniqueCount}</div>
              <div className="text-xs text-gray-600 mt-1">唯一行数</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{result.duplicateCount}</div>
              <div className="text-xs text-gray-600 mt-1">重复行数</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{result.dedupRate}%</div>
              <div className="text-xs text-gray-600 mt-1">去重率</div>
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center pt-2">
            处理耗时: {result.timeElapsed.toFixed(0)}ms
          </div>
        </div>
      )}

      {/* 处理日志 */}
      {logMessages.length > 0 && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-3">
          <h3 className="text-lg font-bold">处理日志</h3>
          <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto font-mono text-xs space-y-1">
            {logMessages.map((msg, index) => (
              <div key={index} className="text-gray-700">{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="border border-gray-200 rounded-lg p-6 space-y-3">
        <h3 className="text-lg font-bold">使用说明</h3>
        <div className="text-sm text-gray-700 space-y-2">
          <p><strong>完全重复：</strong>所有列的值都完全相同的行被视为重复</p>
          <p><strong>关键列去重：</strong>只比较选中的列，其他列忽略（如按手机号去重）</p>
          <p><strong>保留策略：</strong>当发现重复时，选择保留第一次还是最后一次出现的数据</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

