import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { Upload, LayoutGrid, Plus, X, CheckCircle } from 'lucide-react'
import type { CategoryMode, OutputMode, RangeRule, CategoryConfig, CategoryResult, CategoryInfo } from './types'

export default function ExcelCategorizer() {
  // 状态管理
  const [file, setFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<any[][] | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sheetNames, setSheetNames] = useState<string[]>([])
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<CategoryResult | null>(null)

  // 分类配置
  const [config, setConfig] = useState<CategoryConfig>({
    mode: 'single',
    columns: [],
    rangeColumn: undefined,
    rangeRules: [],
    customRules: [],
    outputMode: 'sheets',
    includeUncategorized: true,
    generateSummary: true
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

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
    addLog(`开始读取文件: ${uploadedFile.name}`, 'info')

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
        throw new Error('文件为空')
      }

      setFileData(jsonData)
      setHeaders(jsonData[0].map((h, i) => String(h || `列${i + 1}`)))

      // 默认选择第一列
      if (jsonData[0].length > 0) {
        setConfig(prev => ({ ...prev, columns: [jsonData[0][0]] }))
      }

      addLog(`✓ 成功读取文件，${jsonData.length - 1} 行数据`, 'success')

      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      addLog(`✗ 读取文件失败: ${error}`, 'error')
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
      setHeaders(jsonData[0].map((h, i) => String(h || `列${i + 1}`)))

      addLog(`切换到工作表: ${sheetName}，${jsonData.length - 1} 行数据`, 'info')
    } catch (error) {
      addLog(`切换工作表失败: ${error}`, 'error')
    }
  }

  // 切换列选择
  const toggleColumn = (column: string) => {
    setConfig(prev => ({
      ...prev,
      columns: prev.columns.includes(column)
        ? prev.columns.filter(c => c !== column)
        : [...prev.columns, column]
    }))
    // 配置变化，清空旧结果
    setResult(null)
  }

  // 添加区间规则
  const addRangeRule = () => {
    const newRule: RangeRule = {
      id: Date.now().toString(),
      name: `区间${config.rangeRules.length + 1}`,
      min: 0,
      max: 100,
      includeMin: true,
      includeMax: false
    }
    setConfig(prev => ({
      ...prev,
      rangeRules: [...prev.rangeRules, newRule]
    }))
    // 配置变化，清空旧结果
    setResult(null)
  }

  // 删除区间规则
  const removeRangeRule = (id: string) => {
    setConfig(prev => ({
      ...prev,
      rangeRules: prev.rangeRules.filter(r => r.id !== id)
    }))
    // 配置变化，清空旧结果
    setResult(null)
  }

  // 更新区间规则
  const updateRangeRule = (id: string, updates: Partial<RangeRule>) => {
    setConfig(prev => ({
      ...prev,
      rangeRules: prev.rangeRules.map(r => 
        r.id === id ? { ...r, ...updates } : r
      )
    }))
    // 配置变化，清空旧结果
    setResult(null)
  }

  // 生成分类key
  const generateCategoryKey = (row: any[], mode: CategoryMode): string => {
    if (mode === 'single' || mode === 'multiple') {
      const values = config.columns.map(col => {
        const index = headers.indexOf(col)
        return String(row[index] || '')
      })
      return values.join(' - ')
    } else if (mode === 'range') {
      const index = headers.indexOf(config.rangeColumn!)
      const value = Number(row[index])
      
      for (const rule of config.rangeRules) {
        const minCheck = rule.includeMin ? value >= rule.min : value > rule.min
        const maxCheck = rule.includeMax ? value <= rule.max : value < rule.max
        if (minCheck && maxCheck) {
          return rule.name
        }
      }
      return '未分类'
    } else {
      // custom模式
      return '自定义'
    }
  }

  // 开始分类
  const handleCategorize = async () => {
    if (!fileData || !file) {
      addLog('请先上传文件', 'warning')
      return
    }

    if (config.mode === 'single' || config.mode === 'multiple') {
      if (config.columns.length === 0) {
        addLog('请至少选择一个分类列', 'warning')
        return
      }
    } else if (config.mode === 'range') {
      if (!config.rangeColumn) {
        addLog('请选择数值列', 'warning')
        return
      }
      if (config.rangeRules.length === 0) {
        addLog('请至少添加一个区间规则', 'warning')
        return
      }
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`开始分类，模式: ${getModeLabel(config.mode)}`, 'info')

    const startTime = performance.now()

    try {
      const headerRow = fileData[0]
      const dataRows = fileData.slice(1)
      const totalRows = dataRows.length

      addLog(`原始数据: ${totalRows} 行`, 'info')

      // 分类数据
      const categoryMap = new Map<string, any[][]>()

      dataRows.forEach(row => {
        const key = generateCategoryKey(row, config.mode)
        if (!categoryMap.has(key)) {
          categoryMap.set(key, [])
        }
        categoryMap.get(key)!.push(row)
      })

      // 统计结果
      const categories: CategoryInfo[] = []
      let categorizedRows = 0

      categoryMap.forEach((rows, name) => {
        if (name !== '未分类' || config.includeUncategorized) {
          categories.push({
            name,
            count: rows.length,
            percentage: (rows.length / totalRows) * 100,
            data: rows
          })
          if (name !== '未分类') {
            categorizedRows += rows.length
          }
        }
      })

      // 排序（按数量降序）
      categories.sort((a, b) => b.count - a.count)

      const uncategorizedRows = totalRows - categorizedRows
      const timeElapsed = performance.now() - startTime

      const categoryResult: CategoryResult = {
        totalRows,
        categorizedRows,
        uncategorizedRows,
        categoryCount: categories.filter(c => c.name !== '未分类').length,
        categories,
        timeElapsed
      }

      setResult(categoryResult)

      addLog(`✓ 分类完成！`, 'success')
      addLog(`  - 总行数: ${totalRows}`, 'info')
      addLog(`  - 分类数: ${categoryResult.categoryCount}`, 'info')
      addLog(`  - 已分类: ${categorizedRows} 行`, 'info')
      addLog(`  - 未分类: ${uncategorizedRows} 行`, 'info')
      addLog(`  - 耗时: ${timeElapsed.toFixed(0)}ms`, 'info')

      // 生成文件
      await generateFiles(headerRow, categories)

    } catch (error) {
      addLog(`✗ 分类失败: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成文件
  const generateFiles = async (headerRow: any[], categories: CategoryInfo[]) => {
    const baseName = file!.name.replace(/\.[^.]+$/, '')

    if (config.outputMode === 'sheets' || config.outputMode === 'both') {
      // 单文件多Sheet
      addLog('生成单文件多Sheet...', 'info')
      const workbook = XLSX.utils.book_new()

      categories.forEach(category => {
        const sheetData = [headerRow, ...category.data]
        const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
        // Sheet名称最多31个字符
        const sheetName = category.name.substring(0, 31)
        XLSX.utils.book_append_sheet(workbook, worksheet, sheetName)
      })

      // 汇总表
      if (config.generateSummary) {
        const summaryData = [
          ['分类名称', '数据行数', '占比'],
          ...categories.map(c => [c.name, c.count, `${c.percentage.toFixed(2)}%`])
        ]
        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
        XLSX.utils.book_append_sheet(workbook, summarySheet, '汇总')
      }

      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
      const blob = new Blob([wbout], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      })

      if (config.outputMode === 'sheets') {
        // 只生成单文件
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${baseName}_分类结果.xlsx`
        a.click()
        URL.revokeObjectURL(url)
        addLog(`✓ 文件已下载: ${baseName}_分类结果.xlsx`, 'success')
      } else {
        // both模式，添加到ZIP
        const zip = new JSZip()
        zip.file(`${baseName}_分类结果_多Sheet.xlsx`, blob)

        // 多文件
        await addMultipleFilesToZip(zip, baseName, headerRow, categories)

        const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
        const url = URL.createObjectURL(zipBlob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${baseName}_分类结果.zip`
        a.click()
        URL.revokeObjectURL(url)
        addLog(`✓ 文件已打包下载: ${baseName}_分类结果.zip`, 'success')
      }
    } else if (config.outputMode === 'files') {
      // 多文件ZIP
      addLog('生成多个独立文件...', 'info')
      const zip = new JSZip()
      await addMultipleFilesToZip(zip, baseName, headerRow, categories)

      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })
      const url = URL.createObjectURL(zipBlob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${baseName}_分类结果.zip`
      a.click()
      URL.revokeObjectURL(url)
      addLog(`✓ 文件已打包下载: ${baseName}_分类结果.zip`, 'success')
    }
  }

  // 添加多个文件到ZIP
  const addMultipleFilesToZip = async (zip: JSZip, _baseName: string, headerRow: any[], categories: CategoryInfo[]) => {
    categories.forEach((category, index) => {
      const workbook = XLSX.utils.book_new()
      const sheetData = [headerRow, ...category.data]
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
      XLSX.utils.book_append_sheet(workbook, worksheet, category.name.substring(0, 31))

      const wbout = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' })
      const fileName = `${String(index + 1).padStart(2, '0')}_${category.name}.xlsx`
      zip.file(fileName, wbout)
    })

    // 汇总表
    if (config.generateSummary) {
      const summaryData = [
        ['分类名称', '数据行数', '占比'],
        ...categories.map(c => [c.name, c.count, `${c.percentage.toFixed(2)}%`])
      ]
      const summaryWorkbook = XLSX.utils.book_new()
      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData)
      XLSX.utils.book_append_sheet(summaryWorkbook, summarySheet, '汇总')
      const summaryWbout = XLSX.write(summaryWorkbook, { bookType: 'xlsx', type: 'array' })
      zip.file('00_汇总统计.xlsx', summaryWbout)
    }
  }

  const getModeLabel = (mode: CategoryMode): string => {
    return {
      single: '按单列值分类',
      multiple: '按多列组合分类',
      range: '按数值区间分类',
      custom: '自定义规则分类'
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

      {/* 分类配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">分类设置</h3>

          {/* 分类模式 */}
          <div>
            <label className="block text-sm font-medium mb-3">分类模式</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['single', 'multiple', 'range'] as CategoryMode[]).map(mode => (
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
                    name="mode"
                    value={mode}
                    checked={config.mode === mode}
                    onChange={(e) => setConfig(prev => ({ ...prev, mode: e.target.value as CategoryMode }))}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <div className="font-medium text-sm">{getModeLabel(mode)}</div>
                    <div className="text-xs text-gray-600 mt-1">
                      {mode === 'single' && '按单个列的值进行分类'}
                      {mode === 'multiple' && '按多个列的值组合分类'}
                      {mode === 'range' && '按数值范围区间分类'}
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* 列选择（single/multiple模式） */}
          {(config.mode === 'single' || config.mode === 'multiple') && (
            <div>
              <label className="block text-sm font-medium mb-3">
                选择分类列 ({config.columns.length} / {headers.length})
                {config.mode === 'single' && ' - 单选'}
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-48 overflow-y-auto p-2 border border-gray-200 rounded-lg">
                {headers.map(header => (
                  <label
                    key={header}
                    className={`flex items-center space-x-2 p-2 rounded cursor-pointer transition-colors ${
                      config.columns.includes(header)
                        ? 'bg-black text-white'
                        : 'bg-gray-50 hover:bg-gray-100'
                    }`}
                    onClick={() => {
                      if (config.mode === 'single') {
                        setConfig(prev => ({ ...prev, columns: [header] }))
                      }
                    }}
                  >
                    <input
                      type={config.mode === 'single' ? 'radio' : 'checkbox'}
                      checked={config.columns.includes(header)}
                      onChange={() => {
                        if (config.mode === 'multiple') {
                          toggleColumn(header)
                        }
                      }}
                      className="rounded"
                    />
                    <span className="text-sm truncate">{header}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 区间配置（range模式） */}
          {config.mode === 'range' && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">选择数值列</label>
                <select
                  value={config.rangeColumn || ''}
                  onChange={(e) => setConfig(prev => ({ ...prev, rangeColumn: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="">请选择...</option>
                  {headers.map(header => (
                    <option key={header} value={header}>{header}</option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <label className="text-sm font-medium">区间规则 ({config.rangeRules.length})</label>
                  <button
                    onClick={addRangeRule}
                    className="flex items-center space-x-1 px-2 py-1 bg-black text-white text-xs rounded hover:bg-gray-800"
                  >
                    <Plus size={14} />
                    <span>添加</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {config.rangeRules.map((rule) => (
                    <div key={rule.id} className="border border-gray-200 rounded-lg p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <input
                          type="text"
                          value={rule.name}
                          onChange={(e) => updateRangeRule(rule.id, { name: e.target.value })}
                          placeholder="区间名称"
                          className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                        />
                        <button
                          onClick={() => removeRangeRule(rule.id)}
                          className="ml-2 text-gray-400 hover:text-red-600"
                        >
                          <X size={16} />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex items-center space-x-1">
                          <input
                            type="checkbox"
                            checked={rule.includeMin}
                            onChange={(e) => updateRangeRule(rule.id, { includeMin: e.target.checked })}
                          />
                          <input
                            type="number"
                            value={rule.min}
                            onChange={(e) => updateRangeRule(rule.id, { min: Number(e.target.value) })}
                            className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                        </div>
                        <div className="flex items-center space-x-1">
                          <input
                            type="checkbox"
                            checked={rule.includeMax}
                            onChange={(e) => updateRangeRule(rule.id, { includeMax: e.target.checked })}
                          />
                          <input
                            type="number"
                            value={rule.max}
                            onChange={(e) => updateRangeRule(rule.id, { max: Number(e.target.value) })}
                            className="flex-1 px-2 py-1 border border-gray-300 rounded text-sm"
                          />
                        </div>
                      </div>
                      <p className="text-xs text-gray-500">
                        {rule.includeMin ? '[' : '('}{rule.min}, {rule.max}{rule.includeMax ? ']' : ')'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 输出模式 */}
          <div>
            <label className="block text-sm font-medium mb-3">输出模式</label>
            <div className="grid grid-cols-3 gap-3">
              {(['sheets', 'files', 'both'] as OutputMode[]).map(mode => (
                <label
                  key={mode}
                  className={`text-center p-3 border rounded-lg cursor-pointer transition-all ${
                    config.outputMode === mode
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="outputMode"
                    value={mode}
                    checked={config.outputMode === mode}
                    onChange={(e) => setConfig(prev => ({ ...prev, outputMode: e.target.value as OutputMode }))}
                    className="hidden"
                  />
                  <span className="text-sm font-medium">
                    {{ sheets: '多Sheet', files: '多文件', both: '两者都要' }[mode]}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* 其他选项 */}
          <div className="space-y-3 pt-4 border-t border-gray-200">
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="includeUncategorized"
                checked={config.includeUncategorized}
                onChange={(e) => setConfig(prev => ({ ...prev, includeUncategorized: e.target.checked }))}
              />
              <label htmlFor="includeUncategorized" className="text-sm">包含未分类数据</label>
            </div>

            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="generateSummary"
                checked={config.generateSummary}
                onChange={(e) => setConfig(prev => ({ ...prev, generateSummary: e.target.checked }))}
              />
              <label htmlFor="generateSummary" className="text-sm">生成汇总统计表</label>
            </div>
          </div>

          {/* 开始分类按钮 */}
          <div className="pt-4">
            <button
              onClick={handleCategorize}
              disabled={
                isProcessing || 
                ((config.mode === 'single' || config.mode === 'multiple') && config.columns.length === 0) ||
                (config.mode === 'range' && (!config.rangeColumn || config.rangeRules.length === 0))
              }
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <LayoutGrid size={20} strokeWidth={1.5} />
              <span>{isProcessing ? '分类中...' : '开始分类'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 分类结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">分类结果</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-black">{result.totalRows}</div>
              <div className="text-xs text-gray-600 mt-1">总行数</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{result.categoryCount}</div>
              <div className="text-xs text-gray-600 mt-1">分类数</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{result.categorizedRows}</div>
              <div className="text-xs text-gray-600 mt-1">已分类</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-gray-600">{result.uncategorizedRows}</div>
              <div className="text-xs text-gray-600 mt-1">未分类</div>
            </div>
          </div>

          {/* 分类详情 */}
          <div className="border-t border-gray-200 pt-4">
            <h4 className="text-sm font-medium mb-3">分类详情（Top 10）</h4>
            <div className="space-y-2">
              {result.categories.slice(0, 10).map((category) => (
                <div key={category.name} className="flex items-center justify-between text-sm">
                  <span className="font-medium truncate flex-1">{category.name}</span>
                  <div className="flex items-center space-x-3">
                    <span className="text-gray-600">{category.count} 行</span>
                    <span className="text-gray-400">{category.percentage.toFixed(1)}%</span>
                  </div>
                </div>
              ))}
            </div>
            {result.categories.length > 10 && (
              <p className="text-xs text-gray-500 mt-3 text-center">
                ...还有 {result.categories.length - 10} 个分类
              </p>
            )}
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
          <p><strong>按单列分类：</strong>按某一列的值分类，如按"部门"分类</p>
          <p><strong>按多列组合：</strong>按多列值组合分类，如按"省份-城市"分类</p>
          <p><strong>按数值区间：</strong>按数值范围分类，如按"年龄段"、"价格区间"分类</p>
          <p><strong>输出模式：</strong>可生成单文件多Sheet、多个独立文件或两者都生成</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

