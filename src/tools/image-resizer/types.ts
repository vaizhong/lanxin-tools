/**
 * 图片尺寸调整工具 - 类型定义
 */

export type ResizeMode = 'percentage' | 'fixed' | 'maxSize' | 'preset'

export interface ImageFile {
  id: string
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
  resizedBlob?: Blob
  resizedPreview?: string
  newWidth?: number
  newHeight?: number
  status: 'pending' | 'resizing' | 'completed' | 'error'
  error?: string
}

export interface ResizeSettings {
  mode: ResizeMode
  percentage?: number
  width?: number
  height?: number
  maxWidth?: number
  maxHeight?: number
  maintainAspectRatio: boolean
  quality: number
}

export const PRESET_SIZES: Record<string, { width: number; height: number; desc: string }> = {
  'hd': { width: 1920, height: 1080, desc: '1080P高清' },
  'fhd': { width: 2560, height: 1440, desc: '2K' },
  'uhd': { width: 3840, height: 2160, desc: '4K' },
  'mobile': { width: 750, height: 1334, desc: '手机屏幕' },
  'tablet': { width: 1024, height: 768, desc: '平板' },
  'web': { width: 1200, height: 800, desc: '网页' }
}


