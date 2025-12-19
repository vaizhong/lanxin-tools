/**
 * 格式转换工具 - 类型定义
 */

/**
 * 支持的文件格式
 */
export type FileFormat = 'xlsx' | 'csv' | 'json' | 'html' | 'txt'

/**
 * 转换方向
 */
export interface ConversionDirection {
  from: FileFormat
  to: FileFormat
}

/**
 * CSV配置
 */
export interface CSVConfig {
  delimiter: ',' | ';' | '\t' | '|'
  encoding: 'UTF-8' | 'GBK'
  includeHeader: boolean
}

/**
 * JSON配置
 */
export interface JSONConfig {
  format: 'array' | 'object' | 'records'
  pretty: boolean
  keyColumn?: string  // 当format为'object'时，使用哪列作为key
}

/**
 * HTML配置
 */
export interface HTMLConfig {
  includeStyles: boolean
  tableClass: string
  responsive: boolean
}

/**
 * 转换配置
 */
export interface ConversionConfig {
  from: FileFormat
  to: FileFormat
  csvConfig?: CSVConfig
  jsonConfig?: JSONConfig
  htmlConfig?: HTMLConfig
  sheetName?: string  // 对于多Sheet的Excel，选择哪个Sheet
}

/**
 * 转换结果
 */
export interface ConversionResult {
  success: boolean
  fileName: string
  fileSize: number
  rowCount: number
  colCount: number
  message: string
  warnings: string[]
}


