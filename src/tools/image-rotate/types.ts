/**
 * 图片旋转/翻转工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
}

export type RotateAngle = 0 | 90 | 180 | 270

export type FlipType = 'horizontal' | 'vertical' | 'both' | 'none'

export interface RotateSettings {
  angle: RotateAngle
  customAngle: number
  flipType: FlipType
  backgroundColor: string
  maintainQuality: boolean
}

export interface RotateResult {
  originalFile: string
  processedBlob: Blob
  blobUrl: string
  width: number
  height: number
  fileSize: number
}

export interface RotateProgress {
  current: number
  total: number
  fileName: string
}

// 预设角度
export const ROTATE_ANGLES: { label: string; value: RotateAngle }[] = [
  { label: '0°', value: 0 },
  { label: '90°', value: 90 },
  { label: '180°', value: 180 },
  { label: '270°', value: 270 },
]

// 翻转类型
export const FLIP_TYPES: { label: string; value: FlipType; icon: string }[] = [
  { label: '无翻转', value: 'none', icon: '—' },
  { label: '水平翻转', value: 'horizontal', icon: '↔️' },
  { label: '垂直翻转', value: 'vertical', icon: '↕️' },
  { label: '双向翻转', value: 'both', icon: '⤡' },
]


