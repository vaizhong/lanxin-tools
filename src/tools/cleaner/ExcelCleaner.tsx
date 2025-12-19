import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Sparkles, CheckCircle } from 'lucide-react'
import type { CleanOperation, CaseConvert, DateFormat, PhoneFormat, CleanConfig, CleanResult } from './types'

export default function ExcelCleaner() {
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

      addLog(`✓ 成功读取文件，${jsonData.length} 行 × ${jsonData[0].length} 列`, 'success')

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

      addLog(`切换到工作表: ${sheetName}，${jsonData.length} 行数据`, 'info')
    } catch (error) {
      addLog(`切换工作表失败: ${error}`, 'error')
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
      addLog('请先上传文件', 'warning')
      return
    }

    if (config.operations.size === 0) {
      addLog('请至少选择一项清洗操作', 'warning')
      return
    }

    setIsProcessing(true)
    setResult(null)
    setLogMessages([])
    addLog(`开始清洗，已选 ${config.operations.size} 项操作`, 'info')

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
        addLog(`✓ 删除空行: ${removed} 行`, 'success')
        operations.push(`删除空行 ${removed}行`)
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
          addLog(`✓ 删除空列: ${emptyColIndices.length} 列`, 'success')
          operations.push(`删除空列 ${emptyColIndices.length}列`)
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
        addLog(`✓ 去除空格: ${trimmed} 个单元格`, 'success')
        operations.push(`去除空格 ${trimmed}处`)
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
        addLog(`✓ 删除重复空格: ${cleaned} 个单元格`, 'success')
        operations.push(`删除重复空格 ${cleaned}处`)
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
        addLog(`✓ 去除特殊字符: ${removed} 个单元格`, 'success')
        operations.push(`去除特殊字符 ${removed}处`)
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
        addLog(`✓ 大小写转换: ${converted} 个单元格`, 'success')
        operations.push(`大小写转换 ${converted}处`)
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
        addLog(`✓ 统一日期格式: ${normalized} 个单元格`, 'success')
        operations.push(`统一日期 ${normalized}处`)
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
        addLog(`✓ 统一手机号格式: ${normalized} 个单元格`, 'success')
        operations.push(`统一手机号 ${normalized}处`)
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
        addLog(`✓ 替换内容: ${replaced} 个单元格`, 'success')
        operations.push(`替换内容 ${replaced}处`)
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
        addLog(`✓ 数字格式规范: ${normalized} 个单元格`, 'success')
        operations.push(`数字规范 ${normalized}处`)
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

      addLog(`✓ 清洗完成！共修改 ${cellsModified} 个单元格`, 'success')
      addLog(`  - 原始: ${originalRows} 行 × ${originalCols} 列`, 'info')
      addLog(`  - 清洗后: ${cleanedRows} 行 × ${cleanedCols} 列`, 'info')
      addLog(`  - 耗时: ${timeElapsed.toFixed(0)}ms`, 'info')

      // 生成文件
      await generateFile(cleanedData)

    } catch (error) {
      addLog(`✗ 清洗失败: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 生成文件
  const generateFile = async (cleanedData: any[][]) => {
    const baseName = file!.name.replace(/\.[^.]+$/, '')

    addLog('正在生成Excel文件...', 'info')
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(cleanedData)
    XLSX.utils.book_append_sheet(workbook, worksheet, '清洗后数据')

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
    a.download = `${baseName}_已清洗.xlsx`
    a.click()
    URL.revokeObjectURL(url)

    addLog(`✓ 文件已下载: ${baseName}_已清洗.xlsx`, 'success')
  }

  const operations = [
    { id: 'remove_empty_rows', label: '删除空行', desc: '删除所有列都为空的行' },
    { id: 'remove_empty_cols', label: '删除空列', desc: '删除所有行都为空的列' },
    { id: 'trim_spaces', label: '去除前后空格', desc: '删除单元格前后的空格' },
    { id: 'remove_duplicates', label: '删除重复空格', desc: '将多个连续空格替换为一个' },
    { id: 'remove_special_chars', label: '去除特殊字符', desc: '只保留字母、数字、中文和空格' },
    { id: 'case_convert', label: '大小写转换', desc: '统一转换为大写、小写或首字母大写' },
    { id: 'normalize_dates', label: '统一日期格式', desc: '将日期统一为指定格式' },
    { id: 'normalize_phones', label: '统一手机号格式', desc: '将手机号统一为指定格式' },
    { id: 'normalize_numbers', label: '数字格式规范', desc: '去除数字中的逗号等符号' },
    { id: 'replace_content', label: '替换内容', desc: '批量替换指定内容' },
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
              {fileData.length} 行 × {fileData[0]?.length || 0} 列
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

      {/* 清洗配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">清洗选项 ({config.operations.size} 项已选)</h3>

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
              <label className="block text-sm font-medium mb-3">大小写转换类型</label>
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
                      {{ upper: '全大写', lower: '全小写', title: '首字母大写' }[type]}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* 日期格式选项 */}
          {config.operations.has('normalize_dates') && (
            <div className="border-t border-gray-200 pt-6">
              <label className="block text-sm font-medium mb-3">日期格式</label>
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
              <label className="block text-sm font-medium mb-3">手机号格式</label>
              <select
                value={config.phoneFormat}
                onChange={(e) => setConfig(prev => ({ ...prev, phoneFormat: e.target.value as PhoneFormat }))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
              >
                <option value="13812345678">11位数字 (13812345678)</option>
                <option value="138-1234-5678">带横杠 (138-1234-5678)</option>
                <option value="138****8888">中间隐藏 (138****8888)</option>
              </select>
            </div>
          )}

          {/* 替换内容选项 */}
          {config.operations.has('replace_content') && (
            <div className="border-t border-gray-200 pt-6 space-y-3">
              <label className="block text-sm font-medium">替换内容</label>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="查找内容"
                  value={config.replaceFrom}
                  onChange={(e) => setConfig(prev => ({ ...prev, replaceFrom: e.target.value }))}
                  className="px-4 py-2 border border-gray-300 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="替换为"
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
              处理指定列（不选则处理所有列）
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
              <span>{isProcessing ? '清洗中...' : '开始清洗'}</span>
            </button>
          </div>
        </div>
      )}

      {/* 清洗结果 */}
      {result && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">清洗结果</h3>
            <CheckCircle size={20} className="text-green-600" />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">行数变化</div>
              <div className="text-lg font-bold">
                {result.originalRows} → {result.cleanedRows}
              </div>
              {result.removedRows > 0 && (
                <div className="text-xs text-red-600 mt-1">-{result.removedRows}</div>
              )}
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">列数变化</div>
              <div className="text-lg font-bold">
                {result.originalCols} → {result.cleanedCols}
              </div>
              {result.removedCols > 0 && (
                <div className="text-xs text-red-600 mt-1">-{result.removedCols}</div>
              )}
            </div>
            <div className="border border-gray-200 rounded-lg p-4 text-center">
              <div className="text-sm text-gray-600 mb-1">修改单元格</div>
              <div className="text-lg font-bold text-green-600">{result.cellsModified}</div>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4">
            <div className="text-sm font-medium mb-2">执行的操作:</div>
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
          <p>选择需要的清洗操作，系统会自动处理数据</p>
          <p>可以指定只处理某些列，其他列保持不变</p>
          <p>清洗后的文件会自动下载，原文件不受影响</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

