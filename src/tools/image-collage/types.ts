/**
 * 照片拼图工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  width: number
  height: number
}

export type CollageLayout =
  | '2x1'
  | '1x2'
  | '2x2'
  | '3x1'
  | '1x3'
  | '3x3'
  | '4x1'
  | '1x4'
  | '4x4'
  | '6x1'
  | '1x6'
  | '9x1'
  | '1x9'
  | 'free'

export interface CollageSettings {
  layout: CollageLayout
  spacing: number // 间距 px
  padding: number // 内边距 px
  backgroundColor: string
  borderWidth: number
  borderColor: string
  borderRadius: number
  imageFit: 'cover' | 'contain' | 'fill' // 图片填充方式
  outputWidth: number
  outputHeight: number
  outputFormat: 'png' | 'jpeg' | 'webp'
  quality: number
}

export interface CollageResult {
  blob: Blob
  blobUrl: string
  fileSize: number
  width: number
  height: number
}

// 拼图布局预设
export const COLLAGE_LAYOUTS: {
  label: string
  value: CollageLayout
  grid: string
  description: string
}[] = [
  { label: '2宫格（横向）', value: '2x1', grid: '2x1', description: '2张横向排列' },
  { label: '2宫格（纵向）', value: '1x2', grid: '1x2', description: '2张纵向排列' },
  { label: '4宫格', value: '2x2', grid: '2x2', description: '2×2网格' },
  { label: '3宫格（横向）', value: '3x1', grid: '3x1', description: '3张横向排列' },
  { label: '3宫格（纵向）', value: '1x3', grid: '1x3', description: '3张纵向排列' },
  { label: '9宫格', value: '3x3', grid: '3x3', description: '3×3网格' },
  { label: '4宫格（横向）', value: '4x1', grid: '4x1', description: '4张横向排列' },
  { label: '4宫格（纵向）', value: '1x4', grid: '1x4', description: '4张纵向排列' },
  { label: '16宫格', value: '4x4', grid: '4x4', description: '4×4网格' },
  { label: '6宫格（横向）', value: '6x1', grid: '6x1', description: '6张横向排列' },
  { label: '6宫格（纵向）', value: '1x6', grid: '1x6', description: '6张纵向排列' },
  { label: '9宫格（横向）', value: '9x1', grid: '9x1', description: '9张横向排列' },
  { label: '9宫格（纵向）', value: '1x9', grid: '1x9', description: '9张纵向排列' },
  { label: '自由布局', value: 'free', grid: 'free', description: '自定义排列' },
]

// 输出格式
export const OUTPUT_FORMATS: { label: string; value: 'png' | 'jpeg' | 'webp' }[] = [
  { label: 'PNG（透明）', value: 'png' },
  { label: 'JPEG', value: 'jpeg' },
  { label: 'WebP', value: 'webp' },
]

// 图片填充方式
export const IMAGE_FIT_OPTIONS: { label: string; value: 'cover' | 'contain' | 'fill' }[] = [
  { label: '覆盖（裁剪）', value: 'cover' },
  { label: '包含（完整）', value: 'contain' },
  { label: '填充（拉伸）', value: 'fill' },
]


