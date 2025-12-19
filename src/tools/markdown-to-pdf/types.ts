/**
 * Markdown转PDF工具 - 类型定义
 */

import type { PageSize, PageOrientation } from '../html-to-pdf/types'

export type OutputFormat = 'pdf' | 'html'

export interface MarkdownToPdfSettings {
  markdown: string
  outputFormat: OutputFormat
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
  theme: 'default' | 'github' | 'dark' | 'custom'
  customCSS: string
  codeHighlight: boolean
  toc: boolean
  tocDepth: number
}

export interface MarkdownToPdfResult {
  blob: Blob
  blobUrl: string
  fileSize: number
  pageCount?: number
}

export interface ConversionProgress {
  stage: 'parsing' | 'rendering' | 'converting' | 'complete'
  percent: number
  message: string
}


