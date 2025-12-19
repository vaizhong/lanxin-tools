/**
 * 地点转坐标工具（地理编码） - 类型定义
 */

export interface GeocodingResult {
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
  }
  importance: number
  placeId: number
}

export interface GeocodingResponse {
  query: string
  results: GeocodingResult[]
  success: boolean
  error?: string
}

export interface BatchGeocodingItem {
  id: string
  input: string
  result: GeocodingResponse
}


