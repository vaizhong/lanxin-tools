/**
 * 图片取色器工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  width: number
  height: number
}

export interface ColorInfo {
  r: number
  g: number
  b: number
  a: number
  hex: string
  rgb: string
  rgba: string
  hsl: string
  x: number
  y: number
}

export interface PaletteColor {
  color: ColorInfo
  percentage: number
}

export interface ColorHistory {
  color: ColorInfo
  timestamp: number
}

export interface ColorPickerResult {
  colors: ColorInfo[]
  palette: PaletteColor[]
  history: ColorHistory[]
}


