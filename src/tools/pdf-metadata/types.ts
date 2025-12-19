/**
 * PDF元数据编辑工具 - 类型定义
 */

export interface PdfMetadata {
  title?: string
  author?: string
  subject?: string
  keywords?: string
  creator?: string
  producer?: string
  creationDate?: Date
  modificationDate?: Date
}

export interface ProcessProgress {
  status: 'idle' | 'loading' | 'processing' | 'completed' | 'error'
  message: string
  error?: string
}

export interface ProcessResult {
  blobUrl: string
  fileName: string
  fileSize: number
}


