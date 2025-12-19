/**
 * 图片裁剪工具 - 类型定义
 */

export type AspectRatio = 'free' | '1:1' | '4:3' | '16:9' | '9:16' | '3:4' | 'custom'

export interface CropArea {
  x: number
  y: number
  width: number
  height: number
}

export interface ImageFile {
  id: string
  file: File
  preview: string
  originalWidth: number
  originalHeight: number
  cropArea?: CropArea
  croppedBlob?: Blob
  croppedPreview?: string
  status: 'pending' | 'cropping' | 'completed' | 'error'
  error?: string
}

export interface CropSettings {
  aspectRatio: AspectRatio
  customAspectWidth?: number
  customAspectHeight?: number
  outputWidth?: number
  outputHeight?: number
  maintainQuality: boolean
  quality: number
}

export const PRESET_SIZES: Record<string, { width: number; height: number; desc: string }> = {
  'wechat-avatar': { width: 200, height: 200, desc: '微信头像' },
  'wechat-cover': { width: 900, height: 500, desc: '公众号封面' },
  'instagram': { width: 1080, height: 1080, desc: 'Instagram' },
  'youtube-thumb': { width: 1280, height: 720, desc: 'YouTube缩略图' },
  'twitter-header': { width: 1500, height: 500, desc: 'Twitter横幅' },
  'facebook-cover': { width: 820, height: 312, desc: 'Facebook封面' }
}

export const ASPECT_RATIOS: Record<AspectRatio, { label: string; ratio?: number }> = {
  'free': { label: '自由', ratio: undefined },
  '1:1': { label: '1:1', ratio: 1 },
  '4:3': { label: '4:3', ratio: 4 / 3 },
  '16:9': { label: '16:9', ratio: 16 / 9 },
  '9:16': { label: '9:16', ratio: 9 / 16 },
  '3:4': { label: '3:4', ratio: 3 / 4 },
  'custom': { label: '自定义', ratio: undefined }
}


