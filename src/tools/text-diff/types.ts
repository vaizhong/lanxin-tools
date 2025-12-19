/**
 * 文本差异对比工具 - 类型定义
 */

/**
 * 差异类型
 */
export type DiffType = 'equal' | 'delete' | 'insert'

/**
 * 差异块
 */
export interface DiffBlock {
  type: DiffType
  text: string
  lineNumber?: number
}

/**
 * 行差异
 */
export interface LineDiff {
  oldLineNumber: number | null
  newLineNumber: number | null
  oldText: string
  newText: string
  type: 'equal' | 'delete' | 'insert' | 'modify'
  changes: DiffBlock[]
}

/**
 * 对比模式
 */
export type CompareMode = 'side-by-side' | 'unified' | 'inline'

/**
 * 对比配置
 */
export interface DiffConfig {
  mode: CompareMode
  ignoreWhitespace: boolean
  ignoreCase: boolean
  ignoreLineEndings: boolean
  contextLines: number
  showLineNumbers: boolean
  wordWrap: boolean
}

/**
 * 对比结果
 */
export interface DiffResult {
  oldText: string
  newText: string
  lineDiffs: LineDiff[]
  statistics: {
    totalLines: number
    addedLines: number
    deletedLines: number
    modifiedLines: number
    unchangedLines: number
  }
}

/**
 * 导出格式
 */
export type ExportFormat = 'html' | 'txt' | 'json'

