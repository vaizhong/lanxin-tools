/**
 * 数据生成器 - 类型定义
 */

export type DataType = 
  | 'name_cn'        // 中文姓名
  | 'name_en'        // 英文姓名
  | 'phone'          // 手机号
  | 'email'          // 邮箱
  | 'idcard'         // 身份证号
  | 'address'        // 地址
  | 'company'        // 公司名
  | 'number'         // 随机数字
  | 'date'           // 日期
  | 'text'           // 随机文本
  | 'boolean'        // 布尔值
  | 'uuid'           // UUID
  | 'custom'         // 自定义列表

/**
 * 列配置
 */
export interface ColumnConfig {
  id: string
  name: string
  type: DataType
  config: ColumnTypeConfig
}

/**
 * 列类型配置
 */
export interface ColumnTypeConfig {
  // 数字配置
  min?: number
  max?: number
  decimals?: number
  
  // 日期配置
  startDate?: string
  endDate?: string
  format?: string
  
  // 文本配置
  minLength?: number
  maxLength?: number
  
  // 自定义列表
  customList?: string[]
}

/**
 * 生成配置
 */
export interface GenerateConfig {
  rowCount: number
  columns: ColumnConfig[]
}

/**
 * 生成结果
 */
export interface GenerateResult {
  rowCount: number
  columnCount: number
  timeElapsed: number
  data: any[][]
  headers: string[]
}


