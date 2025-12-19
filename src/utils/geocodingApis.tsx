/**
 * 地理编码API配置
 * 提供多个备选API源，自动降级切换
 */

export interface GeocodingApiSource {
  name: string
  geocodeUrl: (address: string) => string
  reverseGeocodeUrl: (lat: number, lng: number) => string
  headers?: Record<string, string>
  parseGeocodeResponse: (data: any) => GeocodingResult[]
  parseReverseGeocodeResponse: (data: any) => ReverseGeocodingResult | null
}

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
  importance?: number
  placeId?: string | number
}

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
  placeId?: string | number
}

// Nominatim API解析函数
function parseNominatimGeocode(data: any): GeocodingResult[] {
  if (!Array.isArray(data) || data.length === 0) {
    return []
  }

  return data.map((item: any) => ({
    lat: parseFloat(item.lat),
    lng: parseFloat(item.lon),
    displayName: item.display_name,
    address: {
      country: item.address?.country,
      state: item.address?.state || item.address?.province,
      city: item.address?.city || item.address?.town || item.address?.village,
      district: item.address?.suburb || item.address?.county,
      street: item.address?.road || item.address?.street,
      houseNumber: item.address?.house_number,
      postcode: item.address?.postcode,
    },
    importance: item.importance || 0,
    placeId: item.place_id || undefined,
  }))
}

function parseNominatimReverseGeocode(data: any): ReverseGeocodingResult | null {
  if (!data || data.error) {
    return null
  }

  return {
    lat: parseFloat(data.lat),
    lng: parseFloat(data.lon),
    displayName: data.display_name,
    address: {
      country: data.address?.country,
      state: data.address?.state || data.address?.province,
      city: data.address?.city || data.address?.town || data.address?.village,
      district: data.address?.suburb || data.address?.county,
      street: data.address?.road || data.address?.street,
      houseNumber: data.address?.house_number,
      postcode: data.address?.postcode,
      countryCode: data.address?.country_code,
    },
    placeId: data.place_id || undefined,
  }
}

// 可用的地理编码API源列表（按优先级排序）
export const geocodingApiSources: GeocodingApiSource[] = [
  {
    name: 'Nominatim (OpenStreetMap)',
    geocodeUrl: (address: string) =>
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=5&addressdetails=1`,
    reverseGeocodeUrl: (lat: number, lng: number) =>
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`,
    headers: {
      'User-Agent': 'BrowserDocumentTools/1.0',
    },
    parseGeocodeResponse: parseNominatimGeocode,
    parseReverseGeocodeResponse: parseNominatimReverseGeocode,
  },
  {
    name: 'Nominatim (CORS Proxy)',
    geocodeUrl: (address: string) => {
      // 使用CORS代理访问Nominatim（如果主源失败）
      const targetUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=5&addressdetails=1`
      // 使用公开的CORS代理服务
      return `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`
    },
    reverseGeocodeUrl: (lat: number, lng: number) => {
      const targetUrl = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&addressdetails=1`
      return `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`
    },
    headers: {},
    parseGeocodeResponse: (data: any) => {
      // CORS代理返回的数据格式：{ contents: "..." }
      try {
        const contents = typeof data === 'string' ? JSON.parse(data) : data
        const jsonData = typeof contents === 'string' ? JSON.parse(contents) : contents
        if (jsonData.contents) {
          const actualData = typeof jsonData.contents === 'string' ? JSON.parse(jsonData.contents) : jsonData.contents
          return parseNominatimGeocode(actualData)
        }
        return parseNominatimGeocode(jsonData)
      } catch {
        return parseNominatimGeocode(data)
      }
    },
    parseReverseGeocodeResponse: (data: any) => {
      try {
        const contents = typeof data === 'string' ? JSON.parse(data) : data
        const jsonData = typeof contents === 'string' ? JSON.parse(contents) : contents
        if (jsonData.contents) {
          const actualData = typeof jsonData.contents === 'string' ? JSON.parse(jsonData.contents) : jsonData.contents
          return parseNominatimReverseGeocode(actualData)
        }
        return parseNominatimReverseGeocode(jsonData)
      } catch {
        return parseNominatimReverseGeocode(data)
      }
    },
  },
]

