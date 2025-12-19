/**
 * 列操作工具 - 类型定义
 */

export type ColumnOperation = 
  | 'delete'
  | 'rename'
  | 'split'
  | 'merge'
  | 'copy'
  | 'calculate'
  | 'reorder'

/**
 * 列配置
 */
export interface ColumnConfig {
  name: string
  originalName: string
  index: number
  selected: boolean
  visible: boolean
}

/**
 * 拆分配置
 */
export interface SplitConfig {
  columnIndex: number
  columnName: string
  delimiter: string
  maxSplits?: number
  newNames: string[]
}

/**
 * 合并配置
 */
export interface MergeConfig {
  columnIndices: number[]
  columnNames: string[]
  newName: string
  delimiter: string
}

/**
 * 计算列配置
 */
export interface CalculateConfig {
  newName: string
  expression: string
  type: 'arithmetic' | 'concat' | 'condition'
}

/**
 * 操作历史
 */
export interface OperationHistory {
  id: string
  type: ColumnOperation
  description: string
  timestamp: number
  canUndo: boolean
}

/**
 * 处理结果
 */
export interface ProcessResult {
  headers: string[]
  data: any[][]
  operations: OperationHistory[]
  message: string
}


