/**
 * 模板填充工具 - 类型定义
 */

/**
 * 占位符信息
 */
export interface Placeholder {
  name: string
  positions: PlaceholderPosition[]
  mapped: boolean
  mappedColumn?: string
}

/**
 * 占位符位置
 */
export interface PlaceholderPosition {
  sheet: string
  cell: string
  row: number
  col: number
}

/**
 * 字段映射
 */
export interface FieldMapping {
  placeholder: string
  dataColumn: string
  format?: string
}

/**
 * 模板信息
 */
export interface TemplateInfo {
  name: string
  sheets: string[]
  placeholders: Placeholder[]
  workbook: any
}

/**
 * 数据源信息
 */
export interface DataSourceInfo {
  name: string
  headers: string[]
  data: any[][]
  rowCount: number
}

/**
 * 生成配置
 */
export interface GenerateConfig {
  namingPattern: string  // 文件命名模式，如 "合同_{姓名}_{日期}"
  useSequence: boolean   // 是否使用序号
  startNumber: number    // 起始序号
}

/**
 * 生成结果
 */
export interface GenerateResult {
  totalFiles: number
  successCount: number
  failedCount: number
  timeElapsed: number
  files: GeneratedFile[]
}

/**
 * 生成的文件
 */
export interface GeneratedFile {
  name: string
  data: any
  index: number
}


