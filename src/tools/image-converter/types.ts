/**
 * 图片格式转换工具 - 类型定义
 */

export type ImageFormat = 'jpeg' | 'png' | 'webp' | 'bmp'

export interface ImageFile {
  id: string
  file: File
  originalFormat: string
  preview: string
  convertedBlob?: Blob
  convertedPreview?: string
  targetFormat?: ImageFormat
  status: 'pending' | 'converting' | 'completed' | 'error'
  error?: string
}

export interface ConversionSettings {
  targetFormat: ImageFormat
  quality: number              // 0.1 - 1.0 (仅用于 JPEG/WebP)
  backgroundColor: string      // PNG转JPG时的背景色
  maintainDimensions: boolean  // 保持原尺寸
  width?: number              // 自定义宽度
  height?: number             // 自定义高度
}

export interface ProcessProgress {
  current: number
  total: number
  currentFileName: string
}

export const FORMAT_INFO: Record<ImageFormat, { name: string; ext: string; mime: string; hasAlpha: boolean }> = {
  jpeg: { name: 'JPEG', ext: 'jpg', mime: 'image/jpeg', hasAlpha: false },
  png: { name: 'PNG', ext: 'png', mime: 'image/png', hasAlpha: true },
  webp: { name: 'WebP', ext: 'webp', mime: 'image/webp', hasAlpha: true },
  bmp: { name: 'BMP', ext: 'bmp', mime: 'image/bmp', hasAlpha: false }
}


