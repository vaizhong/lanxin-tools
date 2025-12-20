import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Download, FileSpreadsheet, FileText, Code, FileCode } from 'lucide-react'
import type { FileFormat, CSVConfig, JSONConfig, HTMLConfig } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelConverter() {
  const { t } = useTranslation()
  // 状态管理
  const [file, setFile] = useState<File | null>(null)
  const [fileData, setFileData] = useState<any[][] | null>(null)
  const [sheetNames, setSheetNames] = useState<string[]>([])
  const [fromFormat, setFromFormat] = useState<FileFormat>('xlsx')
  const [toFormat, setToFormat] = useState<FileFormat>('csv')
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [logMessages, setLogMessages] = useState<string[]>([])
  const [isProcessing, setIsProcessing] = useState(false)

  // CSV配置
  const [csvConfig, setCsvConfig] = useState<CSVConfig>({
    delimiter: ',',
    encoding: 'UTF-8',
    includeHeader: true
  })

  // JSON配置
  const [jsonConfig, setJsonConfig] = useState<JSONConfig>({
    format: 'records',
    pretty: true,
    keyColumn: ''
  })

  // HTML配置
  const [htmlConfig, setHtmlConfig] = useState<HTMLConfig>({
    includeStyles: true,
    tableClass: 'table',
    responsive: true
  })

  const fileInputRef = useRef<HTMLInputElement>(null)

  // 添加日志
  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    const prefix = { info: 'ℹ️', success: '✅', warning: '⚠️', error: '❌' }[type]
    setLogMessages(prev => [...prev, `[${timestamp}] ${prefix} ${message}`])
  }

  // 检测文件格式
  const detectFileFormat = (fileName: string): FileFormat => {
    const ext = fileName.split('.').pop()?.toLowerCase()
    if (ext === 'xlsx' || ext === 'xls') return 'xlsx'
    if (ext === 'csv') return 'csv'
    if (ext === 'json') return 'json'
    if (ext === 'html' || ext === 'htm') return 'html'
    if (ext === 'txt') return 'txt'
    return 'xlsx'
  }

  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0]
    if (!uploadedFile) return

    setFile(uploadedFile)
    setLogMessages([])
    setFileData(null)
    setSheetNames([])

    const detectedFormat = detectFileFormat(uploadedFile.name)
    setFromFormat(detectedFormat)

    addLog(`Reading file: ${uploadedFile.name}`, 'info')

    try {
      const data = await uploadedFile.arrayBuffer()
      
      if (detectedFormat === 'xlsx') {
        // 读取Excel
        const workbook = XLSX.read(data, {
          type: 'array',
          cellStyles: true,
          cellDates: true,
        })

        setSheetNames(workbook.SheetNames)
        setSelectedSheet(workbook.SheetNames[0])

        const worksheet = workbook.Sheets[workbook.SheetNames[0]]
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]
        setFileData(jsonData)

        addLog(`✓ Excel file read successfully, ${workbook.SheetNames.length} sheets`, 'success')
        addLog(`✓ Current sheet: ${workbook.SheetNames[0]}, ${jsonData.length} rows of data`, 'success')
      } else if (detectedFormat === 'csv') {
        // 读取CSV
        const text = new TextDecoder(csvConfig.encoding === 'GBK' ? 'gbk' : 'utf-8').decode(data)
        const lines = text.split('\n').map(line => line.split(csvConfig.delimiter))
        setFileData(lines)
        addLog(`✓ 成功读取 CSV 文件，${lines.length} 行数据`, 'success')
      } else if (detectedFormat === 'json') {
        // 读取JSON
        const text = new TextDecoder('utf-8').decode(data)
        const jsonData = JSON.parse(text)
        
        // 转换为二维数组
        if (Array.isArray(jsonData)) {
          if (jsonData.length > 0 && typeof jsonData[0] === 'object') {
            const headers = Object.keys(jsonData[0])
            const rows = [headers, ...jsonData.map(obj => headers.map(key => obj[key]))]
            setFileData(rows)
            addLog(`✓ JSON file read successfully, ${jsonData.length} records`, 'success')
          } else {
            setFileData([jsonData])
            addLog(`✓ JSON array read successfully`, 'success')
          }
        } else {
          const headers = Object.keys(jsonData)
          const values = Object.values(jsonData)
          setFileData([headers, values])
          addLog(`✓ JSON object read successfully`, 'success')
        }
      } else if (detectedFormat === 'html') {
        // 读取HTML表格
        const text = new TextDecoder('utf-8').decode(data)
        const parser = new DOMParser()
        const doc = parser.parseFromString(text, 'text/html')
        const table = doc.querySelector('table')
        
        if (table) {
          const rows: any[][] = []
          table.querySelectorAll('tr').forEach(tr => {
            const row: any[] = []
            tr.querySelectorAll('td, th').forEach(cell => {
              row.push(cell.textContent || '')
            })
            rows.push(row)
          })
          setFileData(rows)
          addLog(`✓ HTML table read successfully, ${rows.length} rows of data`, 'success')
        } else {
          throw new Error('No table found in HTML file')
        }
      }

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

    try {
      const data = await file.arrayBuffer()
      const workbook = XLSX.read(data, { type: 'array' })
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]
      setFileData(jsonData)

      addLog(`Switched to sheet: ${sheetName}, ${jsonData.length} rows of data`, 'info')
    } catch (error) {
      addLog(`Sheet switch failed: ${error}`, 'error')
    }
  }

  // 开始转换
  const handleConvert = async () => {
    if (!fileData || !file) {
      addLog('Please upload file first', 'warning')
      return
    }

    setIsProcessing(true)
    addLog(`Starting conversion: ${fromFormat.toUpperCase()} → ${toFormat.toUpperCase()}`, 'info')

    try {
      let blob: Blob
      let fileName: string

      switch (toFormat) {
        case 'xlsx':
          blob = await convertToExcel()
          fileName = `${file.name.split('.')[0]}.xlsx`
          break
        case 'csv':
          blob = await convertToCSV()
          fileName = `${file.name.split('.')[0]}.csv`
          break
        case 'json':
          blob = await convertToJSON()
          fileName = `${file.name.split('.')[0]}.json`
          break
        case 'html':
          blob = await convertToHTML()
          fileName = `${file.name.split('.')[0]}.html`
          break
        case 'txt':
          blob = await convertToTXT()
          fileName = `${file.name.split('.')[0]}.txt`
          break
        default:
          throw new Error('Unsupported target format')
      }

      // 下载文件
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = fileName
      a.click()
      URL.revokeObjectURL(url)

      addLog(`✓ Conversion completed! File downloaded: ${fileName}`, 'success')
    } catch (error) {
      addLog(`✗ Conversion failed: ${error}`, 'error')
    } finally {
      setIsProcessing(false)
    }
  }

  // 转换为Excel
  const convertToExcel = async (): Promise<Blob> => {
    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet(fileData!)
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

    const wbout = XLSX.write(workbook, {
      bookType: 'xlsx',
      type: 'array',
      bookSST: true,
      compression: true
    })

    return new Blob([wbout], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    })
  }

  // 转换为CSV
  const convertToCSV = async (): Promise<Blob> => {
    const data = csvConfig.includeHeader ? fileData! : fileData!.slice(1)
    const csvText = data.map(row => 
      row.map(cell => {
        const str = String(cell || '')
        // 如果包含分隔符、引号或换行符，需要用引号包裹
        if (str.includes(csvConfig.delimiter) || str.includes('"') || str.includes('\n')) {
          return `"${str.replace(/"/g, '""')}"`
        }
        return str
      }).join(csvConfig.delimiter)
    ).join('\n')

    // 处理编码
    if (csvConfig.encoding === 'GBK') {
      // Note: Browser doesn't natively support GBK encoding, using UTF-8 as alternative
      // For true GBK encoding, additional library is needed
      addLog('⚠️ Browser doesn\'t natively support GBK encoding, using UTF-8 as alternative', 'warning')
    }
    
    const encoder = new TextEncoder()
    const blobData = encoder.encode(csvText)

    return new Blob([blobData], { type: 'text/csv;charset=utf-8;' })
  }

  // 转换为JSON
  const convertToJSON = async (): Promise<Blob> => {
    let jsonData: any

    if (jsonConfig.format === 'array') {
      // 纯二维数组
      jsonData = fileData
    } else if (jsonConfig.format === 'records') {
      // 对象数组（第一行作为键）
      const headers = fileData![0]
      jsonData = fileData!.slice(1).map(row => {
        const obj: any = {}
        headers.forEach((header, index) => {
          obj[header] = row[index]
        })
        return obj
      })
    } else if (jsonConfig.format === 'object') {
      // 以某列为key的对象
      const headers = fileData![0]
      const keyIndex = jsonConfig.keyColumn 
        ? headers.indexOf(jsonConfig.keyColumn) 
        : 0

      jsonData = {}
      fileData!.slice(1).forEach(row => {
        const key = row[keyIndex]
        const obj: any = {}
        headers.forEach((header, index) => {
          obj[header] = row[index]
        })
        jsonData[key] = obj
      })
    }

    const jsonText = jsonConfig.pretty 
      ? JSON.stringify(jsonData, null, 2) 
      : JSON.stringify(jsonData)

    return new Blob([jsonText], { type: 'application/json;charset=utf-8;' })
  }

  // 转换为HTML
  const convertToHTML = async (): Promise<Blob> => {
    const styles = htmlConfig.includeStyles ? `
<style>
  body { 
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; 
    padding: 20px; 
    background: #f5f5f5;
  }
  .${htmlConfig.tableClass} { 
    width: 100%; 
    border-collapse: collapse; 
    background: white;
    box-shadow: 0 1px 3px rgba(0,0,0,0.1);
  }
  .${htmlConfig.tableClass} th { 
    background: #000; 
    color: white; 
    padding: 12px; 
    text-align: left; 
    font-weight: 600;
    border: 1px solid #ddd;
  }
  .${htmlConfig.tableClass} td { 
    padding: 10px 12px; 
    border: 1px solid #ddd; 
  }
  .${htmlConfig.tableClass} tr:nth-child(even) { 
    background: #f9f9f9; 
  }
  .${htmlConfig.tableClass} tr:hover { 
    background: #f0f0f0; 
  }
  ${htmlConfig.responsive ? `
  @media (max-width: 768px) {
    .${htmlConfig.tableClass} { font-size: 14px; }
    .${htmlConfig.tableClass} th, .${htmlConfig.tableClass} td { padding: 8px; }
  }
  ` : ''}
</style>
` : ''

    const tableRows = fileData!.map((row, index) => {
      const tag = index === 0 ? 'th' : 'td'
      return `  <tr>\n${row.map(cell => `    <${tag}>${cell || ''}</${tag}>`).join('\n')}\n  </tr>`
    }).join('\n')

    const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Converted Table</title>${styles}
</head>
<body>
  <table class="${htmlConfig.tableClass}">
${tableRows}
  </table>
</body>
</html>`

    return new Blob([html], { type: 'text/html;charset=utf-8;' })
  }

  // 转换为TXT
  const convertToTXT = async (): Promise<Blob> => {
    const txtText = fileData!.map(row => 
      row.map(cell => String(cell || '')).join('\t')
    ).join('\n')

    return new Blob([txtText], { type: 'text/plain;charset=utf-8;' })
  }

  const getFormatIcon = (format: FileFormat) => {
    switch (format) {
      case 'xlsx': return <FileSpreadsheet size={20} />
      case 'csv': return <FileText size={20} />
      case 'json': return <Code size={20} />
      case 'html': return <FileCode size={20} />
      case 'txt': return <FileText size={20} />
    }
  }

  const getFormatLabel = (format: FileFormat) => {
    return { xlsx: 'Excel', csv: 'CSV', json: 'JSON', html: 'HTML', txt: 'TXT' }[format]
  }

  return (
    <div className="space-y-8">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-black transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv,.json,.html,.txt"
          onChange={handleFileUpload}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <Upload className="mx-auto mb-4 text-gray-400" size={48} strokeWidth={1.5} />
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUpload')}</p>
          <p className="text-sm text-gray-500">
            Support Excel (.xlsx, .xls), CSV, JSON, HTML, TXT formats
          </p>
        </label>
      </div>

      {/* 文件信息 */}
      {file && fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold">{file.name}</h3>
              <p className="text-sm text-gray-600 mt-1">
                {fileData.length} rows × {fileData[0]?.length || 0} columns
              </p>
            </div>
            <div className="flex items-center space-x-2 px-3 py-1 bg-gray-100 rounded">
              {getFormatIcon(fromFormat)}
              <span className="text-sm font-medium">{getFormatLabel(fromFormat)}</span>
            </div>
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

      {/* 转换配置 */}
      {fileData && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-6">
          <h3 className="text-lg font-bold">Conversion Settings</h3>

          {/* 目标格式 */}
          <div>
            <label className="block text-sm font-medium mb-3">Target Format</label>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {(['xlsx', 'csv', 'json', 'html', 'txt'] as FileFormat[]).map(format => (
                <button
                  key={format}
                  onClick={() => setToFormat(format)}
                  disabled={format === fromFormat}
                  className={`flex flex-col items-center space-y-2 p-4 border rounded-lg transition-all ${
                    toFormat === format
                      ? 'border-black bg-black text-white'
                      : format === fromFormat
                      ? 'border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  {getFormatIcon(format)}
                  <span className="text-sm font-medium">{getFormatLabel(format)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* CSV选项 */}
          {toFormat === 'csv' && (
            <div className="border-t border-gray-200 pt-6 space-y-4">
              <h4 className="font-medium">CSV Options</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Delimiter</label>
                  <select
                    value={csvConfig.delimiter}
                    onChange={(e) => setCsvConfig(prev => ({ ...prev, delimiter: e.target.value as any }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value=",">Comma (,)</option>
                    <option value=";">Semicolon (;)</option>
                    <option value="\t">Tab</option>
                    <option value="|">Pipe (|)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">Encoding</label>
                  <select
                    value={csvConfig.encoding}
                    onChange={(e) => setCsvConfig(prev => ({ ...prev, encoding: e.target.value as any }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="UTF-8">UTF-8</option>
                    <option value="GBK">GBK (not fully supported)</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="csvHeader"
                  checked={csvConfig.includeHeader}
                  onChange={(e) => setCsvConfig(prev => ({ ...prev, includeHeader: e.target.checked }))}
                />
                <label htmlFor="csvHeader" className="text-sm">Include Header Row</label>
              </div>
            </div>
          )}

          {/* JSON选项 */}
          {toFormat === 'json' && (
            <div className="border-t border-gray-200 pt-6 space-y-4">
              <h4 className="font-medium">JSON Options</h4>
              
              <div>
                <label className="block text-sm font-medium mb-2">Format</label>
                <select
                  value={jsonConfig.format}
                  onChange={(e) => setJsonConfig(prev => ({ ...prev, format: e.target.value as any }))}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="records">Array of Objects (Recommended)</option>
                  <option value="array">2D Array</option>
                  <option value="object">键值对象</option>
                </select>
              </div>

              {jsonConfig.format === 'object' && (
                <div>
                  <label className="block text-sm font-medium mb-2">键列</label>
                  <select
                    value={jsonConfig.keyColumn}
                    onChange={(e) => setJsonConfig(prev => ({ ...prev, keyColumn: e.target.value }))}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  >
                    <option value="">第一列</option>
                    {fileData[0].map((header, index) => (
                      <option key={index} value={header}>{header || `列${index + 1}`}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="jsonPretty"
                  checked={jsonConfig.pretty}
                  onChange={(e) => setJsonConfig(prev => ({ ...prev, pretty: e.target.checked }))}
                />
                <label htmlFor="jsonPretty" className="text-sm">格式化输出（易读）</label>
              </div>
            </div>
          )}

          {/* HTML选项 */}
          {toFormat === 'html' && (
            <div className="border-t border-gray-200 pt-6 space-y-4">
              <h4 className="font-medium">HTML 选项</h4>
              
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="htmlStyles"
                    checked={htmlConfig.includeStyles}
                    onChange={(e) => setHtmlConfig(prev => ({ ...prev, includeStyles: e.target.checked }))}
                  />
                  <label htmlFor="htmlStyles" className="text-sm">包含样式</label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="htmlResponsive"
                    checked={htmlConfig.responsive}
                    onChange={(e) => setHtmlConfig(prev => ({ ...prev, responsive: e.target.checked }))}
                  />
                  <label htmlFor="htmlResponsive" className="text-sm">响应式设计</label>
                </div>
              </div>
            </div>
          )}

          {/* 转换按钮 */}
          <div className="border-t border-gray-200 pt-6">
            <button
              onClick={handleConvert}
              disabled={isProcessing || !fileData}
              className="w-full flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download size={20} strokeWidth={1.5} />
              <span>
                {isProcessing 
                  ? '转换中...' 
                  : `转换为 ${getFormatLabel(toFormat)}`
                }
              </span>
            </button>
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
          <p><strong>Excel → CSV：</strong>适合导入其他系统或数据库</p>
          <p><strong>Excel → JSON：</strong>适合前端开发或API接口</p>
          <p><strong>Excel → HTML：</strong>适合网页展示或邮件发送</p>
          <p><strong>CSV/JSON → Excel：</strong>格式美化，方便编辑</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ 数据仅在浏览器本地处理，不会上传至服务器
          </p>
        </div>
      </div>
    </div>
  )
}

