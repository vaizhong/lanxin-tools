/**
 * 数据筛选工具 - 类型定义
 */

/**
 * 筛选条件类型
 */
export type FilterType = 
  | 'contains'      // 包含文本
  | 'not_contains'  // 不包含文本
  | 'equals'        // 等于
  | 'not_equals'    // 不等于
  | 'starts_with'   // 开头是
  | 'ends_with'     // 结尾是
  | 'greater_than'  // 大于
  | 'less_than'     // 小于
  | 'between'       // 介于之间
  | 'is_empty'      // 为空
  | 'not_empty'     // 不为空
  | 'regex'         // 正则表达式
  | 'date_range'    // 日期范围

/**
 * 逻辑运算符
 */
export type LogicOperator = 'AND' | 'OR'

/**
 * 单个筛选条件
 */
export interface FilterCondition {
  id: string
  column: string
  type: FilterType
  value: string
  value2?: string           // 用于between和date_range
  caseSensitive?: boolean
}

/**
 * 筛选配置
 */
export interface FilterConfig {
  conditions: FilterCondition[]
  logic: LogicOperator
  outputFileName: string
}

/**
 * 筛选结果
 */
export interface FilterResult {
  originalRows: number
  filteredRows: number
  removedRows: number
  filterRate: number        // 筛选率
  matchedConditions: number
  timeElapsed: number
}

/**
 * 筛选统计
 */
export interface FilterStats {
  column: string
  matched: number
  total: number
  percentage: number
}


