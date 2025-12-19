/**
 * HTML转PDF工具 - 类型定义
 */

export type InputMode = 'url' | 'html' | 'element'

export type PageSize = 'a4' | 'a3' | 'letter' | 'legal' | 'custom'

export type PageOrientation = 'portrait' | 'landscape'

export interface HtmlToPdfSettings {
  inputMode: InputMode
  url: string
  html: string
  pageSize: PageSize
  customWidth: number
  customHeight: number
  orientation: PageOrientation
  margin: {
    top: number
    right: number
    bottom: number
    left: number
  }
  scale: number
  quality: number
  waitForImages: boolean
  waitForFonts: boolean
  useCORS: boolean
}

export interface HtmlToPdfResult {
  blob: Blob
  blobUrl: string
  fileSize: number
  pageCount: number
}

export interface ConversionProgress {
  stage: 'loading' | 'rendering' | 'converting' | 'complete'
  percent: number
  message: string
}

// 页面尺寸预设（单位：mm）
export const PAGE_SIZES: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  letter: { width: 216, height: 279 },
  legal: { width: 216, height: 356 },
  custom: { width: 210, height: 297 },
}


