/**
 * 地图截图/导出工具 - 工具函数
 */

import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import type { ScreenshotSettings, ScreenshotResult } from './types'

/**
 * 获取质量对应的JPEG质量值
 */
export function getJpegQuality(quality: ScreenshotSettings['quality']): number {
  switch (quality) {
    case 'low':
      return 0.6
    case 'medium':
      return 0.75
    case 'high':
      return 0.9
    case 'ultra':
      return 1.0
    default:
      return 0.8
  }
}

/**
 * 计算DPI对应的缩放比例
 */
export function getScaleFromDpi(dpi: number): number {
  // 标准DPI是96，所以缩放比例 = dpi / 96
  return dpi / 96
}

/**
 * 添加水印到Canvas
 */
export function addWatermarkToCanvas(
  canvas: HTMLCanvasElement,
  watermark: NonNullable<ScreenshotSettings['watermark']>
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.save()
  ctx.globalAlpha = watermark.opacity
  ctx.fillStyle = watermark.color
  ctx.font = `${watermark.fontSize}px Arial`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'

  const padding = 20
  let x = padding
  let y = padding

  switch (watermark.position) {
    case 'top-left':
      x = padding
      y = padding
      break
    case 'top-right':
      x = canvas.width - ctx.measureText(watermark.text).width - padding
      y = padding
      ctx.textAlign = 'right'
      break
    case 'bottom-left':
      x = padding
      y = canvas.height - watermark.fontSize - padding
      break
    case 'bottom-right':
      x = canvas.width - ctx.measureText(watermark.text).width - padding
      y = canvas.height - watermark.fontSize - padding
      ctx.textAlign = 'right'
      break
  }

  ctx.fillText(watermark.text, x, y)
  ctx.restore()
}

/**
 * 添加标题到Canvas
 */
export function addTitleToCanvas(
  canvas: HTMLCanvasElement,
  title: NonNullable<ScreenshotSettings['title']>
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ctx.save()
  ctx.fillStyle = title.color
  ctx.font = `bold ${title.fontSize}px Arial`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'

  const x = canvas.width / 2
  const y = title.position === 'top' ? 20 : canvas.height - title.fontSize - 20

  ctx.fillText(title.text, x, y)
  ctx.restore()
}

/**
 * 截图地图容器
 */
export async function captureMap(
  mapContainer: HTMLElement,
  settings: ScreenshotSettings
): Promise<ScreenshotResult> {
  const scale = getScaleFromDpi(settings.dpi)
  const jpegQuality = getJpegQuality(settings.quality)

  // 使用html2canvas截图
  const canvas = await html2canvas(mapContainer, {
    scale,
    useCORS: true,
    allowTaint: false,
    backgroundColor: '#ffffff',
    width: settings.width || mapContainer.offsetWidth,
    height: settings.height || mapContainer.offsetHeight,
    logging: false,
  })

  // 添加水印
  if (settings.watermark) {
    addWatermarkToCanvas(canvas, settings.watermark)
  }

  // 添加标题
  if (settings.title) {
    addTitleToCanvas(canvas, settings.title)
  }

  // 转换为Blob
  let blob: Blob
  let mimeType: string

  if (settings.format === 'pdf') {
    // PDF格式
    const pdf = new jsPDF({
      orientation: canvas.width > canvas.height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [canvas.width, canvas.height],
    })

    const imgData = canvas.toDataURL('image/png', 1.0)
    pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height)
    blob = pdf.output('blob')
    mimeType = 'application/pdf'
  } else {
    // PNG或JPG格式
    mimeType = settings.format === 'jpg' ? 'image/jpeg' : 'image/png'
    const quality = settings.format === 'jpg' ? jpegQuality : undefined

    blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            reject(new Error('Failed to create blob'))
          }
        },
        mimeType,
        quality
      )
    })
  }

  const url = URL.createObjectURL(blob)

  return {
    blob,
    url,
    width: canvas.width,
    height: canvas.height,
    size: blob.size,
    format: settings.format,
  }
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

