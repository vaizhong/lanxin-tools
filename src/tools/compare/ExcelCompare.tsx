import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { Upload, GitCompare, CheckCircle, Plus, Minus, Edit } from 'lucide-react'
import type { FileRole, FileInfo, CompareMode, CompareConfig, RowDiff, CompareResult, CellDiff } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelCompare() {
  const { t } = useTranslation()
  // 状态管理
  const [files, setFiles] = useState<Record<FileRole, FileInfo | null>>({
    old: null,
    new: null
  })
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<CompareResult | null>(null)

  // 对比配置
  const [config, setConfig] = useState<CompareConfig>({
    mode: 'row',
    keyColumn: undefined,
    ignoreColumns: [],
    ignoreCase: true,
    ignoreSpaces: true,
    showUnchanged: false
  })

  const oldFileInputRef = useRef<HTMLInputElement>(null)
  const newFileInputRef = useRef<HTMLInputElement>(null)

  // 添加日志
  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    const prefix = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' }[type]
    setLogMessages(prev => [...prev, `[${timestamp}] ${prefix} ${message}`])
  }

  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, role: FileRole) => {
    const uploadedFile = e.target.files?.[0]
    if (!uploadedFile) return

    addLog(`Reading ${role === 'old' ? 'old' : 'new'} file: ${uploadedFile.name}`, 'info')

    try {
      const data = await uploadedFile.arrayBuffer()
      const workbook = XLSX.read(data, {
        type: 'array',
        cellStyles: true,
        cellDates: true,
      })

      const firstSheet = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[firstSheet]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (jsonData.length === 0) {
        throw new Error('File is empty')
      }

      const headers = jsonData[0].map((h, i) => String(h || `Column ${i + 1}`))
      
      const fileInfo: FileInfo = {
        file: uploadedFile,
        name: uploadedFile.name,
        data: jsonData,
        headers,
        rowCount: jsonData.length - 1,
        colCount: headers.length,
        sheetNames: workbook.SheetNames,
        selectedSheet: firstSheet
      }

      setFiles(prev => ({ ...prev, [role]: fileInfo }))
      
      // 自动设置主键列（第一列）
      if (role === 'old' && !config.keyColumn && headers.length > 0) {
        setConfig(prev => ({ ...prev, keyColumn: headers[0] }))
      }

      addLog(t('ui.common.successReadFile')
        .replace('{type}', role === 'old' ? t('ui.common.oldFile') : t('ui.common.newFile'))
        .replace('{rows}', String(jsonData.length - 1)), 'success')

      // 清空input
      if (role === 'old' && oldFileInputRef.current) {
        oldFileInputRef.current.value = ''
      }
      if (role === 'new' && newFileInputRef.current) {
        newFileInputRef.current.value = ''
      }
    } catch (error) {
      addLog(`✗ File read failed: ${error}`, 'error')
    }
  }

  // 标准化值
  const normalizeValue = (value: any): string => {
    let str = String(value || '')
    if (config.ignoreSpaces) {
      str = str.trim()
    }
    if (config.ignoreCase) {
      str = str.toLowerCase()
    }
    return str
  }

  // 对比两个值是否相等
  const isEqual = (val1: any, val2: any): boolean => {
    return normalizeValue(val1) === normalizeValue(val2)
  }

  // 按行对比（基于主键）
  const compareByRow = (oldData: any[][], newData: any[][], headers: string[]): RowDiff[] => {
    const keyColumnIndex = headers.indexOf(config.keyColumn!)
    if (keyColumnIndex === -1) {
      throw new Error(t('ui.common.keyColumnNotFound'))
    }

    const rowDiffs: RowDiff[] = []
    
    // 构建映射表
    const oldMap = new Map<string, any[]>()
    const newMap = new Map<string, any[]>()

    oldData.forEach((row, index) => {
      if (index === 0) return // 跳过标题行
      const key = normalizeValue(row[keyColumnIndex])
      oldMap.set(key, row)
    })

    newData.forEach((row, index) => {
      if (index === 0) return
      const key = normalizeValue(row[keyColumnIndex])
      newMap.set(key, row)
    })

    // 找出所有唯一键
    const allKeys = new Set([...oldMap.keys(), ...newMap.keys()])

    // 获取需要比较的列索引（排除忽略的列）
    const compareColIndices = headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ header }) => !config.ignoreColumns.includes(header))
      .map(({ index }) => index)

    allKeys.forEach(key => {
      const oldRow = oldMap.get(key)
      const newRow = newMap.get(key)

      if (!oldRow && newRow) {
        // 新增
        rowDiffs.push({
          key,
          type: 'added',
          newRow
        })
      } else if (oldRow && !newRow) {
        // 删除
        rowDiffs.push({
          key,
          type: 'deleted',
          oldRow
        })
      } else if (oldRow && newRow) {
        // 检查是否修改
        const cellDiffs: CellDiff[] = []
        
        compareColIndices.forEach(colIndex => {
          const oldValue = oldRow[colIndex]
          const newValue = newRow[colIndex]
          
          if (!isEqual(oldValue, newValue)) {
            cellDiffs.push({
              column: headers[colIndex],
              oldValue,
              newValue,
              changeType: 'modified'
            })
          }
        })

        if (cellDiffs.length > 0) {
          rowDiffs.push({
            key,
            type: 'modified',
            oldRow,
            newRow,
            cellDiffs
          })
        } else if (config.showUnchanged) {
          rowDiffs.push({
            key,
            type: 'unchanged',
            oldRow,
            newRow
          })
        }
      }
    })

    return rowDiffs
  }

  // 按位置对比
  const compareByPosition = (oldData: any[][], newData: any[][], headers: string[]): RowDiff[] => {
    const rowDiffs: RowDiff[] = []
    const maxRows = Math.max(oldData.length, newData.length)

    // 获取需要比较的列索引
    const compareColIndices = headers
      .map((h, i) => ({ header: h, index: i }))
      .filter(({ header }) => !config.ignoreColumns.includes(header))
      .map(({ index }) => index)

    for (let i = 1; i < maxRows; i++) { // 从1开始跳过标题行
      const oldRow = oldData[i]
      const newRow = newData[i]

      if (!oldRow && newRow) {
        // 新增
        rowDiffs.push({
          key: i,
          type: 'added',
          newRow
        })
      } else if (oldRow && !newRow) {
        // 删除
        rowDiffs.push({
          key: i,
          type: 'deleted',
          oldRow
        })
      } else if (oldRow && newRow) {
        // 检查修改
        const cellDiffs: CellDiff[] = []

        compareColIndices.forEach(colIndex => {
          const oldValue = oldRow[colIndex]
          const newValue = newRow[colIndex]

          if (!isEqual(oldValue, newValue)) {
            cellDiffs.push({
              column: headers[colIndex],
              oldValue,
              newValue,
              changeType: 'modified'
            })
          }
        })

        if (cellDiffs.length > 0) {
          rowDiffs.push({
            key: i,
            type: 'modified',
            oldRow,
            newRow,
            cellDiffs
          })
        } else if (config.showUnchanged) {
          rowDiffs.push({
            key: i,
            type: 'unchanged',
            oldRow,
            newRow
          })
        }
      }
    }

    return rowDiffs
  }

  // 开始对比
  const handleCompare = async () => {
    if (!files.old || !files.new) {
      addLog('Please upload two files', 'warning')
      return
    }

    if (config.mode === 'row' && !config.keyColumn) {
      addLog('Please select key column', 'warning')
      return
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`Starting comparison, mode: ${config.mode === 'row' ? 'Row-based' : 'Position-based'}`, 'info')

    const startTime = performance.now()

    try {
      // 检查表头是否一致
      const oldHeaders = files.old.headers
      const newHeaders = files.new.headers

      if (oldHeaders.length !== newHeaders.length || 
          !oldHeaders.every((h, i) => h === newHeaders[i])) {
        addLog('⚠️ 两个文件的表头不一致，可能影响对比结果', 'warning')
      }

      // 执行对比
      const rowDiffs = config.mode === 'row'
        ? compareByRow(files.old.data, files.new.data, oldHeaders)
        : compareByPosition(files.old.data, files.new.data, oldHeaders)

      // 统计结果
      const addedRows = rowDiffs.filter(d => d.type === 'added').length
      const deletedRows = rowDiffs.filter(d => d.type === 'deleted').length
      const modifiedRows = rowDiffs.filter(d => d.type === 'modified').length
      const unchangedRows = rowDiffs.filter(d => d.type === 'unchanged').length
      const totalChanges = addedRows + deletedRows + modifiedRows
      const changeRate = ((totalChanges / (files.old.rowCount + files.new.rowCount - unchangedRows)) * 100).toFixed(2)

      const compareResult: CompareResult = {
        totalOldRows: files.old.rowCount,
        totalNewRows: files.new.rowCount,
        addedRows,
        deletedRows,
        modifiedRows,
        unchangedRows,
        totalChanges,
        changeRate: parseFloat(changeRate),
        rowDiffs,
        timeElapsed: performance.now() - startTime
      }

      setResult(compareResult)

      addLog(`✓ Comparison completed!`, 'success')
      addLog(`  - Added: ${addedRows} rows`, 'info')
      addLog(`  - Deleted: ${deletedRows} rows`, 'info')
      addLog(`  - Modified: ${modifiedRows} rows`, 'info')
      addLog(`  - Unchanged: ${unchangedRows} rows`, 'info')
      addLog(`  - Change rate: ${changeRate}%`, 'info')
      addLog(`  - Time elapsed: ${compareResult.timeElapsed.toFixed(0)}ms`, 'info')

      // 生成对比报告
      await generateReport(compareResult, oldHeaders)

    } catch (error) {
      addLog(`✗ Comparison failed: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成对比报告
  const generateReport = async (result: CompareResult, headers: string[]) => {
    addLog('Generating comparison report...', 'info')

    const zip = new JSZip()

    // 1. 汇总报告
    const summaryData = [
      ['Comparison Report', ''],
      ['Old File', files.old!.name],
      ['New File', files.new!.name],
      ['Comparison Time', new Date().toLocaleString()],
      ['', ''],
      ['Statistics', ''],
      ['Old File Rows', result.totalOldRows],
      ['New File Rows', result.totalNewRows],
      ['Added Rows', result.addedRows],
      ['Deleted Rows', result.deletedRows],
      ['Modified Rows', result.modifiedRows],
      ['Unchanged Rows', result.unchangedRows],
      ['Total Changes', result.totalChanges],
      ['Change Rate', `${result.changeRate}%`],
      ['', ''],
      ['Comparison Config', ''],
      ['Comparison Mode', config.mode === 'row' ? 'Row-based' : 'Position-based'],
      ['Key Column', config.keyColumn || 'None'],
      ['Ignored Columns', config.ignoreColumns.join(', ') || 'None'],
      ['Ignore Case', config.ignoreCase ? 'Yes' : 'No'],
      ['Ignore Spaces', config.ignoreSpaces ? 'Yes' : 'No'],
    ]

    const summaryWorkbook = XLSX.utils.book_new()
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
    XLSX.utils.book_append_sheet(summaryWorkbook, summarySheet, 'Summary')
    const summaryWbout = XLSX.write(summaryWorkbook, { bookType: 'xlsx', type: 'array' })
    zip.file('01_comparison_summary.xlsx', summaryWbout)

    // 2. 新增数据
    if (result.addedRows > 0) {
      const addedData = [
        headers,
        ...result.rowDiffs
          .filter(d => d.type === 'added')
          .map(d => d.newRow!)
      ]
      const addedWorkbook = XLSX.utils.book_new()
      const addedSheet = XLSX.utils.aoa_to_sheet(addedData)
      XLSX.utils.book_append_sheet(addedWorkbook, addedSheet, 'Added Data')
      const addedWbout = XLSX.write(addedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('02_added_data.xlsx', addedWbout)
    }

    // 3. 删除数据
    if (result.deletedRows > 0) {
      const deletedData = [
        headers,
        ...result.rowDiffs
          .filter(d => d.type === 'deleted')
          .map(d => d.oldRow!)
      ]
      const deletedWorkbook = XLSX.utils.book_new()
      const deletedSheet = XLSX.utils.aoa_to_sheet(deletedData)
      XLSX.utils.book_append_sheet(deletedWorkbook, deletedSheet, 'Deleted Data')
      const deletedWbout = XLSX.write(deletedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('03_deleted_data.xlsx', deletedWbout)
    }

    // 4. 修改详情
    if (result.modifiedRows > 0) {
      const modifiedData: any[][] = [
        ['Key', 'Column', 'Old Value', 'New Value']
      ]

      result.rowDiffs
        .filter(d => d.type === 'modified')
        .forEach(diff => {
          diff.cellDiffs?.forEach(cellDiff => {
            modifiedData.push([
              diff.key,
              cellDiff.column,
              cellDiff.oldValue,
              cellDiff.newValue
            ])
          })
        })

      const modifiedWorkbook = XLSX.utils.book_new()
      const modifiedSheet = XLSX.utils.aoa_to_sheet(modifiedData)
      XLSX.utils.book_append_sheet(modifiedWorkbook, modifiedSheet, 'Modified Details')
      const modifiedWbout = XLSX.write(modifiedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('04_modified_details.xlsx', modifiedWbout)
    }

    // 5. 完整对比（带标记）
    const fullCompareData: any[][] = [
      ['Difference Type', ...headers]
    ]

    result.rowDiffs.forEach(diff => {
      const typeLabel = {
        added: 'Added',
        deleted: 'Deleted',
        modified: 'Modified',
        unchanged: 'Unchanged'
      }[diff.type]

      if (diff.type === 'deleted') {
        fullCompareData.push([typeLabel, ...diff.oldRow!])
      } else {
        fullCompareData.push([typeLabel, ...diff.newRow!])
      }
    })

    const fullWorkbook = XLSX.utils.book_new()
    const fullSheet = XLSX.utils.aoa_to_sheet(fullCompareData)
    XLSX.utils.book_append_sheet(fullWorkbook, fullSheet, t('ui.common.completeComparison'))
    const fullWbout = XLSX.write(fullWorkbook, { bookType: 'xlsx', type: 'array' })
    zip.file(`05_${t('ui.common.completeComparison')}.xlsx`, fullWbout)

    // 打包下载
    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `comparison_report_${new Date().getTime()}.zip`
    a.click()
    URL.revokeObjectURL(url)

    addLog(`✓ 对比报告已下载`, 'success')
  }

  // 切换忽略列
  const toggleIgnoreColumn = (column: string) => {
    setConfig(prev => ({
      ...prev,
      ignoreColumns: prev.ignoreColumns.includes(column)
        ? prev.ignoreColumns.filter(c => c !== column)
        : [...prev.ignoreColumns, column]
    }))
  }

  const allHeaders = files.old?.headers || files.new?.headers || []

  return (
    <div className="space-y-8">
      {/* 文件上传区域 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 旧文件 */}
        <div>
          <h3 className="text-lg font-bold mb-3">Old Version File</h3>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-black transition-colors">
            <input
              ref={oldFileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleFileUpload(e, 'old')}
              className="hidden"
              id="old-file-upload"
            />
            <label htmlFor="old-file-upload" className="cursor-pointer">
              <Upload className="mx-auto mb-3 text-gray-400" size={36} strokeWidth={1.5} />
              <p className="text-sm font-medium mb-1">Click to upload old file</p>
              <p className="text-xs text-gray-500">Support .xlsx and .xls</p>
            </label>
          </div>
          {files.old && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium truncate">{files.old.name}</p>
              <p className="text-xs text-gray-600 mt-1">
                {files.old.rowCount} rows × {files.old.colCount} columns
              </p>
            </div>
          )}
        </div>

        {/* 新文件 */}
        <div>
          <h3 className="text-lg font-bold mb-3">New Version File</h3>
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-black transition-colors">
            <input
              ref={newFileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={(e) => handleFileUpload(e, 'new')}
              className="hidden"
              id="new-file-upload"
            />
            <label htmlFor="new-file-upload" className="cursor-pointer">
              <Upload className="mx-auto mb-3 text-gray-400" size={36} strokeWidth={1.5} />
              <p className="text-sm font-medium mb-1">{t('ui.common.clickToUploadNewFile')}</p>
              <p className="text-xs text-gray-500">支持 .xlsx 和 .xls</p>
            </label>
          </div>
          {files.new && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium truncate">{files.new.name}</p>
              <p className="text-xs text-gray-600 mt-1">
                {files.new.rowCount} rows × {files.new.colCount} columns
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 对比配置 */}
      {files.old && files.new && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">{t('ui.common.compareSettings')}</h3>

          {/* 对比模式 */}
          <div>
            <label className="block text-sm font-medium mb-3">Comparison Mode</label>
            <div className="grid grid-cols-2 gap-3">
              <label className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-all ${
                config.mode === 'row'
                  ? 'border-black bg-gray-50'
                  : 'border-gray-200 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  name="mode"
                  value="row"
                  checked={config.mode === 'row'}
                  onChange={(e) => setConfig(prev => ({ ...prev, mode: e.target.value as CompareMode }))}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">Row-based (Recommended)</div>
                  <div className="text-xs text-gray-600 mt-1">
                    Match by key column, suitable for data that may be out of order
                  </div>
                </div>
              </label>

              <label className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-all ${
                config.mode === 'position'
                  ? 'border-black bg-gray-50'
                  : 'border-gray-200 hover:border-gray-400'
              }`}>
                <input
                  type="radio"
                  name="mode"
                  value="position"
                  checked={config.mode === 'position'}
                  onChange={(e) => setConfig(prev => ({ ...prev, mode: e.target.value as CompareMode }))}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">Position-based</div>
                  <div className="text-xs text-gray-600 mt-1">
                    Compare row by row and column by column, suitable for fixed data order
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* 主键列选择 */}
          {config.mode === 'row' && (
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.keyColumnForMatching')}</label>
              <select
                value={config.keyColumn || ''}
                onChange={(e) => setConfig(prev => ({ ...prev, keyColumn: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
              >
                <option value="">{t('ui.common.selectKeyColumn')}</option>
                {allHeaders.map(header => (
                  <option key={header} value={header}>{header}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {t('ui.common.usuallySelectId')}
              </p>
            </div>
          )}

          {/* 忽略列 */}
          {allHeaders.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-3">
                {t('ui.common.ignoreColumns')} ({config.ignoreColumns.length} / {allHeaders.length})
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 border border-gray-200 rounded-lg">
                {allHeaders.map(header => (
                  <label
                    key={header}
                    className={`flex items-center space-x-2 p-2 rounded cursor-pointer transition-colors ${
                      config.ignoreColumns.includes(header)
                        ? 'bg-black text-white'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={config.ignoreColumns.includes(header)}
                      onChange={() => toggleIgnoreColumn(header)}
                      className="rounded"
                    />
                    <span className="text-sm truncate">{header}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 其他选项 */}
          <div className="space-y-3 pt-4 border-t border-gray-200">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="ignoreCase"
                checked={config.ignoreCase}
                onChange={(e) => setConfig(prev => ({ ...prev, ignoreCase: e.target.checked }))}
              />
              <label htmlFor="ignoreCase" className="text-sm">{t('ui.common.ignoreCase')}</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="ignoreSpaces"
                checked={config.ignoreSpaces}
                onChange={(e) => setConfig(prev => ({ ...prev, ignoreSpaces: e.target.checked }))}
              />
              <label htmlFor="ignoreSpaces" className="text-sm">{t('ui.common.ignoreSpaces')}</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showUnchanged"
                checked={config.showUnchanged}
                onChange={(e) => setConfig(prev => ({ ...prev, showUnchanged: e.target.checked }))}
              />
              <label htmlFor="showUnchanged" className="text-sm">{t('ui.common.includeUnchangedRows')}</label>
            </div>
          </div>

          {/* 开始对比按钮 */}
          <div className="pt-4">
            <button
              onClick={handleCompare}
              disabled={isProcessing || !files.old || !files.new || (config.mode === 'row' && !config.keyColumn)}
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <GitCompare size={20} strokeWidth={1.5} />
              <span>{isProcessing ? t('ui.common.comparing') : t('ui.common.startCompare')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 对比结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">{t('ui.common.compareResult')}</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          {/* 统计卡片 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-green-200 bg-green-50 rounded-lg p-4 text-center">
              <Plus size={20} className="mx-auto mb-2 text-green-600" />
              <div className="text-2xl font-bold text-green-600">{result.addedRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.addedRows')}</div>
            </div>

            <div className="border border-red-200 bg-red-50 rounded-lg p-4 text-center">
              <Minus size={20} className="mx-auto mb-2 text-red-600" />
              <div className="text-2xl font-bold text-red-600">{result.deletedRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.deletedRows')}</div>
            </div>

            <div className="border border-blue-200 bg-blue-50 rounded-lg p-4 text-center">
              <Edit size={20} className="mx-auto mb-2 text-blue-600" />
              <div className="text-2xl font-bold text-blue-600">{result.modifiedRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.modifiedRows')}</div>
            </div>

            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <CheckCircle size={20} className="mx-auto mb-2 text-gray-600" />
              <div className="text-2xl font-bold text-gray-900">{result.changeRate}%</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.changeRate')}</div>
            </div>
          </div>

          {/* 详细统计 */}
          <div className="border-t border-gray-200 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">{t('ui.common.oldFileRows')}:</span>
                <span className="ml-2 font-medium">{result.totalOldRows}</span>
              </div>
              <div>
                <span className="text-gray-600">{t('ui.common.newFileRows')}:</span>
                <span className="ml-2 font-medium">{result.totalNewRows}</span>
              </div>
              <div>
                <span className="text-gray-600">{t('ui.common.totalChanges')}:</span>
                <span className="ml-2 font-medium">{result.totalChanges}</span>
              </div>
              <div>
                <span className="text-gray-600">{t('ui.common.unchangedRows')}:</span>
                <span className="ml-2 font-medium">{result.unchangedRows}</span>
              </div>
              <div>
                <span className="text-gray-600">{t('ui.common.processingTime')}:</span>
                <span className="ml-2 font-medium">{result.timeElapsed.toFixed(0)}ms</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center pt-2">
            ✓ {t('ui.common.compareReportGenerated')}
          </div>
        </div>
      )}

      {/* 处理日志 */}
      {logMessages.length > 0 && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-3">
          <h3 className="text-lg font-bold">{t('ui.common.processingLog')}</h3>
          <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto font-mono text-xs space-y-1">
            {logMessages.map((msg, index) => (
              <div key={index} className="text-gray-700">{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="border border-gray-200 rounded-lg p-6 space-y-3">
        <h3 className="text-lg font-bold">{t('ui.common.instructions')}</h3>
        <div className="text-sm text-gray-700 space-y-2">
          <p><strong>{t('ui.common.rowCompare')}</strong></p>
          <p><strong>{t('ui.common.positionCompare')}</strong></p>
          <p><strong>{t('ui.common.keyColumn')}</strong></p>
          <p><strong>{t('ui.common.ignoreColumn')}</strong></p>
          <p><strong>{t('ui.common.compareReport')}</strong></p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ {t('ui.common.allProcessingDoneLocally')}
          </p>
        </div>
      </div>
    </div>
  )
}

