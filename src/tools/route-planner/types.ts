/**
 * 路径规划可视化工具 - 类型定义
 */

export interface RoutePoint {
  id: string
  lat: number
  lng: number
  name?: string
  type: 'start' | 'waypoint' | 'end'
}

export interface RouteSegment {
  from: RoutePoint
  to: RoutePoint
  distance: number // 米
  duration?: number // 秒（估算）
}

export interface Route {
  id: string
  name: string
  points: RoutePoint[]
  segments: RouteSegment[]
  totalDistance: number // 米
  totalDuration?: number // 秒
  color: string
}

