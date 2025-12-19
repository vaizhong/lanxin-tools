/**
 * 数据清洗工具 - 类型定义
 */

/**
 * 清洗操作类型
 */
export type CleanOperation = 
  | 'remove_empty_rows'      // 删除空行
  | 'remove_empty_cols'      // 删除空列
  | 'trim_spaces'            // 去除前后空格
  | 'normalize_dates'        // 统一日期格式
  | 'normalize_phones'       // 统一手机号格式
  | 'remove_special_chars'   // 去除特殊字符
  | 'case_convert'           // 大小写转换
  | 'replace_content'        // 替换内容
  | 'normalize_numbers'      // 数字格式规范
  | 'remove_duplicates'      // 删除重复空格

/**
 * 大小写转换类型
 */
export type CaseConvert = 'upper' | 'lower' | 'title'

/**
 * 日期格式
 */
export type DateFormat = 
  | 'YYYY-MM-DD'
  | 'YYYY/MM/DD'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'YYYY年MM月DD日'

/**
 * 手机号格式
 */
export type PhoneFormat = 
  | '138****8888'      // 中间4位隐藏
  | '13812345678'      // 11位数字
  | '138-1234-5678'    // 带横杠

/**
 * 清洗配置
 */
export interface CleanConfig {
  operations: Set<CleanOperation>
  caseConvert?: CaseConvert
  dateFormat?: DateFormat
  phoneFormat?: PhoneFormat
  replaceFrom?: string
  replaceTo?: string
  targetColumns?: string[]  // 只处理指定列，空则全部
}

/**
 * 清洗结果
 */
export interface CleanResult {
  originalRows: number
  originalCols: number
  cleanedRows: number
  cleanedCols: number
  removedRows: number
  removedCols: number
  cellsModified: number
  operations: string[]
  timeElapsed: number
}


