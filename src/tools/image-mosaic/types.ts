/**
 * 图片马赛克/模糊工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
}

export type MosaicType = 'mosaic' | 'blur' | 'pixelate' | 'smudge'

export interface MosaicArea {
  x: number
  y: number
  width: number
  height: number
}

export interface MosaicSettings {
  type: MosaicType
  intensity: number // 强度 1-50
  size: number // 马赛克块大小 2-50
  blurRadius: number // 模糊半径 1-50
  outputFormat: 'png' | 'jpeg' | 'webp'
  quality: number
}

export interface MosaicResult {
  originalFile: string
  processedBlob: Blob
  blobUrl: string
  width: number
  height: number
  fileSize: number
}

export interface MosaicProgress {
  current: number
  total: number
  fileName: string
}

// 马赛克类型
export const MOSAIC_TYPES: { label: string; value: MosaicType; description: string }[] = [
  { label: '马赛克', value: 'mosaic', description: '像素块效果' },
  { label: '高斯模糊', value: 'blur', description: '平滑模糊' },
  { label: '像素化', value: 'pixelate', description: '低分辨率效果' },
  { label: '涂抹', value: 'smudge', description: '涂抹模糊' },
]

// 输出格式
export const OUTPUT_FORMATS: { label: string; value: 'png' | 'jpeg' | 'webp' }[] = [
  { label: 'PNG（透明）', value: 'png' },
  { label: 'JPEG', value: 'jpeg' },
  { label: 'WebP', value: 'webp' },
]


