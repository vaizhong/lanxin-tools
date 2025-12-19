/**
 * 热力图生成工具 - 类型定义
 */

export interface HeatPoint {
  lat: number
  lng: number
  intensity: number // 0-1
}

export interface HeatmapSettings {
  radius: number // 像素
  blur: number // 像素
  maxOpacity: number // 0-1
  minOpacity: number // 0-1
  gradient: {
    [key: string]: string // 0-1: color
  }
}


