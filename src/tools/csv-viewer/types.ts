/**
 * CSV查看器/编辑器 - 类型定义
 */

/**
 * CSV解析配置
 */
export interface CSVParseConfig {
  delimiter: ',' | ';' | '\t' | '|' | 'auto'
  encoding: 'UTF-8' | 'GBK' | 'auto'
  hasHeader: boolean
  skipEmptyLines: boolean
}

/**
 * 列配置
 */
export interface ColumnConfig {
  index: number
  name: string
  type: 'text' | 'number' | 'date' | 'boolean'
  width?: number
  visible: boolean
  sortable: boolean
  filterable: boolean
}

/**
 * 排序配置
 */
export interface SortConfig {
  columnIndex: number
  direction: 'asc' | 'desc'
}

/**
 * 筛选配置
 */
export interface FilterConfig {
  columnIndex: number
  operator: 'equals' | 'contains' | 'startsWith' | 'endsWith' | 'greaterThan' | 'lessThan' | 'between'
  value: string | number | [number, number]
  caseSensitive: boolean
}

/**
 * 编辑操作
 */
export interface EditOperation {
  rowIndex: number
  columnIndex: number
  oldValue: string
  newValue: string
  timestamp: number
}

/**
 * CSV数据
 */
export interface CSVData {
  headers: string[]
  rows: string[][]
  totalRows: number
  totalColumns: number
}

/**
 * 导出格式
 */
export type ExportFormat = 'csv' | 'excel' | 'json'

/**
 * 导出配置
 */
export interface ExportConfig {
  format: ExportFormat
  includeHeaders: boolean
  delimiter?: ',' | ';' | '\t'
  encoding?: 'UTF-8' | 'GBK'
  jsonFormat?: 'array' | 'records'
  jsonPretty?: boolean
}

