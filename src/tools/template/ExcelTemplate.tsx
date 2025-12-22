import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { 
  FileText,
  Database,
  Link2,
  Play,
  CheckCircle,
  XCircle,
  AlertCircle
} from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { 
  TemplateInfo, 
  DataSourceInfo, 
  Placeholder, 
  FieldMapping,
  GenerateConfig,
  GenerateResult 
} from './types'
import { useTranslation } from '../../i18n'

export default function ExcelTemplate() {
  const { error } = useNotification()
  const { t } = useTranslation()
  const [template, setTemplate] = useState<TemplateInfo | null>(null)
  const [dataSource, setDataSource] = useState<DataSourceInfo | null>(null)
  const [mappings, setMappings] = useState<FieldMapping[]>([])
  const [config, setConfig] = useState<GenerateConfig>({
    namingPattern: '',
    useSequence: true,
    startNumber: 1
  })
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [logs, setLogs] = useState<string[]>([])

  const templateInputRef = useRef<HTMLInputElement>(null)
  const dataInputRef = useRef<HTMLInputElement>(null)

  /**
   * 添加日志
   */
  const addLog = (message: string) => {
    setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${message}`])
  }

  /**
   * 扫描模板中的占位符
   */
  const scanPlaceholders = (workbook: any): Placeholder[] => {
    const placeholdersMap = new Map<string, Placeholder>()
    const regex = /\{\{([^}]+)\}\}/g

    workbook.SheetNames.forEach((sheetName: string) => {
      const worksheet = workbook.Sheets[sheetName]
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')

      for (let R = range.s.r; R <= range.e.r; R++) {
        for (let C = range.s.c; C <= range.e.c; C++) {
          const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
          const cell = worksheet[cellAddress]
          
          if (cell && cell.v) {
            const cellValue = String(cell.v)
            const matches = cellValue.match(regex)
            
            if (matches) {
              matches.forEach(match => {
                const name = match.slice(2, -2).trim()
                
                if (!placeholdersMap.has(name)) {
                  placeholdersMap.set(name, {
                    name,
                    positions: [],
                    mapped: false
                  })
                }
                
                placeholdersMap.get(name)!.positions.push({
                  sheet: sheetName,
                  cell: cellAddress,
                  row: R,
                  col: C
                })
              })
            }
          }
        }
      }
    })

    return Array.from(placeholdersMap.values())
  }

  /**
   * 处理模板上传
   */
  const handleTemplateUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      addLog(`Reading template: ${file.name}`)
      
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      
      const placeholders = scanPlaceholders(workbook)
      
      setTemplate({
        name: file.name,
        sheets: workbook.SheetNames,
        placeholders,
        workbook
      })

      addLog(`Template loaded successfully, found ${placeholders.length} placeholders`)
      
      // 初始化映射
      const initialMappings: FieldMapping[] = placeholders.map(p => ({
        placeholder: p.name,
        dataColumn: ''
      }))
      setMappings(initialMappings)
    } catch (err) {
      addLog(`Template read failed: ${err}`)
      error('Template read failed', String(err))
    }
  }

  /**
   * 处理数据源上传
   */
  const handleDataSourceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    try {
      addLog(`Reading data source: ${file.name}`)
      
      const arrayBuffer = await file.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (data.length === 0) {
        throw new Error('Data source is empty')
      }

      const headers = data[0].map(h => String(h || ''))
      const dataRows = data.slice(1)

      setDataSource({
        name: file.name,
        headers,
        data: dataRows,
        rowCount: dataRows.length
      })

      addLog(`Data source loaded successfully, ${dataRows.length} rows of data`)

      // 自动映射（名称匹配）
      if (template) {
        const autoMappings = mappings.map(m => {
          const matchedHeader = headers.find(h => 
            h.toLowerCase() === m.placeholder.toLowerCase()
          )
          return {
            ...m,
            dataColumn: matchedHeader || m.dataColumn
          }
        })
        setMappings(autoMappings)
        
        const autoMappedCount = autoMappings.filter(m => m.dataColumn).length
        if (autoMappedCount > 0) {
          addLog(t('ui.common.autoMappedFields').replace('{count}', String(autoMappedCount)))
        }
      }
    } catch (err) {
      addLog(`Data source read failed: ${err}`)
      error('Data source read failed', String(err))
    }
  }

  /**
   * 替换单个工作簿中的占位符
   */
  const fillTemplate = (templateWorkbook: any, rowData: any[], headers: string[]): any => {
    // 深度复制工作簿
    const workbookCopy = XLSX.utils.book_new()
    
    templateWorkbook.SheetNames.forEach((sheetName: string) => {
      const worksheet = templateWorkbook.Sheets[sheetName]
      const worksheetCopy = JSON.parse(JSON.stringify(worksheet))
      
      // 遍历所有单元格
      const range = XLSX.utils.decode_range(worksheetCopy['!ref'] || 'A1')
      for (let R = range.s.r; R <= range.e.r; R++) {
        for (let C = range.s.c; C <= range.e.c; C++) {
          const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
          const cell = worksheetCopy[cellAddress]
          
          if (cell && cell.v) {
            let cellValue = String(cell.v)
            
            // 替换所有占位符
            mappings.forEach(mapping => {
              if (mapping.dataColumn) {
                const colIndex = headers.indexOf(mapping.dataColumn)
                if (colIndex !== -1) {
                  const value = rowData[colIndex] || ''
                  const placeholder = `{{${mapping.placeholder}}}`
                  cellValue = cellValue.replace(new RegExp(placeholder, 'g'), String(value))
                }
              }
            })
            
            // 更新单元格值
            cell.v = cellValue
            cell.t = 's' // 设置为字符串类型
          }
        }
      }
      
      XLSX.utils.book_append_sheet(workbookCopy, worksheetCopy, sheetName)
    })
    
    return workbookCopy
  }

  /**
   * 生成文件名
   */
  const generateFileName = (index: number, rowData: any[], headers: string[]): string => {
    if (config.useSequence) {
      const num = (config.startNumber + index).toString().padStart(3, '0')
      return `${template!.name.replace(/\.\w+$/, '')}_${num}.xlsx`
    } else if (config.namingPattern) {
      let name = config.namingPattern
      
      // 替换占位符
      mappings.forEach(mapping => {
        if (mapping.dataColumn) {
          const colIndex = headers.indexOf(mapping.dataColumn)
          if (colIndex !== -1) {
            const value = rowData[colIndex] || ''
            name = name.replace(`{${mapping.placeholder}}`, String(value))
          }
        }
      })
      
      return `${name}.xlsx`
    } else {
      return `generated_file_${index + 1}.xlsx`
    }
  }

  /**
   * 执行批量生成
   */
  const handleGenerate = async () => {
    if (!template || !dataSource) {
      error('Operation error', 'Please upload template and data source first')
      return
    }

    // 检查映射完整性
    const unmappedPlaceholders = mappings.filter(m => !m.dataColumn)
    if (unmappedPlaceholders.length > 0) {
      const confirm = window.confirm(
        `${unmappedPlaceholders.length} placeholders are not mapped, continue anyway?\nUnmapped: ${unmappedPlaceholders.map(m => m.placeholder).join(', ')}`
      )
      if (!confirm) return
    }

    setProcessing(true)
    setProgress(0)
    setResult(null)
    
    const startTime = Date.now()
    addLog('Starting batch file generation...')

    try {
      const zip = new JSZip()
      let successCount = 0
      let failedCount = 0

      for (let i = 0; i < dataSource.data.length; i++) {
        try {
          const rowData = dataSource.data[i]
          
          // 填充模板
          const filledWorkbook = fillTemplate(template.workbook, rowData, dataSource.headers)
          
          // 生成文件名
          const fileName = generateFileName(i, rowData, dataSource.headers)
          
          // 写入buffer
          const buffer = XLSX.write(filledWorkbook, { type: 'array', bookType: 'xlsx' })
          zip.file(fileName, buffer)
          
          successCount++
          
          // 更新进度
          setProgress(Math.floor((i + 1) / dataSource.data.length * 100))
          
          if ((i + 1) % 10 === 0) {
            addLog(`Generated ${i + 1}/${dataSource.data.length} files`)
          }
        } catch (error) {
          failedCount++
          addLog(`Row ${i + 1} generation failed: ${error}`)
        }
      }

      const timeElapsed = Date.now() - startTime

      const generateResult: GenerateResult = {
        totalFiles: dataSource.data.length,
        successCount,
        failedCount,
        timeElapsed,
        files: []
      }

      setResult(generateResult)
      addLog(t('ui.common.generationCompleted').replace('{success}', String(successCount)).replace('{failed}', String(failedCount)).replace('{time}', String(timeElapsed)))

      // 下载ZIP
      addLog(t('ui.common.packingZip'))
      const blob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `batch_generated_${Date.now()}.zip`
      a.click()
      URL.revokeObjectURL(url)
      
      addLog('ZIP download completed!')
    } catch (err) {
      addLog(t('ui.common.generationFailedWithError').replace('{error}', String(err)))
      error(t('ui.common.generationFailed'), String(err))
    } finally {
      setProcessing(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Step 1: 上传文件 */}
      <div className="border border-gray-200 rounded">
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <h3 className="font-medium text-gray-900">Step 1: Upload Files</h3>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 gap-6">
            {/* 模板上传 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Template File (with placeholders <code className="text-blue-600">{'{{variable}}'}</code>)
              </label>
              <div className="border-2 border-dashed border-gray-200 rounded p-6 hover:border-blue-500 transition-colors">
                <input
                  ref={templateInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleTemplateUpload}
                  className="hidden"
                />
                <button
                  onClick={() => templateInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center space-y-3"
                >
                  <FileText className="w-12 h-12 text-gray-400" />
                  <p className="text-sm text-gray-600">Click to upload template</p>
                </button>
                {template && (
                  <div className="mt-4 pt-4 border-t border-gray-200 text-sm">
                    <p className="font-medium text-gray-900">{template.name}</p>
                    <p className="text-gray-500 mt-1">{template.placeholders.length} placeholders</p>
                  </div>
                )}
              </div>
            </div>

            {/* 数据源上传 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {t('ui.common.dataSourceFile')}
              </label>
              <div className="border-2 border-dashed border-gray-200 rounded p-6 hover:border-blue-500 transition-colors">
                <input
                  ref={dataInputRef}
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleDataSourceUpload}
                  className="hidden"
                />
                <button
                  onClick={() => dataInputRef.current?.click()}
                  className="w-full flex flex-col items-center justify-center space-y-3"
                >
                  <Database className="w-12 h-12 text-gray-400" />
                  <p className="text-sm text-gray-600">Click to upload data source</p>
                </button>
                {dataSource && (
                  <div className="mt-4 pt-4 border-t border-gray-200 text-sm">
                    <p className="font-medium text-gray-900">{dataSource.name}</p>
                    <p className="text-gray-500 mt-1">{dataSource.rowCount} rows of data</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: 字段映射 */}
      {template && dataSource && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-2">
            <Link2 className="w-5 h-5 text-gray-700" />
            <h3 className="font-medium text-gray-900">{t('ui.common.step2FieldMapping')}</h3>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {mappings.map((mapping, idx) => (
                <div key={idx} className="flex items-center space-x-4">
                  <div className="w-1/3">
                    <div className="px-3 py-2 bg-gray-50 rounded border border-gray-200">
                      <code className="text-sm text-gray-900">{'{{' + mapping.placeholder + '}}'}</code>
                    </div>
                  </div>
                  <div className="flex-shrink-0">→</div>
                  <div className="flex-1">
                    <select
                      value={mapping.dataColumn}
                      onChange={(e) => {
                        const newMappings = [...mappings]
                        newMappings[idx].dataColumn = e.target.value
                        setMappings(newMappings)
                        // 配置变化，清空旧结果
                        setResult(null)
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">-- {t('ui.common.pleaseSelectDataColumn')} --</option>
                      {dataSource.headers.map((header, headerIdx) => (
                        <option key={headerIdx} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-shrink-0 w-6">
                    {mapping.dataColumn ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <XCircle className="w-5 h-5 text-gray-300" />
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            <div className="mt-4 p-3 bg-blue-50 rounded flex items-start space-x-2">
              <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-blue-900">
                Mapped {mappings.filter(m => m.dataColumn).length}/{mappings.length} fields.
                Unmapped fields will keep original placeholders.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: 文件命名 */}
      {template && dataSource && mappings.filter(m => m.dataColumn).length > 0 && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h3 className="font-medium text-gray-900">Step 3: File Naming Rules</h3>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  checked={config.useSequence}
                  onChange={() => setConfig({ ...config, useSequence: true })}
                  className="w-4 h-4"
                />
                <span className="text-gray-700">Use Sequence (Recommended)</span>
              </label>
              
              {config.useSequence && (
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-500">Start Number:</span>
                  <input
                    type="number"
                    value={config.startNumber}
                    onChange={(e) => setConfig({ ...config, startNumber: parseInt(e.target.value) || 1 })}
                    className="w-20 px-2 py-1 border border-gray-300 rounded text-sm"
                    min="1"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="radio"
                  checked={!config.useSequence}
                  onChange={() => setConfig({ ...config, useSequence: false })}
                  className="w-4 h-4"
                />
                <span className="text-gray-700">Custom Naming</span>
              </label>
              
              {!config.useSequence && (
                <input
                  type="text"
                  value={config.namingPattern}
                  onChange={(e) => setConfig({ ...config, namingPattern: e.target.value })}
                  placeholder="e.g., Contract_{Name}_{Date}"
                  className="flex-1 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              )}
            </div>

            <div className="text-sm text-gray-500">
              {t('ui.common.exampleFileName')}: {config.useSequence 
                ? `${template.name.replace(/\.\w+$/, '')}_${config.startNumber.toString().padStart(3, '0')}.xlsx`
                : config.namingPattern ? `${config.namingPattern}.xlsx` : t('ui.common.defaultGeneratedFileName')
              }
            </div>
          </div>
        </div>
      )}

      {/* 开始生成 */}
      {template && dataSource && mappings.filter(m => m.dataColumn).length > 0 && (
        <button
          onClick={handleGenerate}
          disabled={processing}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
        >
          <Play className="w-5 h-5" />
          <span>{processing ? `Generating... ${progress}%` : `Start Batch Generation (${dataSource.rowCount} files)`}</span>
        </button>
      )}

      {/* 进度条 */}
      {processing && (
        <div className="bg-gray-100 rounded-full h-2 overflow-hidden">
          <div
            className="bg-blue-600 h-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {/* 结果统计 */}
      {result && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h3 className="font-medium text-gray-900">Generation Results</h3>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-2xl font-light text-gray-900">{result.totalFiles}</p>
                <p className="text-sm text-gray-500 mt-1">Total Files</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-green-600">{result.successCount}</p>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.success')}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-red-600">{result.failedCount}</p>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.error')}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-blue-600">{(result.timeElapsed / 1000).toFixed(2)}s</p>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.timeSpent')}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 日志 */}
      {logs.length > 0 && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50">
            <h3 className="font-medium text-gray-900">{t('ui.common.processingLog')}</h3>
          </div>
          <div className="p-4 space-y-1 max-h-64 overflow-y-auto bg-gray-50">
            {logs.map((log, idx) => (
              <div key={idx} className="text-sm text-gray-700 font-mono">
                {log}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

