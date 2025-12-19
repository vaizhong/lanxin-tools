/**
 * PDF拆分工具 - 类型定义
 */

export type SplitMode = 'by-pages' | 'by-range' | 'extract'

export interface PdfPage {
  pageNumber: number
  thumbnail?: string
  selected: boolean
  width: number
  height: number
  rotation: number
}

export interface SplitConfig {
  mode: SplitMode
  pagesPerFile?: number // 按页数拆分：每个文件包含的页数
  ranges?: PageRange[] // 按范围拆分：页面范围数组
  selectedPages?: number[] // 提取页面：选中的页码
  outputNamePattern: string // 输出文件名模式
}

export interface PageRange {
  id: string
  start: number
  end: number
  name?: string
}

export interface SplitResult {
  totalFiles: number
  files: SplitFileInfo[]
}

export interface SplitFileInfo {
  name: string
  pages: number[]
  pageCount: number
}

export interface SplitProgress {
  current: number
  total: number
  currentFileName: string
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface SplitResultData {
  blobUrl: string
  fileName: string
  fileCount: number
  totalPages: number
  fileSize: number
}

