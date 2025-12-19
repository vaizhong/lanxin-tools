/**
 * Excel合并工具 - 类型定义
 */

/**
 * 合并模式
 */
export type MergeMode = 
  | 'vertical'    // 纵向合并（追加行）
  | 'horizontal'  // 横向合并（追加列）
  | 'sheets'      // 多Sheet合并到一个Sheet
  | 'preserve'    // 保留各自Sheet（多文件→多Sheet）

/**
 * 文件信息
 */
export interface FileInfo {
  file: File
  name: string
  sheets: string[]
  rowCount: number
  colCount: number
  selected: boolean
  sheetToMerge?: string  // 选择要合并的Sheet
}

/**
 * 合并配置
 */
export interface MergeConfig {
  mode: MergeMode
  keepHeader: boolean
  outputFileName: string
  selectedFiles: FileInfo[]
}

/**
 * 合并进度信息
 */
export interface MergeProgress {
  current: number
  total: number
  currentFileName: string
  status: 'idle' | 'processing' | 'completed' | 'error'
  message: string
}

/**
 * 合并结果
 */
export interface MergeResult {
  success: boolean
  rowCount: number
  colCount: number
  sheetCount: number
  message: string
  warnings: string[]
}


