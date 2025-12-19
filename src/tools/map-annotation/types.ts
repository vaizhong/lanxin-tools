/**
 * 地图标注工具 - 类型定义
 */

export interface MapMarker {
  id: string
  lat: number
  lng: number
  title: string
  description: string
  icon: string
  color: string
  group: string
  createdAt: number
}

export interface MarkerGroup {
  id: string
  name: string
  color: string
}


