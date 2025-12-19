/**
 * 数据关联工具 (VLOOKUP) - 类型定义
 * 
 * 实现类似SQL JOIN的功能，支持Left/Right/Inner/Outer Join
 */

export type JoinType = 'left' | 'right' | 'inner' | 'outer'
export type MatchMode = 'exact' | 'fuzzy'

/**
 * 连接配置
 */
export interface JoinConfig {
  joinType: JoinType
  matchMode: MatchMode
  mainKeyColumns: string[]      // 主表关键列
  lookupKeyColumns: string[]    // 查找表关键列
  mainColumns: string[]         // 主表选中列
  lookupColumns: string[]       // 查找表选中列
  ignoreCase: boolean
  trimSpaces: boolean
  similarityThreshold: number   // 模糊匹配阈值 (0-1)
  unmatchedValue: string        // 未匹配填充值
  exportUnmatched: boolean      // 是否导出未匹配数据
}

/**
 * 文件信息
 */
export interface FileInfo {
  name: string
  sheetName: string
  sheets: string[]
  rows: number
  columns: number
  headers: string[]
  data: any[][]
}

/**
 * 连接结果
 */
export interface JoinResult {
  totalRows: number
  matchedRows: number
  unmatchedRows: number
  matchRate: number
  timeElapsed: number
  resultData: any[][]
  resultHeaders: string[]
  unmatchedData: any[][]
  unmatchedHeaders: string[]
}

/**
 * 处理日志
 */
export interface ProcessLog {
  timestamp: string
  type: 'info' | 'warning' | 'error' | 'success'
  message: string
}


