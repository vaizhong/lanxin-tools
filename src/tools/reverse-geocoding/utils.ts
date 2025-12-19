/**
 * 坐标转地点工具 - 工具函数
 */

import type { ReverseGeocodingResult, ReverseGeocodingResponse } from './types'
import type { CoordinateSystem } from '../coordinate-converter/types'
import { gcj02ToWgs84, bd09ToWgs84 } from '../coordinate-converter/utils'
import { reverseGeocodeWithFallback } from '../../utils/geocodingApis'

/**
 * 将坐标转换为WGS84（API使用WGS84）
 */
export function convertToWgs84(
  lat: number,
  lng: number,
  fromSystem: CoordinateSystem
): [number, number] {
  if (fromSystem === 'wgs84') {
    return [lat, lng]
  } else if (fromSystem === 'gcj02') {
    return gcj02ToWgs84(lat, lng)
  } else if (fromSystem === 'bd09') {
    return bd09ToWgs84(lat, lng)
  }
  return [lat, lng]
}

/**
 * 调用逆地理编码API（自动降级）
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  delay: number = 0,
  coordinateSystem: CoordinateSystem = 'wgs84',
  onSourceChange?: (sourceName: string) => void
): Promise<ReverseGeocodingResponse> {
  // 先转换为WGS84（API使用WGS84）
  const [wgs84Lat, wgs84Lng] = convertToWgs84(lat, lng, coordinateSystem)

  const response = await reverseGeocodeWithFallback(wgs84Lat, wgs84Lng, delay, onSourceChange)

  // 转换类型以匹配现有接口
  const result: ReverseGeocodingResult | null = response.result
    ? {
        lat: response.result.lat,
        lng: response.result.lng,
        displayName: response.result.displayName,
        address: response.result.address,
        placeId: response.result.placeId ? Number(response.result.placeId) : 0,
      }
    : null

  return {
    lat: response.lat,
    lng: response.lng,
    originalLat: response.originalLat,
    originalLng: response.originalLng,
    result,
    success: response.success,
    error: response.error,
  }
}

/**
 * 格式化地址显示
 */
export function formatAddress(address: ReverseGeocodingResult['address']): string {
  const parts: string[] = []
  
  if (address.country) parts.push(address.country)
  if (address.state) parts.push(address.state)
  if (address.city) parts.push(address.city)
  if (address.district) parts.push(address.district)
  if (address.street) parts.push(address.street)
  if (address.houseNumber) parts.push(address.houseNumber)
  
  return parts.join(' ') || '未知地址'
}

