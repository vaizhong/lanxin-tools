/**
 * 图片滤镜工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
}

export type FilterType =
  | 'none'
  | 'grayscale'
  | 'sepia'
  | 'invert'
  | 'brightness'
  | 'contrast'
  | 'saturate'
  | 'hueRotate'
  | 'blur'
  | 'sharpen'
  | 'vintage'
  | 'cold'
  | 'warm'
  | 'sketch'
  | 'emboss'

export interface FilterSettings {
  selectedFilter: FilterType
  brightness: number // 0-200 (100 = normal)
  contrast: number // 0-200 (100 = normal)
  saturation: number // 0-200 (100 = normal)
  hue: number // 0-360
  blur: number // 0-10
  outputFormat: 'png' | 'jpeg' | 'webp'
  quality: number // 0.1-1.0
}

export interface FilterResult {
  originalFile: string
  processedBlob: Blob
  blobUrl: string
  width: number
  height: number
  fileSize: number
  filter: FilterType
}

export interface FilterProgress {
  current: number
  total: number
  fileName: string
}

// 预设滤镜
export const FILTER_PRESETS: {
  label: string
  value: FilterType
  description: string
}[] = [
  { label: '原图', value: 'none', description: '无滤镜效果' },
  { label: '黑白', value: 'grayscale', description: '经典黑白照' },
  { label: '复古', value: 'sepia', description: '怀旧棕褐色' },
  { label: '反色', value: 'invert', description: '底片效果' },
  { label: '提亮', value: 'brightness', description: '增加亮度' },
  { label: '高对比', value: 'contrast', description: '增强对比度' },
  { label: '鲜艳', value: 'saturate', description: '提高饱和度' },
  { label: '色相', value: 'hueRotate', description: '旋转色相' },
  { label: '模糊', value: 'blur', description: '高斯模糊' },
  { label: '锐化', value: 'sharpen', description: '增强细节' },
  { label: '怀旧', value: 'vintage', description: '复古胶片' },
  { label: '冷色调', value: 'cold', description: '蓝色调' },
  { label: '暖色调', value: 'warm', description: '橙色调' },
  { label: '素描', value: 'sketch', description: '素描效果' },
  { label: '浮雕', value: 'emboss', description: '3D浮雕' },
]

// 输出格式
export const OUTPUT_FORMATS: { label: string; value: 'png' | 'jpeg' | 'webp' }[] = [
  { label: 'PNG（透明）', value: 'png' },
  { label: 'JPEG', value: 'jpeg' },
  { label: 'WebP', value: 'webp' },
]


