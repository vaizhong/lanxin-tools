import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { Upload, GitCompare, CheckCircle, Plus, Minus, Edit } from 'lucide-react'
import type { FileRole, FileInfo, CompareMode, CompareConfig, RowDiff, CompareResult, CellDiff } from './types'

export default function ExcelCompare() {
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

    addLog(`开始读取${role === 'old' ? '旧' : '新'}文件: ${uploadedFile.name}`, 'info')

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
        throw new Error('文件为空')
      }

      const headers = jsonData[0].map((h, i) => String(h || `列${i + 1}`))
      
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

      addLog(`✓ 成功读取${role === 'old' ? '旧' : '新'}文件，${jsonData.length - 1} 行数据`, 'success')

      // 清空input
      if (role === 'old' && oldFileInputRef.current) {
        oldFileInputRef.current.value = ''
      }
      if (role === 'new' && newFileInputRef.current) {
        newFileInputRef.current.value = ''
      }
    } catch (error) {
      addLog(`✗ 读取文件失败: ${error}`, 'error')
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
      throw new Error('未找到主键列')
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
      addLog('请上传两个文件', 'warning')
      return
    }

    if (config.mode === 'row' && !config.keyColumn) {
      addLog('请选择主键列', 'warning')
      return
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`开始对比，模式: ${config.mode === 'row' ? '按行对比' : '按位置对比'}`, 'info')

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

      addLog(`✓ 对比完成！`, 'success')
      addLog(`  - 新增: ${addedRows} 行`, 'info')
      addLog(`  - 删除: ${deletedRows} 行`, 'info')
      addLog(`  - 修改: ${modifiedRows} 行`, 'info')
      addLog(`  - 未变化: ${unchangedRows} 行`, 'info')
      addLog(`  - 变化率: ${changeRate}%`, 'info')
      addLog(`  - 耗时: ${compareResult.timeElapsed.toFixed(0)}ms`, 'info')

      // 生成对比报告
      await generateReport(compareResult, oldHeaders)

    } catch (error) {
      addLog(`✗ 对比失败: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成对比报告
  const generateReport = async (result: CompareResult, headers: string[]) => {
    addLog('正在生成对比报告...', 'info')

    const zip = new JSZip()

    // 1. 汇总报告
    const summaryData = [
      ['对比报告', ''],
      ['旧文件', files.old!.name],
      ['新文件', files.new!.name],
      ['对比时间', new Date().toLocaleString()],
      ['', ''],
      ['统计信息', ''],
      ['旧文件行数', result.totalOldRows],
      ['新文件行数', result.totalNewRows],
      ['新增行数', result.addedRows],
      ['删除行数', result.deletedRows],
      ['修改行数', result.modifiedRows],
      ['未变化行数', result.unchangedRows],
      ['总变化数', result.totalChanges],
      ['变化率', `${result.changeRate}%`],
      ['', ''],
      ['对比配置', ''],
      ['对比模式', config.mode === 'row' ? '按行对比' : '按位置对比'],
      ['主键列', config.keyColumn || '无'],
      ['忽略列', config.ignoreColumns.join(', ') || '无'],
      ['忽略大小写', config.ignoreCase ? '是' : '否'],
      ['忽略空格', config.ignoreSpaces ? '是' : '否'],
    ]

    const summaryWorkbook = XLSX.utils.book_new()
    const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
    XLSX.utils.book_append_sheet(summaryWorkbook, summarySheet, '汇总')
    const summaryWbout = XLSX.write(summaryWorkbook, { bookType: 'xlsx', type: 'array' })
    zip.file('01_对比汇总.xlsx', summaryWbout)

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
      XLSX.utils.book_append_sheet(addedWorkbook, addedSheet, '新增数据')
      const addedWbout = XLSX.write(addedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('02_新增数据.xlsx', addedWbout)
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
      XLSX.utils.book_append_sheet(deletedWorkbook, deletedSheet, '删除数据')
      const deletedWbout = XLSX.write(deletedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('03_删除数据.xlsx', deletedWbout)
    }

    // 4. 修改详情
    if (result.modifiedRows > 0) {
      const modifiedData: any[][] = [
        ['主键', '列名', '旧值', '新值']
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
      XLSX.utils.book_append_sheet(modifiedWorkbook, modifiedSheet, '修改详情')
      const modifiedWbout = XLSX.write(modifiedWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('04_修改详情.xlsx', modifiedWbout)
    }

    // 5. 完整对比（带标记）
    const fullCompareData: any[][] = [
      ['差异类型', ...headers]
    ]

    result.rowDiffs.forEach(diff => {
      const typeLabel = {
        added: '新增',
        deleted: '删除',
        modified: '修改',
        unchanged: '未变化'
      }[diff.type]

      if (diff.type === 'deleted') {
        fullCompareData.push([typeLabel, ...diff.oldRow!])
      } else {
        fullCompareData.push([typeLabel, ...diff.newRow!])
      }
    })

    const fullWorkbook = XLSX.utils.book_new()
    const fullSheet = XLSX.utils.aoa_to_sheet(fullCompareData)
    XLSX.utils.book_append_sheet(fullWorkbook, fullSheet, '完整对比')
    const fullWbout = XLSX.write(fullWorkbook, { bookType: 'xlsx', type: 'array' })
    zip.file('05_完整对比.xlsx', fullWbout)

    // 打包下载
    const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
    const url = URL.createObjectURL(zipBlob)
    const a = document.createElement('a')
    a.href = url
    a.download = `对比报告_${new Date().getTime()}.zip`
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
          <h3 className="text-lg font-bold mb-3">旧版本文件</h3>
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
              <p className="text-sm font-medium mb-1">点击上传旧文件</p>
              <p className="text-xs text-gray-500">支持 .xlsx 和 .xls</p>
            </label>
          </div>
          {files.old && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium truncate">{files.old.name}</p>
              <p className="text-xs text-gray-600 mt-1">
                {files.old.rowCount} 行 × {files.old.colCount} 列
              </p>
            </div>
          )}
        </div>

        {/* 新文件 */}
        <div>
          <h3 className="text-lg font-bold mb-3">新版本文件</h3>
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
              <p className="text-sm font-medium mb-1">点击上传新文件</p>
              <p className="text-xs text-gray-500">支持 .xlsx 和 .xls</p>
            </label>
          </div>
          {files.new && (
            <div className="mt-3 p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-medium truncate">{files.new.name}</p>
              <p className="text-xs text-gray-600 mt-1">
                {files.new.rowCount} 行 × {files.new.colCount} 列
              </p>
            </div>
          )}
        </div>
      </div>

      {/* 对比配置 */}
      {files.old && files.new && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">对比设置</h3>

          {/* 对比模式 */}
          <div>
            <label className="block text-sm font-medium mb-3">对比模式</label>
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
                  <div className="font-medium text-sm">按行对比（推荐）</div>
                  <div className="text-xs text-gray-600 mt-1">
                    根据主键列匹配，适合数据可能乱序的情况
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
                  <div className="font-medium text-sm">按位置对比</div>
                  <div className="text-xs text-gray-600 mt-1">
                    逐行逐列对比，适合数据顺序固定的情况
                  </div>
                </div>
              </label>
            </div>
          </div>

          {/* 主键列选择 */}
          {config.mode === 'row' && (
            <div>
              <label className="block text-sm font-medium mb-2">主键列（用于匹配行）</label>
              <select
                value={config.keyColumn || ''}
                onChange={(e) => setConfig(prev => ({ ...prev, keyColumn: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
              >
                <option value="">请选择主键列</option>
                {allHeaders.map(header => (
                  <option key={header} value={header}>{header}</option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                通常选择ID、编号等唯一标识列
              </p>
            </div>
          )}

          {/* 忽略列 */}
          {allHeaders.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-3">
                忽略的列（不参与对比）({config.ignoreColumns.length} / {allHeaders.length})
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
              <label htmlFor="ignoreCase" className="text-sm">忽略大小写（ABC = abc）</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="ignoreSpaces"
                checked={config.ignoreSpaces}
                onChange={(e) => setConfig(prev => ({ ...prev, ignoreSpaces: e.target.checked }))}
              />
              <label htmlFor="ignoreSpaces" className="text-sm">忽略前后空格</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="showUnchanged"
                checked={config.showUnchanged}
                onChange={(e) => setConfig(prev => ({ ...prev, showUnchanged: e.target.checked }))}
              />
              <label htmlFor="showUnchanged" className="text-sm">在报告中包含未变化的行</label>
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
              <span>{isProcessing ? '对比中...' : '开始对比'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 对比结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">对比结果</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          {/* 统计卡片 */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-green-200 bg-green-50 rounded-lg p-4 text-center">
              <Plus size={20} className="mx-auto mb-2 text-green-600" />
              <div className="text-2xl font-bold text-green-600">{result.addedRows}</div>
              <div className="text-xs text-gray-600 mt-1">新增行</div>
            </div>

            <div className="border border-red-200 bg-red-50 rounded-lg p-4 text-center">
              <Minus size={20} className="mx-auto mb-2 text-red-600" />
              <div className="text-2xl font-bold text-red-600">{result.deletedRows}</div>
              <div className="text-xs text-gray-600 mt-1">删除行</div>
            </div>

            <div className="border border-blue-200 bg-blue-50 rounded-lg p-4 text-center">
              <Edit size={20} className="mx-auto mb-2 text-blue-600" />
              <div className="text-2xl font-bold text-blue-600">{result.modifiedRows}</div>
              <div className="text-xs text-gray-600 mt-1">修改行</div>
            </div>

            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <CheckCircle size={20} className="mx-auto mb-2 text-gray-600" />
              <div className="text-2xl font-bold text-gray-900">{result.changeRate}%</div>
              <div className="text-xs text-gray-600 mt-1">变化率</div>
            </div>
          </div>

          {/* 详细统计 */}
          <div className="border-t border-gray-200 pt-4">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">旧文件行数:</span>
                <span className="ml-2 font-medium">{result.totalOldRows}</span>
              </div>
              <div>
                <span className="text-gray-600">新文件行数:</span>
                <span className="ml-2 font-medium">{result.totalNewRows}</span>
              </div>
              <div>
                <span className="text-gray-600">总变化数:</span>
                <span className="ml-2 font-medium">{result.totalChanges}</span>
              </div>
              <div>
                <span className="text-gray-600">未变化行:</span>
                <span className="ml-2 font-medium">{result.unchangedRows}</span>
              </div>
              <div>
                <span className="text-gray-600">处理耗时:</span>
                <span className="ml-2 font-medium">{result.timeElapsed.toFixed(0)}ms</span>
              </div>
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center pt-2">
            ✓ 已生成详细对比报告并下载（包含5个Excel文件）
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
          <p><strong>按行对比：</strong>根据主键列匹配行，适合数据可能乱序的场景（推荐）</p>
          <p><strong>按位置对比：</strong>逐行逐列对比，适合数据顺序固定的场景</p>
          <p><strong>主键列：</strong>通常选择ID、编号等唯一标识列，用于匹配新旧版本的同一条数据</p>
          <p><strong>忽略列：</strong>如"更新时间"等不需要对比的列，可以勾选忽略</p>
          <p><strong>对比报告：</strong>包含汇总、新增、删除、修改详情、完整对比5个Excel文件</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

