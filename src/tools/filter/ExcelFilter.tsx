import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Search, Plus, X, CheckCircle } from 'lucide-react'
import type { FilterType, LogicOperator, FilterCondition, FilterConfig, FilterResult } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelFilter() {
  const { t } = useTranslation()
  // 状态管理
  const [file, setFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<any[][] | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sheetNames, setSheetNames] = useState<string[]>([])
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<FilterResult | null>(null)

  // 筛选配置
  const [config, setConfig] = useState<FilterConfig>({
    conditions: [],
    logic: 'AND',
    outputFileName: 'filtered'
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
      setConfig(prev => ({ ...prev, outputFileName: uploadedFile.name.replace(/\.[^.]+$/, '_filtered') }))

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

      addLog(`Switched to sheet: ${sheetName}, ${jsonData.length - 1} rows of data`, 'info')
    } catch (error) {
      addLog(`Sheet switch failed: ${error}`, 'error')
    }
  }

  // 添加筛选条件
  const addCondition = () => {
    const newCondition: FilterCondition = {
      id: Date.now().toString(),
      column: headers[0] || '',
      type: 'contains',
      value: '',
      caseSensitive: false
    }
    setConfig(prev => ({
      ...prev,
      conditions: [...prev.conditions, newCondition]
    }))
  }

  // 删除筛选条件
  const removeCondition = (id: string) => {
    setConfig(prev => ({
      ...prev,
      conditions: prev.conditions.filter(c => c.id !== id)
    }))
  }

  // 更新筛选条件
  const updateCondition = (id: string, updates: Partial<FilterCondition>) => {
    setConfig(prev => ({
      ...prev,
      conditions: prev.conditions.map(c => 
        c.id === id ? { ...c, ...updates } : c
      )
    }))
  }

  // 检查单个条件是否匹配
  const checkCondition = (condition: FilterCondition, row: any[], headerIndex: number): boolean => {
    const cellValue = row[headerIndex]
    const value = condition.value
    const value2 = condition.value2

    // 处理大小写
    const normalize = (val: any) => {
      const str = String(val || '')
      return condition.caseSensitive ? str : str.toLowerCase()
    }

    const normalizedCell = normalize(cellValue)
    const normalizedValue = normalize(value)

    switch (condition.type) {
      case 'contains':
        return normalizedCell.includes(normalizedValue)
      
      case 'not_contains':
        return !normalizedCell.includes(normalizedValue)
      
      case 'equals':
        return normalizedCell === normalizedValue
      
      case 'not_equals':
        return normalizedCell !== normalizedValue
      
      case 'starts_with':
        return normalizedCell.startsWith(normalizedValue)
      
      case 'ends_with':
        return normalizedCell.endsWith(normalizedValue)
      
      case 'greater_than':
        return Number(cellValue) > Number(value)
      
      case 'less_than':
        return Number(cellValue) < Number(value)
      
      case 'between':
        const num = Number(cellValue)
        return num >= Number(value) && num <= Number(value2)
      
      case 'is_empty':
        return !cellValue || String(cellValue).trim() === ''
      
      case 'not_empty':
        return cellValue && String(cellValue).trim() !== ''
      
      case 'regex':
        try {
          const regex = new RegExp(value, condition.caseSensitive ? '' : 'i')
          return regex.test(String(cellValue))
        } catch {
          return false
        }
      
      case 'date_range':
        try {
          const cellDate = new Date(cellValue)
          const startDate = new Date(value)
          const endDate = new Date(value2 || value)
          return cellDate >= startDate && cellDate <= endDate
        } catch {
          return false
        }
      
      default:
        return true
    }
  }

  // 检查行是否匹配所有条件
  const checkRow = (row: any[]): boolean => {
    if (config.conditions.length === 0) return true

    const results = config.conditions.map(condition => {
      const headerIndex = headers.indexOf(condition.column)
      if (headerIndex === -1) return false
      return checkCondition(condition, row, headerIndex)
    })

    return config.logic === 'AND'
      ? results.every(r => r)
      : results.some(r => r)
  }

  // 开始筛选
  const handleFilter = async () => {
    if (!fileData || !file) {
      addLog(t('ui.common.pleaseUploadFileFirst'), 'warning')
      return
    }

    if (config.conditions.length === 0) {
      addLog('Please add at least one filter condition', 'warning')
      return
    }

    // 验证条件
    for (const condition of config.conditions) {
      if (!condition.value && condition.type !== 'is_empty' && condition.type !== 'not_empty') {
        addLog(`Condition "${condition.column}" value cannot be empty`, 'warning')
        return
      }
      if ((condition.type === 'between' || condition.type === 'date_range') && !condition.value2) {
        addLog(`Condition "${condition.column}" requires a second value`, 'warning')
        return
      }
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(t('ui.common.startFilteringWithLogic').replace('{logic}', config.logic).replace('{count}', String(config.conditions.length)), 'info')

    const startTime = performance.now()

    try {
      const headerRow = fileData[0]
      const dataRows = fileData.slice(1)
      const originalRows = dataRows.length

      addLog(`Original data: ${originalRows} rows`, 'info')

      // 筛选数据
      const filteredRows = dataRows.filter(row => checkRow(row))
      const filteredCount = filteredRows.length
      const removedRows = originalRows - filteredCount
      const filterRate = ((filteredCount / originalRows) * 100).toFixed(2)

      const timeElapsed = performance.now() - startTime

      const filterResult: FilterResult = {
        originalRows,
        filteredRows: filteredCount,
        removedRows,
        filterRate: parseFloat(filterRate),
        matchedConditions: config.conditions.length,
        timeElapsed
      }

      setResult(filterResult)

      addLog(`✓ ${t('ui.common.filterComplete')}`, 'success')
      addLog(`  - ${t('ui.common.originalRowCount').replace('{count}', String(originalRows))}`, 'info')
      addLog(`  - ${t('ui.common.filteredResultRows').replace('{count}', String(filteredCount))}`, 'info')
      addLog(`  - ${t('ui.common.removedRowsCount').replace('{count}', String(removedRows))}`, 'info')
      addLog(`  - ${t('ui.common.retentionRatePercent').replace('{rate}', filterRate)}`, 'info')
      addLog(`  - ${t('ui.common.timeElapsedMs').replace('{time}', timeElapsed.toFixed(0))}`, 'info')

      // 生成文件
      await generateFile([headerRow, ...filteredRows])

    } catch (error) {
      addLog(`✗ Filter failed: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成文件
  const generateFile = async (data: any[][]) => {
    addLog('Generating Excel file...', 'info')

    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(data)
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Filtered Results')

    const wbout = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
      bookSST: true,
      compression: true
    })

    const blob = new Blob([wbout], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    })

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${config.outputFileName}.xlsx`
    a.click()
    URL.revokeObjectURL(url)

    addLog(`✓ File downloaded: ${config.outputFileName}.xlsx`, 'success')
  }

    const filterTypes: { value: FilterType; label: string; needsValue: boolean; needsValue2?: boolean }[] = [
    { value: 'contains', label: 'Contains', needsValue: true },
    { value: 'not_contains', label: 'Not Contains', needsValue: true },
    { value: 'equals', label: 'Equals', needsValue: true },
    { value: 'not_equals', label: 'Not Equals', needsValue: true },
    { value: 'starts_with', label: 'Starts With', needsValue: true },
    { value: 'ends_with', label: 'Ends With', needsValue: true },
    { value: 'greater_than', label: 'Greater Than', needsValue: true },
    { value: 'less_than', label: 'Less Than', needsValue: true },
    { value: 'between', label: 'Between', needsValue: true, needsValue2: true },
    { value: 'is_empty', label: 'Is Empty', needsValue: false },
    { value: 'not_empty', label: 'Not Empty', needsValue: false },
    { value: 'regex', label: 'Regex', needsValue: true },
    { value: 'date_range', label: 'Date Range', needsValue: true, needsValue2: true },
  ]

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
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUpload')} Excel file</p>
          <p className="text-sm text-gray-500">Support .xlsx and .xls formats</p>
        </label>
      </div>

      {/* 文件信息 */}
      {file && fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold">{file.name}</h3>
            <p className="text-sm text-gray-600 mt-1">
              {fileData.length - 1} rows × {headers.length} columns
            </p>
          </div>

          {/* Sheet选择 */}
          {sheetNames.length > 1 && (
            <div>
              <label className="block text-sm font-medium mb-2">Select Sheet</label>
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

      {/* 筛选配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Filter Conditions ({config.conditions.length})</h3>
            <button
              onClick={addCondition}
              className="flex items-center space-x-1 px-3 py-1.5 bg-black text-white text-sm rounded hover:bg-gray-800 transition-colors"
            >
              <Plus size={16} />
              <span>Add Condition</span>
            </button>
          </div>

          {/* 逻辑运算符 */}
          {config.conditions.length > 1 && (
            <div>
              <label className="block text-sm font-medium mb-2">Multi-Condition Logic</label>
              <div className="flex space-x-3">
                <label className={`flex-1 text-center p-2 border rounded cursor-pointer transition-all ${
                  config.logic === 'AND'
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 hover:border-gray-400'
                }`}>
                  <input
                    type="radio"
                    name="logic"
                    value="AND"
                    checked={config.logic === 'AND'}
                    onChange={(e) => setConfig(prev => ({ ...prev, logic: e.target.value as LogicOperator }))}
                    className="hidden"
                  />
                  <span className="text-sm font-medium">AND - All conditions must be met</span>
                </label>

                <label className={`flex-1 text-center p-2 border rounded cursor-pointer transition-all ${
                  config.logic === 'OR'
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 hover:border-gray-400'
                }`}>
                  <input
                    type="radio"
                    name="logic"
                    value="OR"
                    checked={config.logic === 'OR'}
                    onChange={(e) => setConfig(prev => ({ ...prev, logic: e.target.value as LogicOperator }))}
                    className="hidden"
                  />
                  <span className="text-sm font-medium">OR - Any condition can be met</span>
                </label>
              </div>
            </div>
          )}

          {/* 条件列表 */}
          {config.conditions.length === 0 ? (
            <div className="text-center py-8 text-gray-500 text-sm">
              No filter conditions yet, click "Add Condition" button above to start
            </div>
          ) : (
            <div className="space-y-3">
              {config.conditions.map((condition, index) => (
                <div key={condition.id} className="border border-gray-200 rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-gray-500">Condition {index + 1}</span>
                    <button
                      onClick={() => removeCondition(condition.id)}
                      className="text-gray-400 hover:text-red-600 transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* 列选择 */}
                    <select
                      value={condition.column}
                      onChange={(e) => updateCondition(condition.id, { column: e.target.value })}
                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                    >
                      {headers.map(header => (
                        <option key={header} value={header}>{header}</option>
                      ))}
                    </select>

                    {/* 条件类型 */}
                    <select
                      value={condition.type}
                      onChange={(e) => updateCondition(condition.id, { type: e.target.value as FilterType })}
                      className="px-3 py-2 border border-gray-300 rounded text-sm"
                    >
                      {filterTypes.map(type => (
                        <option key={type.value} value={type.value}>{type.label}</option>
                      ))}
                    </select>

                    {/* 值输入 */}
                    {filterTypes.find(t => t.value === condition.type)?.needsValue && (
                      <input
                        type="text"
                        value={condition.value}
                        onChange={(e) => updateCondition(condition.id, { value: e.target.value })}
                        placeholder="Enter value"
                        className="px-3 py-2 border border-gray-300 rounded text-sm"
                      />
                    )}
                  </div>

                  {/* 第二个值（用于between和date_range） */}
                  {filterTypes.find(t => t.value === condition.type)?.needsValue2 && (
                    <input
                      type="text"
                      value={condition.value2 || ''}
                      onChange={(e) => updateCondition(condition.id, { value2: e.target.value })}
                      placeholder={condition.type === 'date_range' ? 'End Date' : 'End Value'}
                      className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                    />
                  )}

                  {/* 大小写敏感 */}
                  {['contains', 'not_contains', 'equals', 'not_equals', 'starts_with', 'ends_with', 'regex'].includes(condition.type) && (
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id={`case-${condition.id}`}
                        checked={condition.caseSensitive || false}
                        onChange={(e) => updateCondition(condition.id, { caseSensitive: e.target.checked })}
                      />
                      <label htmlFor={`case-${condition.id}`} className="text-xs text-gray-600">
                        Case Sensitive
                      </label>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* 输出文件名 */}
          <div>
            <label htmlFor="outputFileName" className="block text-sm font-medium mb-2">
              {t('ui.common.outputFileName')}
            </label>
            <input
              type="text"
              id="outputFileName"
              value={config.outputFileName}
              onChange={(e) => setConfig(prev => ({ ...prev, outputFileName: e.target.value }))}
              placeholder="filtered"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
            />
          </div>

          {/* 开始筛选按钮 */}
          <div className="pt-4">
            <button
              onClick={handleFilter}
              disabled={isProcessing || config.conditions.length === 0}
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Search size={20} strokeWidth={1.5} />
              <span>{isProcessing ? t('ui.common.filtering') : t('ui.common.startFilter')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 筛选结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">{t('ui.common.filterResult')}</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-black">{result.originalRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.originalRows')}</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-green-600">{result.filteredRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.filteredRows')}</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-red-600">{result.removedRows}</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.removedRows')}</div>
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-2xl font-bold text-blue-600">{result.filterRate}%</div>
              <div className="text-xs text-gray-600 mt-1">{t('ui.common.filterRate')}</div>
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center pt-2">
            {t('ui.common.processingTime')}: {result.timeElapsed.toFixed(0)}ms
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
          <p><strong>{t('ui.common.support13FilterConditions')}</strong></p>
          <p><strong>{t('ui.common.multiConditionCombination')}</strong></p>
          <p><strong>{t('ui.common.regexSupport')}</strong></p>
          <p><strong>{t('ui.common.dateRange')}</strong></p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ {t('ui.common.allProcessingDoneLocally')}
          </p>
        </div>
      </div>
    </div>
  )
}

