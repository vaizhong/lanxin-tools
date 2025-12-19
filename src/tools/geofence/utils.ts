/**
 * 地理围栏工具 - 工具函数
 */

import * as turf from '@turf/turf'
import type L from 'leaflet'
import type { Geofence, GeofenceCheckResult } from './types'

/**
 * 计算两点之间的距离（米）
 */
export function calculateDistance(
  point1: L.LatLngExpression,
  point2: L.LatLngExpression
): number {
  const [lat1, lng1] = Array.isArray(point1) ? point1 : [point1.lat, point1.lng]
  const [lat2, lng2] = Array.isArray(point2) ? point2 : [point2.lat, point2.lng]
  
  return turf.distance(
    turf.point([lng1, lat1]),
    turf.point([lng2, lat2]),
    { units: 'meters' }
  )
}

/**
 * 检查点是否在圆形围栏内
 */
export function isPointInCircle(
  point: { lat: number; lng: number },
  center: L.LatLngExpression,
  radius: number
): boolean {
  const distance = calculateDistance(point, center)
  return distance <= radius
}

/**
 * 检查点是否在多边形围栏内
 */
export function isPointInPolygon(
  point: { lat: number; lng: number },
  polygonPoints: L.LatLngExpression[]
): boolean {
  if (polygonPoints.length < 3) return false

  // 转换为Turf格式（需要闭合多边形）
  const coordinates = polygonPoints.map((p) => {
    const [lat, lng] = Array.isArray(p) ? p : [p.lat, p.lng]
    return [lng, lat] // Turf使用[lng, lat]格式
  })

  // 闭合多边形（首尾相同）
  if (
    coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
    coordinates[0][1] !== coordinates[coordinates.length - 1][1]
  ) {
    coordinates.push(coordinates[0])
  }

  const polygon = turf.polygon([coordinates])
  const pt = turf.point([point.lng, point.lat])

  return turf.booleanPointInPolygon(pt, polygon)
}

/**
 * 检查点是否在围栏内
 */
export function isPointInGeofence(
  point: { lat: number; lng: number },
  geofence: Geofence
): boolean {
  if (geofence.type === 'circle') {
    if (!geofence.center || !geofence.radius) return false
    return isPointInCircle(point, geofence.center, geofence.radius)
  } else {
    if (!geofence.points || geofence.points.length < 3) return false
    return isPointInPolygon(point, geofence.points)
  }
}

/**
 * 批量检查坐标点
 */
export function batchCheckPoints(
  points: Array<{ lat: number; lng: number }>,
  geofences: Geofence[]
): GeofenceCheckResult[] {
  const results: GeofenceCheckResult[] = []

  for (const point of points) {
    for (const geofence of geofences) {
      const inside = isPointInGeofence(point, geofence)
      results.push({
        coordinate: point,
        inside,
        geofenceId: geofence.id,
        geofenceName: geofence.name,
      })
    }
  }

  return results
}

/**
 * 计算多边形面积（平方米）
 */
export function calculatePolygonArea(points: L.LatLngExpression[]): number {
  if (points.length < 3) return 0

  const coordinates = points.map((p) => {
    const [lat, lng] = Array.isArray(p) ? p : [p.lat, p.lng]
    return [lng, lat]
  })

  // 闭合多边形
  if (
    coordinates[0][0] !== coordinates[coordinates.length - 1][0] ||
    coordinates[0][1] !== coordinates[coordinates.length - 1][1]
  ) {
    coordinates.push(coordinates[0])
  }

  const polygon = turf.polygon([coordinates])
  return turf.area(polygon) // 返回平方米
}

/**
 * 格式化面积显示
 */
export function formatArea(areaM2: number): string {
  if (areaM2 < 10000) {
    return `${areaM2.toFixed(2)} 平方米`
  } else {
    return `${(areaM2 / 10000).toFixed(2)} 公顷`
  }
}

