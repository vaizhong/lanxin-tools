/**
 * 地点转坐标工具 - 工具函数
 */

import type { GeocodingResult, GeocodingResponse } from './types'
import { geocodeWithFallback } from '../../utils/geocodingApis'

/**
 * 调用地理编码API（自动降级）
 */
export async function geocodeAddress(
  address: string,
  delay: number = 0,
  onSourceChange?: (sourceName: string) => void
): Promise<GeocodingResponse> {
  const response = await geocodeWithFallback(address, delay, onSourceChange)

  // 转换类型以匹配现有接口
  const results: GeocodingResult[] = response.results.map((item) => ({
    lat: item.lat,
    lng: item.lng,
    displayName: item.displayName,
    address: item.address,
    importance: item.importance || 0,
    placeId: item.placeId ? Number(item.placeId) : 0,
  }))

  return {
    query: response.query,
    results,
    success: response.success,
    error: response.error,
  }
}

/**
 * 格式化地址显示
 */
export function formatAddress(address: GeocodingResult['address']): string {
  const parts: string[] = []
  
  if (address.country) parts.push(address.country)
  if (address.state) parts.push(address.state)
  if (address.city) parts.push(address.city)
  if (address.district) parts.push(address.district)
  if (address.street) parts.push(address.street)
  if (address.houseNumber) parts.push(address.houseNumber)
  
  return parts.join(' ')
}

