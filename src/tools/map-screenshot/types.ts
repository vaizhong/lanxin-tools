/**
 * 地图截图/导出工具 - 类型定义
 */

export type ExportFormat = 'png' | 'jpg' | 'pdf'

export type ExportQuality = 'low' | 'medium' | 'high' | 'ultra'

export interface ScreenshotSettings {
  format: ExportFormat
  quality: ExportQuality
  dpi: number
  width: number
  height: number
  watermark?: {
    text: string
    position: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
    fontSize: number
    color: string
    opacity: number
  }
  title?: {
    text: string
    fontSize: number
    color: string
    position: 'top' | 'bottom'
  }
}

export interface ScreenshotResult {
  blob: Blob
  url: string
  width: number
  height: number
  size: number
  format: ExportFormat
}


