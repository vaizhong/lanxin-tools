/**
 * PDF转图片工具 - 类型定义
 */

export type ImageFormat = 'png' | 'jpeg' | 'webp'

export type ImageQuality = 'high' | 'medium' | 'low'

export type DPI = 72 | 150 | 300

export interface PdfPageInfo {
  pageNumber: number
  thumbnail?: string
  selected: boolean
  width: number
  height: number
}

export interface ConversionConfig {
  format: ImageFormat
  quality: ImageQuality
  dpi: DPI
  backgroundColor: string
  includeAllPages: boolean
}

export interface ConversionProgress {
  current: number
  total: number
  currentPage: number
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface ConversionResultData {
  blobUrl: string
  fileName: string
  pageCount: number
  fileSize: number
  format: ImageFormat
}


