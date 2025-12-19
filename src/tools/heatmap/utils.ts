/**
 * 热力图生成工具 - 工具函数
 */

import type { HeatPoint, HeatmapSettings } from './types'

/**
 * 在Canvas上绘制热力图
 */
export function drawHeatmap(
  canvas: HTMLCanvasElement,
  points: HeatPoint[],
  settings: HeatmapSettings
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const width = canvas.width
  const height = canvas.height

  // 创建临时canvas用于模糊
  const tempCanvas = document.createElement('canvas')
  tempCanvas.width = width
  tempCanvas.height = height
  const tempCtx = tempCanvas.getContext('2d')
  if (!tempCtx) return

  // 清除画布
  ctx.clearRect(0, 0, width, height)
  tempCtx.clearRect(0, 0, width, height)

  // 绘制每个点
  for (const point of points) {
    const x = (point.lng + 180) / 360 * width
    const y = (90 - point.lat) / 180 * height

    // 创建径向渐变
    const gradient = tempCtx.createRadialGradient(x, y, 0, x, y, settings.radius)
    gradient.addColorStop(0, `rgba(255, 0, 0, ${point.intensity * settings.maxOpacity})`)
    gradient.addColorStop(1, 'rgba(255, 0, 0, 0)')

    tempCtx.fillStyle = gradient
    tempCtx.fillRect(x - settings.radius, y - settings.radius, settings.radius * 2, settings.radius * 2)
  }

  // 应用模糊效果（简化版：使用多次绘制）
  ctx.save()
  ctx.filter = `blur(${settings.blur}px)`
  ctx.drawImage(tempCanvas, 0, 0)
  ctx.restore()

  // 应用颜色渐变
  applyGradient(ctx, width, height, settings.gradient)
}

/**
 * 应用颜色渐变
 */
function applyGradient(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  gradient: { [key: string]: string }
): void {
  const imageData = ctx.getImageData(0, 0, width, height)
  const data = imageData.data

  // 将红色通道转换为强度值
  for (let i = 0; i < data.length; i += 4) {
    const intensity = data[i] / 255 // 红色通道作为强度

    if (intensity > 0) {
      const color = getGradientColor(intensity, gradient)
      const rgb = hexToRgb(color)

      if (rgb) {
        data[i] = rgb.r
        data[i + 1] = rgb.g
        data[i + 2] = rgb.b
        data[i + 3] = Math.min(255, intensity * 255)
      }
    }
  }

  ctx.putImageData(imageData, 0, 0)
}

/**
 * 获取渐变颜色
 */
function getGradientColor(intensity: number, gradient: { [key: string]: string }): string {
  const keys = Object.keys(gradient)
    .map(Number)
    .sort((a, b) => a - b)

  if (keys.length === 0) return '#000000'

  // 找到最接近的两个颜色点
  let lower = 0
  let upper = keys[keys.length - 1]

  for (let i = 0; i < keys.length; i++) {
    if (keys[i] <= intensity) {
      lower = keys[i]
    }
    if (keys[i] >= intensity && keys[i] < upper) {
      upper = keys[i]
    }
  }

  if (lower === upper) {
    return gradient[lower.toString()] || '#000000'
  }

  // 插值
  const ratio = (intensity - lower) / (upper - lower)
  return interpolateColor(gradient[lower.toString()], gradient[upper.toString()], ratio)
}

/**
 * 颜色插值
 */
function interpolateColor(color1: string, color2: string, ratio: number): string {
  const rgb1 = hexToRgb(color1)
  const rgb2 = hexToRgb(color2)

  if (!rgb1 || !rgb2) return color1

  const r = Math.round(rgb1.r + (rgb2.r - rgb1.r) * ratio)
  const g = Math.round(rgb1.g + (rgb2.g - rgb1.g) * ratio)
  const b = Math.round(rgb1.b + (rgb2.b - rgb1.b) * ratio)

  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')}`
}

/**
 * 十六进制转RGB
 */
function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : null
}

/**
 * 默认热力图渐变
 */
export const defaultGradient: { [key: string]: string } = {
  '0.0': '#0000ff', // 蓝色
  '0.25': '#00ffff', // 青色
  '0.5': '#00ff00', // 绿色
  '0.75': '#ffff00', // 黄色
  '1.0': '#ff0000', // 红色
}


