/**
 * PDF合并工具 - 类型定义
 */

export interface PdfFile {
  id: string
  file: File
  name: string
  size: number
  pageCount: number
  thumbnail?: string
  status: 'loading' | 'ready' | 'error'
  error?: string
}

export interface MergeConfig {
  outputFileName: string
  includeAllPages: boolean
  selectedPages?: Record<string, number[]> // fileId -> pageNumbers[]
}

export interface MergeProgress {
  current: number
  total: number
  currentFileName: string
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface PageSelection {
  fileId: string
  pageNumber: number
  selected: boolean
}

export interface MergedPdfResult {
  blobUrl: string
  fileName: string
  fileCount: number
  totalPages: number
  fileSize: number
}

