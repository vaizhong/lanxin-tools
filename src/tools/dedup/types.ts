/**
 * Excel去重工具 - 类型定义
 */

/**
 * 去重模式
 */
export type DedupMode = 
  | 'full'      // 完全重复（所有列都相同）
  | 'key'       // 关键列去重（按指定列）
  | 'fuzzy'     // 模糊去重（相似度匹配）

/**
 * 保留策略
 */
export type KeepStrategy = 
  | 'first'     // 保留第一次出现的
  | 'last'      // 保留最后一次出现的

/**
 * 去重配置
 */
export interface DedupConfig {
  mode: DedupMode
  keepStrategy: KeepStrategy
  keyColumns: string[]          // 关键列（仅key模式）
  caseSensitive: boolean         // 大小写敏感
  trimSpaces: boolean            // 去除空格
  similarityThreshold: number    // 相似度阈值（仅fuzzy模式，0-1）
  exportDuplicates: boolean      // 是否导出重复数据
  exportReport: boolean          // 是否导出去重报告
}

/**
 * 去重结果
 */
export interface DedupResult {
  originalCount: number
  uniqueCount: number
  duplicateCount: number
  removedCount: number
  dedupRate: number  // 去重率
  timeElapsed: number
}

/**
 * 重复组信息
 */
export interface DuplicateGroup {
  key: string
  count: number
  rows: number[]  // 行号
  data: any[][]
}


