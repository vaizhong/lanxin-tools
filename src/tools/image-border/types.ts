/**
 * 图片边框/圆角工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
}

export interface BorderSettings {
  // 边框
  borderWidth: number
  borderColor: string
  borderStyle: 'solid' | 'dashed' | 'dotted'
  
  // 圆角
  borderRadius: number
  topLeft: number
  topRight: number
  bottomLeft: number
  bottomRight: number
  independentCorners: boolean
  
  // 内边距
  padding: number
  
  // 阴影
  shadowEnabled: boolean
  shadowBlur: number
  shadowColor: string
  shadowOffsetX: number
  shadowOffsetY: number
  
  // 背景
  backgroundColor: string
  
  // 输出
  outputFormat: 'png' | 'jpeg' | 'webp'
  quality: number
}

export interface BorderResult {
  originalFile: string
  processedBlob: Blob
  blobUrl: string
  width: number
  height: number
  fileSize: number
}

export interface BorderProgress {
  current: number
  total: number
  fileName: string
}

// 边框样式预设
export const BORDER_STYLES: { label: string; value: 'solid' | 'dashed' | 'dotted' }[] = [
  { label: '实线', value: 'solid' },
  { label: '虚线', value: 'dashed' },
  { label: '点线', value: 'dotted' },
]

// 圆角预设
export const BORDER_RADIUS_PRESETS: { label: string; value: number }[] = [
  { label: '无圆角', value: 0 },
  { label: '小圆角', value: 8 },
  { label: '中圆角', value: 16 },
  { label: '大圆角', value: 32 },
  { label: '圆形', value: 9999 },
]

// 输出格式
export const OUTPUT_FORMATS: { label: string; value: 'png' | 'jpeg' | 'webp' }[] = [
  { label: 'PNG（透明）', value: 'png' },
  { label: 'JPEG', value: 'jpeg' },
  { label: 'WebP', value: 'webp' },
]


