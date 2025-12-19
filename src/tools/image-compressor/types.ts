/**
 * 图片压缩工具 - 类型定义
 */

export type CompressionQuality = 'high' | 'medium' | 'low' | 'custom'

export interface ImageFile {
  id: string
  file: File
  originalSize: number
  compressedSize?: number
  compressionRatio?: number
  originalPreview: string
  compressedPreview?: string
  status: 'pending' | 'compressing' | 'completed' | 'error'
  error?: string
}

export interface CompressionSettings {
  quality: CompressionQuality
  customQuality: number        // 0.1 - 1.0
  maxWidthOrHeight?: number    // 最大宽高限制
  format?: 'original' | 'jpeg' | 'png' | 'webp'
  preserveExif: boolean        // 是否保留EXIF信息
}

export interface ProcessProgress {
  current: number
  total: number
  currentFileName: string
}

export const QUALITY_PRESETS: Record<CompressionQuality, number> = {
  high: 0.92,    // 高质量
  medium: 0.80,  // 中等质量
  low: 0.65,     // 低质量（更小体积）
  custom: 0.80   // 自定义（默认值）
}

