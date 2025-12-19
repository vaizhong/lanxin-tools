/**
 * 图片转PDF工具 - 类型定义
 */

export type PageSize = 'a4' | 'a3' | 'letter' | 'auto'

export type PageOrientation = 'portrait' | 'landscape'

export type ImageFit = 'contain' | 'cover' | 'fill' | 'none'

export interface ImageFile {
  id: string
  file: File
  name: string
  size: number
  preview?: string
  width: number
  height: number
  status: 'loading' | 'ready' | 'error'
  error?: string
}

export interface PdfConfig {
  pageSize: PageSize
  orientation: PageOrientation
  imageFit: ImageFit
  margin: number
  backgroundColor: string
}

export interface ConversionProgress {
  current: number
  total: number
  currentImage: string
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface ConversionResult {
  blobUrl: string
  fileName: string
  pageCount: number
  fileSize: number
}

// 页面尺寸（单位：points，1 inch = 72 points）
export const PAGE_SIZES = {
  a4: { width: 595, height: 842 },      // 210 x 297 mm
  a3: { width: 842, height: 1191 },     // 297 x 420 mm
  letter: { width: 612, height: 792 },  // 8.5 x 11 inch
  auto: { width: 0, height: 0 }         // 根据图片自动计算
} as const


