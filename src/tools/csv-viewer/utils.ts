/**
 * CSV查看器/编辑器 - 工具函数
 */

import * as XLSX from 'xlsx'
import type { CSVParseConfig, CSVData, ExportConfig } from './types'

/**
 * 检测CSV分隔符
 */
export function detectDelimiter(text: string): ',' | ';' | '\t' | '|' {
  const lines = text.split('\n').slice(0, 10) // 检查前10行
  const delimiters: Array<',' | ';' | '\t' | '|'> = [',', ';', '\t', '|']
  const scores = delimiters.map(d => {
    let score = 0
    lines.forEach(line => {
      const count = (line.match(new RegExp(`\\${d}`, 'g')) || []).length
      if (count > 0) score += count
    })
    return score
  })
  
  const maxScore = Math.max(...scores)
  const index = scores.indexOf(maxScore)
  return delimiters[index] || ','
}

/**
 * 检测文件编码
 */
export async function detectEncoding(file: File): Promise<'UTF-8' | 'GBK'> {
  try {
    const buffer = await file.slice(0, 1024).arrayBuffer()
    const uint8Array = new Uint8Array(buffer)
    
    // 检查BOM
    if (uint8Array[0] === 0xEF && uint8Array[1] === 0xBB && uint8Array[2] === 0xBF) {
      return 'UTF-8'
    }
    
    // 简单检测：如果包含非ASCII字符且不是UTF-8，可能是GBK
    // 这里简化处理，默认UTF-8
    return 'UTF-8'
  } catch {
    return 'UTF-8'
  }
}

/**
 * 解析CSV文件
 */
export async function parseCSV(
  file: File,
  config: CSVParseConfig
): Promise<CSVData> {
  const text = await file.text()
  
  // 检测分隔符
  const delimiter = config.delimiter === 'auto' 
    ? detectDelimiter(text)
    : config.delimiter
  
  // 检测编码
  let encoding = config.encoding
  if (encoding === 'auto') {
    encoding = await detectEncoding(file)
  }
  
  // 解码文本
  let decodedText = text
  if (encoding === 'GBK') {
    // 浏览器环境无法直接解码GBK，需要提示用户
    // 这里假设已经是UTF-8
    decodedText = text
  }
  
  // 分割行
  const lines = decodedText.split(/\r?\n/)
  
  // 过滤空行
  const filteredLines = config.skipEmptyLines
    ? lines.filter(line => line.trim().length > 0)
    : lines
  
  // 解析数据
  const rows: string[][] = []
  filteredLines.forEach(line => {
    const row: string[] = []
    let current = ''
    let inQuotes = false
    
    for (let i = 0; i < line.length; i++) {
      const char = line[i]
      
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          // 转义的双引号
          current += '"'
          i++
        } else {
          // 切换引号状态
          inQuotes = !inQuotes
        }
      } else if (char === delimiter && !inQuotes) {
        // 分隔符
        row.push(current)
        current = ''
      } else {
        current += char
      }
    }
    
    // 添加最后一个字段
    row.push(current)
    rows.push(row)
  })
  
  // 确定列数（使用第一行的列数）
  const columnCount = rows.length > 0 ? rows[0].length : 0
  
  // 标准化行长度
  rows.forEach(row => {
    while (row.length < columnCount) {
      row.push('')
    }
    if (row.length > columnCount) {
      row.splice(columnCount)
    }
  })
  
  // 提取表头
  let headers: string[] = []
  let dataRows: string[][] = rows
  
  if (config.hasHeader && rows.length > 0) {
    headers = rows[0]
    dataRows = rows.slice(1)
  } else {
    headers = Array.from({ length: columnCount }, (_, i) => `列${i + 1}`)
  }
  
  return {
    headers,
    rows: dataRows,
    totalRows: dataRows.length,
    totalColumns: columnCount,
  }
}

/**
 * 导出为CSV
 */
export function exportToCSV(
  data: CSVData,
  config: ExportConfig
): Blob {
  const delimiter = (config.delimiter || ',') as ',' | ';' | '\t' | '|'
  const lines: string[] = []
  
  // 添加表头
  if (config.includeHeaders) {
    lines.push(data.headers.map(h => `"${h.replace(/"/g, '""')}"`).join(delimiter))
  }
  
  // 添加数据行
  data.rows.forEach(row => {
    lines.push(row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(delimiter))
  })
  
  const content = lines.join('\n')
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  return blob
}

/**
 * 导出为Excel
 */
export function exportToExcel(data: CSVData): Blob {
  const workbook = XLSX.utils.book_new()
  const worksheet = XLSX.utils.aoa_to_sheet([
    data.headers,
    ...data.rows,
  ])
  
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')
  
  const excelBuffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
  return new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

/**
 * 导出为JSON
 */
export function exportToJSON(
  data: CSVData,
  config: ExportConfig
): Blob {
  let json: any
  
  if (config.jsonFormat === 'records') {
    // 对象数组格式
    json = data.rows.map(row => {
      const obj: Record<string, string> = {}
      data.headers.forEach((header, index) => {
        obj[header] = row[index] || ''
      })
      return obj
    })
  } else {
    // 二维数组格式
    json = [data.headers, ...data.rows]
  }
  
  const content = config.jsonPretty
    ? JSON.stringify(json, null, 2)
    : JSON.stringify(json)
  
  return new Blob([content], { type: 'application/json;charset=utf-8;' })
}

/**
 * 下载文件
 */
export function downloadFile(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

