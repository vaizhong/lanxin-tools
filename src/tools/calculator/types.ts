/**
 * 公式计算器 - 类型定义
 */

export type FormulaType = 
  | 'arithmetic'    // 四则运算
  | 'percentage'    // 百分比
  | 'growth'        // 增长率
  | 'ratio'         // 占比
  | 'custom'        // 自定义公式

/**
 * 计算配置
 */
export interface CalculationConfig {
  id: string
  name: string
  type: FormulaType
  formula: string
  outputColumn: string
  outputMode: 'new' | 'replace'
  replaceColumn?: string
}

/**
 * 计算结果
 */
export interface CalculationResult {
  totalRows: number
  successRows: number
  errorRows: number
  errors: CalculationError[]
  timeElapsed: number
}

/**
 * 计算错误
 */
export interface CalculationError {
  row: number
  formula: string
  value: any
  error: string
}


