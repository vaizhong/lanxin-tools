/**
 * 地理围栏工具 - 类型定义
 */

import type L from 'leaflet'

export type GeofenceType = 'circle' | 'polygon'

export interface Geofence {
  id: string
  type: GeofenceType
  name: string
  color: string
  opacity: number
  
  // 圆形围栏
  center?: L.LatLngExpression
  radius?: number // 米
  
  // 多边形围栏
  points?: L.LatLngExpression[]
}

export interface GeofenceCheckResult {
  coordinate: {
    lat: number
    lng: number
  }
  inside: boolean
  geofenceId: string
  geofenceName: string
}

export interface BatchCheckResult {
  total: number
  inside: number
  outside: number
  results: GeofenceCheckResult[]
}

