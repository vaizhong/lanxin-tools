/**
 * PDF注释工具 - 类型定义
 */

export type AnnotationType = 'text' | 'rectangle' | 'circle' | 'arrow' | 'highlight' | 'note'

export interface Annotation {
  id: string
  type: AnnotationType
  pageNumber: number
  x: number
  y: number
  width?: number
  height?: number
  text?: string
  color: string
  fontSize?: number
  opacity: number
  rotation?: number
}

export interface ProcessProgress {
  status: 'idle' | 'loading' | 'processing' | 'completed' | 'error'
  message: string
  error?: string
}

export interface ProcessResult {
  blobUrl: string
  fileName: string
  annotationCount: number
  fileSize: number
}


