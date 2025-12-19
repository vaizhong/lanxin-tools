/**
 * 坐标转换工具 - 类型定义
 */

export type CoordinateSystem = 'wgs84' | 'gcj02' | 'bd09'

export type CoordinateFormat = 'decimal' | 'dms' | 'utm'

export interface Coordinate {
  lat: number
  lng: number
  system: CoordinateSystem
}

export interface CoordinateDMS {
  lat: {
    degrees: number
    minutes: number
    seconds: number
    direction: 'N' | 'S'
  }
  lng: {
    degrees: number
    minutes: number
    seconds: number
    direction: 'E' | 'W'
  }
}

// UTM坐标格式（暂未实现）
// export interface CoordinateUTM {
//   zone: number
//   easting: number
//   northing: number
//   hemisphere: 'N' | 'S'
// }

export interface ConversionResult {
  wgs84: Coordinate
  gcj02: Coordinate
  bd09: Coordinate
  dms: CoordinateDMS
  // utm?: CoordinateUTM  // UTM坐标转换（暂未实现）
}

export interface BatchConversionItem {
  id: string
  input: Coordinate
  output: ConversionResult
}

