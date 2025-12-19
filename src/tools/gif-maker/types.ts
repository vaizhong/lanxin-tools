/**
 * GIF动图制作工具 - 类型定义
 */

export interface ImageFrame {
  file: File
  preview: string
  delay: number
  order: number
}

export interface GifSettings {
  frameRate: number // FPS (1-60)
  quality: number // 1-20 (lower is better)
  width: number
  height: number
  maintainAspectRatio: boolean
  repeat: number // -1 = forever, 0 = no repeat, n = n times
  backgroundColor: string
  transition: 'none' | 'fade' | 'slide'
  transitionDuration: number
}

export interface GifResult {
  blob: Blob
  blobUrl: string
  fileSize: number
  frameCount: number
  width: number
  height: number
  duration: number
}

export interface GifProgress {
  percent: number
  currentFrame: number
  totalFrames: number
}

// FPS预设
export const FPS_PRESETS: { label: string; value: number }[] = [
  { label: '慢速 (5 FPS)', value: 5 },
  { label: '正常 (10 FPS)', value: 10 },
  { label: '流畅 (15 FPS)', value: 15 },
  { label: '快速 (24 FPS)', value: 24 },
  { label: '极速 (30 FPS)', value: 30 },
]

// 质量预设
export const QUALITY_PRESETS: { label: string; value: number }[] = [
  { label: '最高质量', value: 1 },
  { label: '高质量', value: 5 },
  { label: '中等', value: 10 },
  { label: '低质量', value: 15 },
  { label: '最低质量', value: 20 },
]

// 循环次数预设
export const REPEAT_PRESETS: { label: string; value: number }[] = [
  { label: '无限循环', value: -1 },
  { label: '播放1次', value: 0 },
  { label: '播放3次', value: 3 },
  { label: '播放5次', value: 5 },
  { label: '播放10次', value: 10 },
]

// 过渡效果
export const TRANSITIONS: { label: string; value: 'none' | 'fade' | 'slide' }[] = [
  { label: '无过渡', value: 'none' },
  { label: '淡入淡出', value: 'fade' },
  { label: '滑动', value: 'slide' },
]


