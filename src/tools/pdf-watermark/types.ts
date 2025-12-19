/**
 * PDF添加水印工具 - 类型定义
 */

export type WatermarkType = 'text' | 'image'

export type WatermarkPosition = 
  | 'center' 
  | 'top-left' 
  | 'top-right' 
  | 'bottom-left' 
  | 'bottom-right'
  | 'tile'

export interface TextWatermark {
  text: string
  fontSize: number
  color: string
  opacity: number
  rotation: number
  fontFamily: 'helvetica' | 'times' | 'courier'
}

export interface ImageWatermark {
  file: File | null
  preview?: string
  scale: number
  opacity: number
  rotation: number
}

export interface WatermarkConfig {
  type: WatermarkType
  position: WatermarkPosition
  text: TextWatermark
  image: ImageWatermark
  applyToPages: 'all' | 'range'
  pageRange: {
    start: number
    end: number
  }
}

export interface ProcessProgress {
  current: number
  total: number
  currentPage: number
  status: 'idle' | 'processing' | 'completed' | 'error'
  error?: string
}

export interface ProcessResult {
  blobUrl: string
  fileName: string
  pageCount: number
  fileSize: number
}


