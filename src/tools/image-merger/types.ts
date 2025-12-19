/**
 * 图片拼接工具 - 类型定义
 */

export type MergeDirection = 'horizontal' | 'vertical' | 'grid'
export type AlignMode = 'start' | 'center' | 'end' | 'stretch'

export interface ImageFile {
  id: string
  file: File
  preview: string
  width: number
  height: number
}

export interface MergeSettings {
  direction: MergeDirection
  spacing: number
  backgroundColor: string
  alignMode: AlignMode
  gridColumns?: number
  uniformSize: boolean
  outputWidth?: number
  outputHeight?: number
  quality: number
}

export interface MergeResult {
  blob: Blob
  preview: string
  width: number
  height: number
  fileSize: number
}


