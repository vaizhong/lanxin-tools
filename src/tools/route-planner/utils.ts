/**
 * 路径规划可视化工具 - 工具函数
 */

import * as turf from '@turf/turf'
import type { RoutePoint, RouteSegment } from './types'

/**
 * 计算两点之间的距离（米）
 */
export function calculateDistance(
  point1: { lat: number; lng: number },
  point2: { lat: number; lng: number }
): number {
  return turf.distance(
    turf.point([point1.lng, point1.lat]),
    turf.point([point2.lng, point2.lat]),
    { units: 'meters' }
  )
}

/**
 * 计算路径总距离
 */
export function calculateTotalDistance(points: RoutePoint[]): number {
  if (points.length < 2) return 0

  let totalDistance = 0
  for (let i = 0; i < points.length - 1; i++) {
    totalDistance += calculateDistance(points[i], points[i + 1])
  }
  return totalDistance
}

/**
 * 生成路径段
 */
export function generateSegments(points: RoutePoint[]): RouteSegment[] {
  const segments: RouteSegment[] = []

  for (let i = 0; i < points.length - 1; i++) {
    const distance = calculateDistance(points[i], points[i + 1])
    // 估算时间：假设平均速度30km/h
    const duration = Math.round((distance / 1000 / 30) * 3600)

    segments.push({
      from: points[i],
      to: points[i + 1],
      distance,
      duration,
    })
  }

  return segments
}

/**
 * 格式化距离显示
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} 米`
  } else {
    return `${(meters / 1000).toFixed(2)} 公里`
  }
}

/**
 * 格式化时间显示
 */
export function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)

  if (hours > 0) {
    return `${hours}小时${minutes}分钟`
  } else {
    return `${minutes}分钟`
  }
}


