/**
 * 数据验证工具 - 类型定义
 */

export type ValidationType = 
  | 'required'      // 必填项
  | 'type'          // 数据类型
  | 'range'         // 数值范围
  | 'length'        // 长度限制
  | 'pattern'       // 正则表达式
  | 'unique'        // 唯一性
  | 'custom'        // 自定义规则

export type DataType = 
  | 'number'
  | 'date'
  | 'email'
  | 'phone'
  | 'url'
  | 'idcard'

/**
 * 验证规则
 */
export interface ValidationRule {
  id: string
  column: string
  type: ValidationType
  enabled: boolean
  config: RuleConfig
  message: string
}

/**
 * 规则配置
 */
export interface RuleConfig {
  // type验证
  dataType?: DataType
  
  // range验证
  min?: number
  max?: number
  
  // length验证
  minLength?: number
  maxLength?: number
  
  // pattern验证
  pattern?: string
  
  // custom验证
  customFn?: string
}

/**
 * 验证错误
 */
export interface ValidationError {
  row: number
  column: string
  columnIndex: number
  rule: ValidationRule
  value: any
  message: string
  severity: 'error' | 'warning'
}

/**
 * 验证结果
 */
export interface ValidationResult {
  totalRows: number
  passedRows: number
  errorRows: number
  warningRows: number
  errors: ValidationError[]
  timeElapsed: number
}

/**
 * 验证统计
 */
export interface ValidationStats {
  ruleId: string
  ruleName: string
  errorCount: number
  affectedRows: number[]
}


