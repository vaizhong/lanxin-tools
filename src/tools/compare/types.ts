/**
 * 数据对比工具 - 类型定义
 */

/**
 * 文件角色
 */
export type FileRole = 'old' | 'new'

/**
 * 差异类型
 */
export type DiffType = 'added' | 'deleted' | 'modified' | 'unchanged'

/**
 * 对比模式
 */
export type CompareMode = 
  | 'row'      // 按行对比（需要主键列）
  | 'position' // 按位置对比（逐行逐列）

/**
 * 文件信息
 */
export interface FileInfo {
  file: File
  name: string
  data: any[][]
  headers: string[]
  rowCount: number
  colCount: number
  sheetNames: string[]
  selectedSheet: string
}

/**
 * 对比配置
 */
export interface CompareConfig {
  mode: CompareMode
  keyColumn?: string          // 主键列（row模式必需）
  ignoreColumns: string[]     // 忽略的列
  ignoreCase: boolean         // 忽略大小写
  ignoreSpaces: boolean       // 忽略空格
  showUnchanged: boolean      // 显示未变化的行
}

/**
 * 单元格差异
 */
export interface CellDiff {
  column: string
  oldValue: any
  newValue: any
  changeType: 'added' | 'deleted' | 'modified'
}

/**
 * 行差异
 */
export interface RowDiff {
  key: string | number        // 主键值或行号
  type: DiffType
  oldRow?: any[]
  newRow?: any[]
  cellDiffs?: CellDiff[]      // 修改的单元格详情
}

/**
 * 对比结果
 */
export interface CompareResult {
  totalOldRows: number
  totalNewRows: number
  addedRows: number
  deletedRows: number
  modifiedRows: number
  unchangedRows: number
  totalChanges: number
  changeRate: number          // 变化率
  rowDiffs: RowDiff[]
  timeElapsed: number
}

/**
 * 对比报告统计
 */
export interface CompareStats {
  category: string
  count: number
  percentage: number
  color: string
}


