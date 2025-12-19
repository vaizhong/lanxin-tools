/**
 * 距离测量工具 - 类型定义
 */

export interface MeasurementPoint {
  id: string
  lat: number
  lng: number
  label?: string
}

export interface MeasurementResult {
  totalDistance: number // 总距离（米）
  totalArea?: number // 总面积（平方米）
  segments: Array<{
    from: MeasurementPoint
    to: MeasurementPoint
    distance: number
  }>
}

export type MeasurementMode = 'distance' | 'area'

