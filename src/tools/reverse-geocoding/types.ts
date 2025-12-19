/**
 * 坐标转地点工具（逆地理编码） - 类型定义
 */

export interface ReverseGeocodingResult {
  lat: number
  lng: number
  displayName: string
  address: {
    country?: string
    state?: string
    city?: string
    district?: string
    street?: string
    houseNumber?: string
    postcode?: string
    countryCode?: string
  }
  placeId: number
}

export interface ReverseGeocodingResponse {
  lat: number
  lng: number
  originalLat: number // 原始输入的坐标
  originalLng: number
  result: ReverseGeocodingResult | null
  success: boolean
  error?: string
}

export interface BatchReverseGeocodingItem {
  id: string
  lat: number
  lng: number
  response: ReverseGeocodingResponse
}

