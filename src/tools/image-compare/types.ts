/**
 * 图片对比工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
  width: number
  height: number
}

export type CompareMode = 'side-by-side' | 'slider' | 'overlay' | 'difference'

export interface CompareSettings {
  mode: CompareMode
  opacity: number // 叠加模式透明度
  showGrid: boolean // 显示网格
  syncZoom: boolean // 同步缩放
  syncScroll: boolean // 同步滚动
}

export interface CompareResult {
  diffBlob: Blob
  diffBlobUrl: string
  diffPercentage: number
}


