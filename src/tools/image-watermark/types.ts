/**
 * 图片水印工具 - 类型定义
 */

export type WatermarkType = 'text' | 'image'
export type WatermarkPosition = 
  | 'top-left' | 'top-center' | 'top-right'
  | 'center-left' | 'center' | 'center-right'
  | 'bottom-left' | 'bottom-center' | 'bottom-right'
  | 'tile'

export interface ImageFile {
  id: string
  file: File
  preview: string
  width: number
  height: number
  watermarkedBlob?: Blob
  watermarkedPreview?: string
  status: 'pending' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface WatermarkSettings {
  type: WatermarkType
  text?: string
  fontSize?: number
  fontColor?: string
  fontFamily?: string
  imageFile?: File
  imagePreview?: string
  position: WatermarkPosition
  opacity: number
  rotation?: number
  offsetX?: number
  offsetY?: number
  tileSpacing?: number
}


