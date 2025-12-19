/**
 * 数据分类工具 - 类型定义
 */

/**
 * 分类模式
 */
export type CategoryMode =
  | 'single'     // 按单列值分类
  | 'multiple'   // 按多列组合分类
  | 'range'      // 按数值区间分类
  | 'custom'     // 自定义规则分类

/**
 * 输出模式
 */
export type OutputMode =
  | 'sheets'     // 单文件多Sheet
  | 'files'      // 多文件
  | 'both'       // 两者都生成

/**
 * 数值区间规则
 */
export interface RangeRule {
  id: string
  name: string
  min: number
  max: number
  includeMin: boolean
  includeMax: boolean
}

/**
 * 自定义规则
 */
export interface CustomRule {
  id: string
  name: string
  column: string
  operator: 'equals' | 'contains' | 'starts_with' | 'ends_with' | 'regex'
  value: string
}

/**
 * 分类配置
 */
export interface CategoryConfig {
  mode: CategoryMode
  columns: string[]           // 分类列（single/multiple模式）
  rangeColumn?: string        // 数值列（range模式）
  rangeRules: RangeRule[]     // 区间规则
  customRules: CustomRule[]   // 自定义规则
  outputMode: OutputMode
  includeUncategorized: boolean  // 是否包含未分类数据
  generateSummary: boolean    // 是否生成汇总表
}

/**
 * 分类结果
 */
export interface CategoryResult {
  totalRows: number
  categorizedRows: number
  uncategorizedRows: number
  categoryCount: number
  categories: CategoryInfo[]
  timeElapsed: number
}

/**
 * 单个分类信息
 */
export interface CategoryInfo {
  name: string
  count: number
  percentage: number
  data: any[][]
}


