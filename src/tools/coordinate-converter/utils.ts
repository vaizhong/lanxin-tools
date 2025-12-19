/**
 * 坐标转换工具 - 工具函数
 */

import type { Coordinate, CoordinateSystem, CoordinateDMS } from './types'

// 坐标转换算法（GCJ02加密算法）
const PI = Math.PI
const AXIS = 6378245.0
const OFFSET = 0.00669342162296594323

/**
 * 判断坐标是否在中国范围内
 */
function outOfChina(lat: number, lng: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

/**
 * 转换纬度
 */
function transformLat(lat: number, lng: number): number {
  let ret =
    -100.0 +
    2.0 * lng +
    3.0 * lat +
    0.2 * lat * lat +
    0.1 * lng * lat +
    0.2 * Math.sqrt(Math.abs(lng))
  ret +=
    ((20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) *
      2.0) /
    3.0
  ret +=
    ((20.0 * Math.sin(lat * PI) + 40.0 * Math.sin((lat / 3.0) * PI)) * 2.0) /
    3.0
  ret +=
    ((160.0 * Math.sin((lat / 12.0) * PI) +
      320 * Math.sin((lat * PI) / 30.0)) *
      2.0) /
    3.0
  return ret
}

/**
 * 转换经度
 */
function transformLng(lat: number, lng: number): number {
  let ret =
    300.0 +
    lng +
    2.0 * lat +
    0.1 * lng * lng +
    0.1 * lng * lat +
    0.1 * Math.sqrt(Math.abs(lng))
  ret +=
    ((20.0 * Math.sin(6.0 * lng * PI) + 20.0 * Math.sin(2.0 * lng * PI)) *
      2.0) /
    3.0
  ret +=
    ((20.0 * Math.sin(lng * PI) + 40.0 * Math.sin((lng / 3.0) * PI)) * 2.0) /
    3.0
  ret +=
    ((150.0 * Math.sin((lng / 12.0) * PI) +
      300.0 * Math.sin((lng / 30.0) * PI)) *
      2.0) /
    3.0
  return ret
}

/**
 * WGS84转GCJ02
 */
export function wgs84ToGcj02(lat: number, lng: number): [number, number] {
  if (outOfChina(lat, lng)) {
    return [lat, lng]
  }
  let dLat = transformLat(lng - 105.0, lat - 35.0)
  let dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * PI
  let magic = Math.sin(radLat)
  magic = 1 - OFFSET * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / (((AXIS * (1 - OFFSET)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180.0) / ((AXIS / sqrtMagic) * Math.cos(radLat) * PI)
  return [lat + dLat, lng + dLng]
}

/**
 * GCJ02转WGS84
 */
export function gcj02ToWgs84(lat: number, lng: number): [number, number] {
  if (outOfChina(lat, lng)) {
    return [lat, lng]
  }
  let dLat = transformLat(lng - 105.0, lat - 35.0)
  let dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * PI
  let magic = Math.sin(radLat)
  magic = 1 - OFFSET * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / (((AXIS * (1 - OFFSET)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180.0) / ((AXIS / sqrtMagic) * Math.cos(radLat) * PI)
  return [lat - dLat, lng - dLng]
}

/**
 * GCJ02转BD09
 */
export function gcj02ToBd09(lat: number, lng: number): [number, number] {
  const z = Math.sqrt(lng * lng + lat * lat) + 0.00002 * Math.sin(lat * PI * 3000.0 / 180.0)
  const theta = Math.atan2(lat, lng) + 0.000003 * Math.cos(lng * PI * 3000.0 / 180.0)
  const bdLng = z * Math.cos(theta) + 0.0065
  const bdLat = z * Math.sin(theta) + 0.006
  return [bdLat, bdLng]
}

/**
 * BD09转GCJ02
 */
export function bd09ToGcj02(lat: number, lng: number): [number, number] {
  const x = lng - 0.0065
  const y = lat - 0.006
  const z = Math.sqrt(x * x + y * y) - 0.00002 * Math.sin(y * PI * 3000.0 / 180.0)
  const theta = Math.atan2(y, x) - 0.000003 * Math.cos(x * PI * 3000.0 / 180.0)
  const gcjLng = z * Math.cos(theta)
  const gcjLat = z * Math.sin(theta)
  return [gcjLat, gcjLng]
}

/**
 * WGS84转BD09
 */
export function wgs84ToBd09(lat: number, lng: number): [number, number] {
  const [gcjLat, gcjLng] = wgs84ToGcj02(lat, lng)
  return gcj02ToBd09(gcjLat, gcjLng)
}

/**
 * BD09转WGS84
 */
export function bd09ToWgs84(lat: number, lng: number): [number, number] {
  const [gcjLat, gcjLng] = bd09ToGcj02(lat, lng)
  return gcj02ToWgs84(gcjLat, gcjLng)
}

/**
 * 十进制度数转度分秒
 */
export function decimalToDMS(lat: number, lng: number): CoordinateDMS {
  const latAbs = Math.abs(lat)
  const lngAbs = Math.abs(lng)

  const latDegrees = Math.floor(latAbs)
  const latMinutes = Math.floor((latAbs - latDegrees) * 60)
  const latSeconds = ((latAbs - latDegrees - latMinutes / 60) * 3600)

  const lngDegrees = Math.floor(lngAbs)
  const lngMinutes = Math.floor((lngAbs - lngDegrees) * 60)
  const lngSeconds = ((lngAbs - lngDegrees - lngMinutes / 60) * 3600)

  return {
    lat: {
      degrees: latDegrees,
      minutes: latMinutes,
      seconds: latSeconds,
      direction: lat >= 0 ? 'N' : 'S',
    },
    lng: {
      degrees: lngDegrees,
      minutes: lngMinutes,
      seconds: lngSeconds,
      direction: lng >= 0 ? 'E' : 'W',
    },
  }
}

/**
 * 度分秒转十进制度数
 */
export function dmsToDecimal(
  latDegrees: number,
  latMinutes: number,
  latSeconds: number,
  latDirection: 'N' | 'S',
  lngDegrees: number,
  lngMinutes: number,
  lngSeconds: number,
  lngDirection: 'E' | 'W'
): [number, number] {
  const lat = latDegrees + latMinutes / 60 + latSeconds / 3600
  const lng = lngDegrees + lngMinutes / 60 + lngSeconds / 3600

  return [
    latDirection === 'N' ? lat : -lat,
    lngDirection === 'E' ? lng : -lng,
  ]
}

/**
 * 坐标转换主函数
 */
export function convertCoordinate(
  lat: number,
  lng: number,
  fromSystem: CoordinateSystem
): {
  wgs84: Coordinate
  gcj02: Coordinate
  bd09: Coordinate
} {
  let wgs84: [number, number]
  let gcj02: [number, number]
  let bd09: [number, number]

  // 先转换到WGS84
  switch (fromSystem) {
    case 'wgs84':
      wgs84 = [lat, lng]
      break
    case 'gcj02':
      wgs84 = gcj02ToWgs84(lat, lng)
      break
    case 'bd09':
      wgs84 = bd09ToWgs84(lat, lng)
      break
  }

  // 从WGS84转换到其他坐标系
  gcj02 = wgs84ToGcj02(wgs84[0], wgs84[1])
  bd09 = wgs84ToBd09(wgs84[0], wgs84[1])

  return {
    wgs84: { lat: wgs84[0], lng: wgs84[1], system: 'wgs84' },
    gcj02: { lat: gcj02[0], lng: gcj02[1], system: 'gcj02' },
    bd09: { lat: bd09[0], lng: bd09[1], system: 'bd09' },
  }
}

/**
 * 验证坐标范围
 */
export function validateCoordinate(lat: number, lng: number): boolean {
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
}

/**
 * 格式化坐标显示
 */
export function formatCoordinate(lat: number, lng: number, precision: number = 6): string {
  return `${lat.toFixed(precision)}, ${lng.toFixed(precision)}`
}