// 默认使用的API源（第一个）
export const defaultGeocodingApiSource = geocodingApiSources[0]

/**
 * 快速检测API源是否可用（ping检测）
 */
async function pingApiSource(source: GeocodingApiSource): Promise<boolean> {
  try {
    // 使用一个简单的测试请求来检测源是否可用
    // 对于Nominatim，使用一个简单的反向地理编码请求（坐标0,0）
    const testUrl = source.reverseGeocodeUrl(0, 0)
    
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3000) // 3秒超时
    
    try {
      await fetch(testUrl, {
        method: 'HEAD', // 使用HEAD请求更快
        headers: source.headers || {},
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      
      // 即使返回错误状态码，也说明服务器可达
      return true
    } catch (fetchError) {
      clearTimeout(timeoutId)
      
      // 如果是超时或网络错误，说明源不可用
      if (fetchError instanceof Error) {
        const errorName = fetchError.name
        const errorMessage = fetchError.message
        
        // DNS解析失败、网络错误、超时等，都认为源不可用
        if (
          errorName === 'AbortError' ||
          errorMessage.includes('ERR_NAME_NOT_RESOLVED') ||
          errorMessage.includes('Failed to fetch') ||
          errorMessage.includes('NetworkError') ||
          errorMessage.includes('network')
        ) {
          return false
        }
      }
      
      // 其他错误（如CORS），也尝试继续
      return true
    }
  } catch {
    return false
  }
}

/**
 * 地理编码 - 自动降级调用
 */
export async function geocodeWithFallback(
  address: string,
  delay: number = 0,
  onSourceChange?: (sourceName: string) => void
): Promise<{
  query: string
  results: GeocodingResult[]
  success: boolean
  error?: string
  source?: string
}> {
  // 遵守API频率限制
  if (delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, delay))
  }

  let lastError: Error | null = null

  for (let i = 0; i < geocodingApiSources.length; i++) {
    const source = geocodingApiSources[i]

    // 快速ping检测源是否可用
    console.log(`检测API源 ${i + 1}/${geocodingApiSources.length}: ${source.name}`)
    const isAvailable = await pingApiSource(source)
    
    if (!isAvailable) {
      console.warn(`API源 "${source.name}" 不可用，跳过`)
      if (i < geocodingApiSources.length - 1) {
        console.log(`立即切换到下一个API源...`)
        continue
      } else {
        lastError = new Error('所有API源都不可用（ping检测失败）')
        break
      }
    }

    console.log(`API源 "${source.name}" 可用，开始请求`)

    try {
      // 在尝试每个源时都通知（包括第一个源失败后切换到第二个源）
      if (i > 0 && onSourceChange) {
        onSourceChange(source.name)
      }

      const url = source.geocodeUrl(address)
      console.log(`请求API源: ${source.name}`)
      
      // 设置超时（8秒，因为已经ping过了）
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 8000)
      
      let response: Response
      try {
        response = await fetch(url, {
          headers: source.headers || {},
          signal: controller.signal,
        })
        clearTimeout(timeoutId)
      } catch (fetchError) {
        clearTimeout(timeoutId)
        // 捕获fetch本身的错误（网络错误、DNS解析失败等）
        throw fetchError
      }

      if (!response.ok) {
        throw new Error(`API请求失败: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      const results = source.parseGeocodeResponse(data)

      if (results.length === 0) {
        return {
          query: address,
          results: [],
          success: false,
          error: '未找到匹配的地址',
          source: source.name,
        }
      }

      console.log(`API源 "${source.name}" 成功`)
      return {
        query: address,
        results,
        success: true,
        source: source.name,
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      lastError = error instanceof Error ? error : new Error(errorMessage)
      
      // 记录错误信息
      console.warn(`API源 "${source.name}" 失败 (${i + 1}/${geocodingApiSources.length}):`, {
        error: errorMessage,
        name: errorName,
        source: source.name,
      })
      
      // 如果不是最后一个源，继续尝试下一个
      if (i < geocodingApiSources.length - 1) {
        console.log(`切换到下一个API源...`)
        continue
      } else {
        // 最后一个源也失败了
        console.error('所有API源都失败')
        break
      }
    }
  }

  // 所有源都失败
  return {
    query: address,
    results: [],
    success: false,
    error: lastError?.message || '所有API源都失败',
  }
}

/**
 * 逆地理编码 - 自动降级调用
 */
export async function reverseGeocodeWithFallback(
  lat: number,
  lng: number,
  delay: number = 0,
  onSourceChange?: (sourceName: string) => void
): Promise<{
  lat: number
  lng: number
  originalLat: number
  originalLng: number
  result: ReverseGeocodingResult | null
  success: boolean
  error?: string
  source?: string
}> {
  // 遵守API频率限制
  if (delay > 0) {
    await new Promise((resolve) => setTimeout(resolve, delay))
  }

  let lastError: Error | null = null

  for (let i = 0; i < geocodingApiSources.length; i++) {
    const source = geocodingApiSources[i]

    // 快速ping检测源是否可用
    console.log(`检测API源 ${i + 1}/${geocodingApiSources.length}: ${source.name}`)
    const isAvailable = await pingApiSource(source)
    
    if (!isAvailable) {
      console.warn(`API源 "${source.name}" 不可用，跳过`)
      if (i < geocodingApiSources.length - 1) {
        console.log(`立即切换到下一个API源...`)
        continue
      } else {
        lastError = new Error('所有API源都不可用（ping检测失败）')
        break
      }
    }

    console.log(`API源 "${source.name}" 可用，开始请求`)

    try {
      // 在尝试每个源时都通知（包括第一个源失败后切换到第二个源）
      if (i > 0 && onSourceChange) {
        onSourceChange(source.name)
      }

      const url = source.reverseGeocodeUrl(lat, lng)
      console.log(`请求API源: ${source.name}`)
      
      // 设置超时（8秒，因为已经ping过了）
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 8000)
      
      let response: Response
      try {
        response = await fetch(url, {
          headers: source.headers || {},
          signal: controller.signal,
        })
        clearTimeout(timeoutId)
      } catch (fetchError) {
        clearTimeout(timeoutId)
        // 捕获fetch本身的错误（网络错误、DNS解析失败等）
        throw fetchError
      }

      if (!response.ok) {
        throw new Error(`API请求失败: ${response.status} ${response.statusText}`)
      }

      const data = await response.json()
      const result = source.parseReverseGeocodeResponse(data)

      if (!result) {
        return {
          lat,
          lng,
          originalLat: lat,
          originalLng: lng,
          result: null,
          success: false,
          error: '未找到匹配的地址',
          source: source.name,
        }
      }

      console.log(`API源 "${source.name}" 成功`)
      return {
        lat: result.lat,
        lng: result.lng,
        originalLat: lat,
        originalLng: lng,
        result,
        success: true,
        source: source.name,
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      lastError = error instanceof Error ? error : new Error(errorMessage)
      
      // 记录错误信息
      console.warn(`API源 "${source.name}" 失败 (${i + 1}/${geocodingApiSources.length}):`, {
        error: errorMessage,
        name: errorName,
        source: source.name,
      })
      
      // 如果不是最后一个源，继续尝试下一个
      if (i < geocodingApiSources.length - 1) {
        console.log(`切换到下一个API源...`)
        continue
      } else {
        // 最后一个源也失败了
        console.error('所有API源都失败')
        break
      }
    }
  }

  // 所有源都失败
  return {
    lat,
    lng,
    originalLat: lat,
    originalLng: lng,
    result: null,
    success: false,
    error: lastError?.message || '所有API源都失败',
  }
}

