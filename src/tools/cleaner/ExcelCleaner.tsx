import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Sparkles, CheckCircle } from 'lucide-react'
import type { CleanOperation, CaseConvert, DateFormat, PhoneFormat, CleanConfig, CleanResult } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelCleaner() {
  const { t } = useTranslation()
  // 状态管理
  const [file, setFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<any[][] | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [sheetNames, setSheetNames] = useState<string[]>([])
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [result, setResult] = useState<CleanResult | null>(null)

  // 清洗配置
  const [config, setConfig] = useState<CleanConfig>({
    operations: new Set<CleanOperation>(),
    caseConvert: 'lower',
    dateFormat: 'YYYY-MM-DD',
    phoneFormat: '13812345678',
    replaceFrom: '',
    replaceTo: '',
    targetColumns: []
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

      addLog(`✓ File read successfully, ${jsonData.length} rows × ${jsonData[0].length} columns`, 'success')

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

      addLog(`Switched to sheet: ${sheetName}, ${jsonData.length} rows of data`, 'info')
    } catch (error) {
      addLog(`Sheet switch failed: ${error}`, 'error')
    }
  }

  // 切换清洗操作
  const toggleOperation = (op: CleanOperation) => {
    setConfig(prev => {
      const newOps = new Set(prev.operations)
      if (newOps.has(op)) {
        newOps.delete(op)
      } else {
        newOps.add(op)
      }
      return { ...prev, operations: newOps }
    })
  }

  // 切换列选择
  const toggleColumn = (column: string) => {
    setConfig(prev => {
      const cols = prev.targetColumns || []
      return {
        ...prev,
        targetColumns: cols.includes(column)
          ? cols.filter(c => c !== column)
          : [...cols, column]
      }
    })
  }

  // 判断是否为空行
  const isEmptyRow = (row: any[]): boolean => {
    return row.every(cell => !cell || String(cell).trim() === '')
  }

  // 判断是否为空列
  const isEmptyCol = (data: any[][], colIndex: number): boolean => {
    return data.every(row => !row[colIndex] || String(row[colIndex]).trim() === '')
  }

  // 清洗手机号
  const cleanPhone = (value: string, format: PhoneFormat): string => {
    const digits = value.replace(/\D/g, '')
    if (digits.length !== 11) return value

    switch (format) {
      case '138****8888':
        return `${digits.substring(0, 3)}****${digits.substring(7)}`
      case '13812345678':
        return digits
      case '138-1234-5678':
        return `${digits.substring(0, 3)}-${digits.substring(3, 7)}-${digits.substring(7)}`
      default:
        return digits
    }
  }

  // 清洗日期
  const cleanDate = (value: any, format: DateFormat): string => {
    try {
      let date: Date
      
      // 尝试解析
      if (value instanceof Date) {
        date = value
      } else if (typeof value === 'number') {
        // Excel日期序列号
        date = new Date((value - 25569) * 86400 * 1000)
      } else {
        date = new Date(value)
      }

      if (isNaN(date.getTime())) {
        return String(value)
      }

      const year = date.getFullYear()
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')

      switch (format) {
        case 'YYYY-MM-DD':
          return `${year}-${month}-${day}`
        case 'YYYY/MM/DD':
          return `${year}/${month}/${day}`
        case 'DD/MM/YYYY':
          return `${day}/${month}/${year}`
        case 'MM/DD/YYYY':
          return `${month}/${day}/${year}`
        case 'YYYY年MM月DD日':
          return `${year}年${month}月${day}日`
        default:
          return `${year}-${month}-${day}`
      }
    } catch {
      return String(value)
    }
  }

  // 大小写转换
  const convertCase = (value: string, caseType: CaseConvert): string => {
    switch (caseType) {
      case 'upper':
        return value.toUpperCase()
      case 'lower':
        return value.toLowerCase()
      case 'title':
        return value.replace(/\b\w/g, char => char.toUpperCase())
      default:
        return value
    }
  }

  // 开始清洗
  const handleClean = async () => {
    if (!fileData || !file) {
      addLog(t('ui.common.pleaseUploadFile'), 'warning')
      return
    }

    if (config.operations.size === 0) {
      addLog('Please select at least one cleaning operation', 'warning')
      return
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`Starting cleaning, ${config.operations.size} operations selected`, 'info')

    const startTime = performance.now()

    try {
      let cleanedData = JSON.parse(JSON.stringify(fileData)) as any[][]
      let cellsModified = 0
      const operations: string[] = []
      const originalRows = cleanedData.length
      const originalCols = cleanedData[0]?.length || 0

      // 目标列索引（如果指定了）
      const targetColIndices = config.targetColumns && config.targetColumns.length > 0
        ? config.targetColumns.map(col => headers.indexOf(col))
        : Array.from({ length: originalCols }, (_, i) => i)

      // 1. 删除空行
      if (config.operations.has('remove_empty_rows')) {
        const before = cleanedData.length
        cleanedData = cleanedData.filter(row => !isEmptyRow(row))
        const removed = before - cleanedData.length
        addLog(`✓ Removed empty rows: ${removed} rows`, 'success')
        operations.push(`Removed empty rows: ${removed}`)
      }

      // 2. 删除空列
      if (config.operations.has('remove_empty_cols')) {
        const emptyColIndices: number[] = []
        for (let colIndex = 0; colIndex < originalCols; colIndex++) {
          if (isEmptyCol(cleanedData, colIndex)) {
            emptyColIndices.push(colIndex)
          }
        }
        
        if (emptyColIndices.length > 0) {
          cleanedData = cleanedData.map(row => 
            row.filter((_, index) => !emptyColIndices.includes(index))
          )
          addLog(`✓ Removed empty columns: ${emptyColIndices.length} columns`, 'success')
          operations.push(`Removed empty columns: ${emptyColIndices.length}`)
        }
      }

      // 3. 去除前后空格
      if (config.operations.has('trim_spaces')) {
        let trimmed = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            const original = String(cell || '')
            const trimmedValue = original.trim()
            if (original !== trimmedValue) {
              trimmed++
              cellsModified++
            }
            return trimmedValue
          })
        )
        addLog(`✓ Trimmed spaces: ${trimmed} cells`, 'success')
        operations.push(`Trimmed spaces: ${trimmed}`)
      }

      // 4. 删除重复空格
      if (config.operations.has('remove_duplicates')) {
        let cleaned = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            const original = String(cell || '')
            const cleanedValue = original.replace(/\s+/g, ' ')
            if (original !== cleanedValue) {
              cleaned++
              cellsModified++
            }
            return cleanedValue
          })
        )
        addLog(`✓ Removed duplicate spaces: ${cleaned} cells`, 'success')
        operations.push(`Removed duplicate spaces: ${cleaned}`)
      }

      // 5. 去除特殊字符
      if (config.operations.has('remove_special_chars')) {
        let removed = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            const original = String(cell || '')
            const cleanedValue = original.replace(/[^\w\s\u4e00-\u9fa5]/g, '')
            if (original !== cleanedValue) {
              removed++
              cellsModified++
            }
            return cleanedValue
          })
        )
        addLog(`✓ Removed special characters: ${removed} cells`, 'success')
        operations.push(`Removed special characters: ${removed}`)
      }

      // 6. 大小写转换
      if (config.operations.has('case_convert')) {
        let converted = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            if (typeof cell !== 'string') return cell
            const original = cell
            const convertedValue = convertCase(cell, config.caseConvert!)
            if (original !== convertedValue) {
              converted++
              cellsModified++
            }
            return convertedValue
          })
        )
        addLog(`✓ Case conversion: ${converted} cells`, 'success')
        operations.push(`Case conversion: ${converted}`)
      }

      // 7. 统一日期格式
      if (config.operations.has('normalize_dates')) {
        let normalized = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            if (!cell) return cell
            
            // 简单判断是否可能是日期
            const str = String(cell)
            if (str.match(/\d{4}[-/年]\d{1,2}[-/月]\d{1,2}/) || cell instanceof Date || typeof cell === 'number' && cell > 40000) {
              normalized++
              cellsModified++
              return cleanDate(cell, config.dateFormat!)
            }
            return cell
          })
        )
        addLog(`✓ Normalized date format: ${normalized} cells`, 'success')
        operations.push(`Normalized dates: ${normalized}`)
      }

      // 8. 统一手机号格式
      if (config.operations.has('normalize_phones')) {
        let normalized = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            if (!cell) return cell
            
            const str = String(cell).replace(/\D/g, '')
            if (str.length === 11 && str.startsWith('1')) {
              normalized++
              cellsModified++
              return cleanPhone(String(cell), config.phoneFormat!)
            }
            return cell
          })
        )
        addLog(`✓ ${t('ui.common.normalizePhoneFormat').replace('{count}', String(normalized))}`, 'success')
        operations.push(t('ui.common.normalizePhoneFormat').replace('{count}', String(normalized)))
      }

      // 9. 替换内容
      if (config.operations.has('replace_content') && config.replaceFrom) {
        let replaced = 0
        const regex = new RegExp(config.replaceFrom, 'g')
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            const original = String(cell || '')
            const replacedValue = original.replace(regex, config.replaceTo || '')
            if (original !== replacedValue) {
              replaced++
              cellsModified++
            }
            return replacedValue
          })
        )
        addLog(`✓ Replaced content: ${replaced} cells`, 'success')
        operations.push(`Replaced content: ${replaced}`)
      }

      // 10. 数字格式规范
      if (config.operations.has('normalize_numbers')) {
        let normalized = 0
        cleanedData = cleanedData.map((row, rowIndex) => 
          row.map((cell, colIndex) => {
            if (rowIndex === 0 || !targetColIndices.includes(colIndex)) return cell
            if (!cell) return cell
            
            const str = String(cell).replace(/,/g, '')
            if (!isNaN(Number(str)) && str.trim() !== '') {
              normalized++
              cellsModified++
              return Number(str)
            }
            return cell
          })
        )
        addLog(`✓ Normalized number format: ${normalized} cells`, 'success')
        operations.push(`Normalized numbers: ${normalized}`)
      }

      const cleanedRows = cleanedData.length
      const cleanedCols = cleanedData[0]?.length || 0
      const timeElapsed = performance.now() - startTime

      const cleanResult: CleanResult = {
        originalRows,
        originalCols,
        cleanedRows,
        cleanedCols,
        removedRows: originalRows - cleanedRows,
        removedCols: originalCols - cleanedCols,
        cellsModified,
        operations,
        timeElapsed
      }

      setResult(cleanResult)

      addLog(`✓ Cleaning completed! Modified ${cellsModified} cells`, 'success')
      addLog(`  - Original: ${originalRows} rows × ${originalCols} columns`, 'info')
      addLog(`  - After cleaning: ${cleanedRows} rows × ${cleanedCols} columns`, 'info')
      addLog(`  - Time elapsed: ${timeElapsed.toFixed(0)}ms`, 'info')

      // 生成文件
      await generateFile(cleanedData)

    } catch (error) {
      addLog(`✗ Cleaning failed: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成文件
  const generateFile = async (cleanedData: any[][]) => {
    const baseName = file!.name.replace(/\.[^.]+$/, '')

    addLog(t('ui.common.generatingExcelFile'), 'info')
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(cleanedData)
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Cleaned Data')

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
    a.download = `${baseName}_cleaned.xlsx`
    a.click()
    URL.revokeObjectURL(url)

    addLog(`✓ File downloaded: ${baseName}_cleaned.xlsx`, 'success')
  }

  const operations = [
    { id: 'remove_empty_rows', label: 'Remove Empty Rows', desc: 'Delete rows where all columns are empty' },
    { id: 'remove_empty_cols', label: 'Remove Empty Columns', desc: 'Delete columns where all rows are empty' },
    { id: 'trim_spaces', label: 'Trim Spaces', desc: 'Remove leading and trailing spaces from cells' },
    { id: 'remove_duplicates', label: 'Remove Duplicate Spaces', desc: 'Replace multiple consecutive spaces with one' },
    { id: 'remove_special_chars', label: 'Remove Special Characters', desc: 'Keep only letters, numbers, Chinese characters and spaces' },
    { id: 'case_convert', label: 'Case Conversion', desc: 'Convert to uppercase, lowercase or title case' },
    { id: 'normalize_dates', label: 'Normalize Date Format', desc: 'Unify dates to specified format' },
    { id: 'normalize_phones', label: 'Normalize Phone Format', desc: 'Unify phone numbers to specified format' },
    { id: 'normalize_numbers', label: 'Normalize Number Format', desc: 'Remove commas and other symbols from numbers' },
    { id: 'replace_content', label: 'Replace Content', desc: 'Batch replace specified content' },
  ] as const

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
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUploadExcel')}</p>
          <p className="text-sm text-gray-500">{t('ui.common.supportExcelFormats')}</p>
        </label>
      </div>

      {/* 文件信息 */}
      {file && fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-lg font-bold">{file.name}</h3>
            <p className="text-sm text-gray-600 mt-1">
              {fileData.length} 行 × {fileData[0]?.length || 0} 列
            </p>
          </div>

          {/* Sheet选择 */}
          {sheetNames.length > 1 && (
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.selectWorksheet')}</label>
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

      {/* 清洗配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">{t('ui.common.cleaningOptions')} ({t('ui.common.itemsSelected').replace('{count}', String(config.operations.size))})</h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {operations.map(op => (
              <label
                key={op.id}
                className={`flex items-start space-x-3 p-4 border rounded-lg cursor-pointer transition-all ${
                  config.operations.has(op.id as CleanOperation)
                    ? 'border-black bg-gray-50'
                    : 'border-gray-200 hover:border-gray-400'
                }`}
              >
                <input
                  type="checkbox"
                  checked={config.operations.has(op.id as CleanOperation)}
                  onChange={() => toggleOperation(op.id as CleanOperation)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="font-medium text-sm">{op.label}</div>
                  <div className="text-xs text-gray-600 mt-1">{op.desc}</div>
                </div>
              </label>
            ))}
          </div>

          {/* 大小写转换选项 */}
          {config.operations.has('case_convert') && (
            <div className="border-t border-gray-200 pt-6">
              <label className="block text-sm font-medium mb-3">{t('ui.common.caseConvertType')}</label>
              <div className="flex space-x-3">
                {(['upper', 'lower', 'title'] as CaseConvert[]).map(type => (
                  <label
                    key={type}
                    className={`flex-1 text-center p-3 border rounded-lg cursor-pointer transition-all ${
                      config.caseConvert === type
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 hover:border-gray-400'
                    }`}
                  >
                    <input
                      type="radio"
                      name="caseConvert"
                      value={type}
                      checked={config.caseConvert === type}
                      onChange={(e) => setConfig(prev => ({ ...prev, caseConvert: e.target.value as CaseConvert }))}
                      className="hidden"
                    />
                    <span className="text-sm font-medium">
                      {{ upper: t('ui.common.allUppercase'), lower: t('ui.common.allLowercase'), title: t('ui.common.titleCase') }[type]}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 日期格式选项 */}
          {config.operations.has('normalize_dates') && (
            <div className="border-t border-gray-200 pt-6">
              <label className="block text-sm font-medium mb-3">{t('ui.common.dateFormat')}</label>
              <select
                value={config.dateFormat}
                onChange={(e) => setConfig(prev => ({ ...prev, dateFormat: e.target.value as DateFormat }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="YYYY-MM-DD">YYYY-MM-DD (2024-01-01)</option>
                <option value="YYYY/MM/DD">YYYY/MM/DD (2024/01/01)</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY (01/01/2024)</option>
                <option value="MM/DD/YYYY">MM/DD/YYYY (01/01/2024)</option>
                <option value="YYYY年MM月DD日">YYYY年MM月DD日 (2024年01月01日)</option>
              </select>
            </div>
          )}

          {/* 手机号格式选项 */}
          {config.operations.has('normalize_phones') && (
            <div className="border-t border-gray-200 pt-6">
              <label className="block text-sm font-medium mb-3">{t('ui.common.phoneFormat')}</label>
              <select
                value={config.phoneFormat}
                onChange={(e) => setConfig(prev => ({ ...prev, phoneFormat: e.target.value as PhoneFormat }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="13812345678">{t('ui.common.elevenDigits')} (13812345678)</option>
                <option value="138-1234-5678">{t('ui.common.withDash')} (138-1234-5678)</option>
                <option value="138****8888">{t('ui.common.middleHidden')} (138****8888)</option>
              </select>
            </div>
          )}

          {/* 替换内容选项 */}
          {config.operations.has('replace_content') && (
            <div className="border-t border-gray-200 pt-6 space-y-3">
              <label className="block text-sm font-medium">{t('ui.common.replaceContent')}</label>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder={t('ui.common.findContent')}
                  value={config.replaceFrom}
                  onChange={(e) => setConfig(prev => ({ ...prev, replaceFrom: e.target.value }))}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder={t('ui.common.replaceWith')}
                  value={config.replaceTo}
                  onChange={(e) => setConfig(prev => ({ ...prev, replaceTo: e.target.value }))}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
              </div>
            </div>
          )}

          {/* 列选择 */}
          <div className="border-t border-gray-200 pt-6">
            <label className="block text-sm font-medium mb-3">
              {t('ui.common.processSpecifiedColumns')}
            </label>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 border border-gray-200 rounded-lg">
              {headers.map(header => (
                <label
                  key={header}
                  className={`flex items-center space-x-2 p-2 rounded cursor-pointer transition-colors ${
                    (config.targetColumns || []).includes(header)
                      ? 'bg-black text-white'
                      : 'bg-gray-50 hover:bg-gray-100'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={(config.targetColumns || []).includes(header)}
                    onChange={() => toggleColumn(header)}
                    className="rounded"
                  />
                  <span className="text-sm truncate">{header}</span>
                </label>
              ))}
            </div>
          </div>

          {/* 开始按钮 */}
          <div className="border-t border-gray-200 pt-6">
            <button
              onClick={handleClean}
              disabled={isProcessing || config.operations.size === 0}
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Sparkles size={20} strokeWidth={1.5} />
              <span>{isProcessing ? t('ui.common.cleaning') : t('ui.common.startCleaning')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 清洗结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">{t('ui.common.cleaningResult')}</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">{t('ui.common.rowCountChange')}</div>
              <div className="text-lg font-bold">
                {result.originalRows} → {result.cleanedRows}
              </div>
              {result.removedRows > 0 && (
                <div className="text-xs text-red-600 mt-1">-{result.removedRows}</div>
              )}
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">{t('ui.common.colCountChange')}</div>
              <div className="text-lg font-bold">
                {result.originalCols} → {result.cleanedCols}
              </div>
              {result.removedCols > 0 && (
                <div className="text-xs text-red-600 mt-1">-{result.removedCols}</div>
              )}
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">{t('ui.common.cellsModified')}</div>
              <div className="text-lg font-bold text-green-600">{result.cellsModified}</div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4">
            <div className="text-sm font-medium mb-2">{t('ui.common.operationsExecuted')}:</div>
            <div className="flex flex-wrap gap-2">
              {result.operations.map((op, index) => (
                <span key={index} className="px-3 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                  {op}
                </span>
              ))}
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center">
            处理耗时: {result.timeElapsed.toFixed(0)}ms
          </div>
        </div>
      )}

      {/* 处理日志 */}
      {logMessages.length > 0 && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-3">
          <h3 className="text-lg font-bold">{t('ui.common.processingLogCleaner')}</h3>
          <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto font-mono text-xs space-y-1">
            {logMessages.map((msg, index) => (
              <div key={index} className="text-gray-700">{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="border border-gray-200 rounded-lg p-6 space-y-3">
        <h3 className="text-lg font-bold">{t('ui.common.instructionsCleaner')}</h3>
        <div className="text-sm text-gray-700 space-y-2">
          <p>{t('ui.common.cleaningInstructions1')}</p>
          <p>{t('ui.common.cleaningInstructions2')}</p>
          <p>{t('ui.common.cleaningInstructions3')}</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

