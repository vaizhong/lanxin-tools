/**
 * 地图瓦片源配置
 * 提供多个备选瓦片源，自动降级切换
 */

import { useState, useEffect, useCallback } from 'react'
import { TileLayer } from 'react-leaflet'
import type { TileLayerProps } from 'react-leaflet'

export interface TileSource {
  name: string
  url: string
  attribution: string
  subdomains?: string[]
  maxZoom?: number
}

// 可用的瓦片源列表（按优先级排序，从高到低）
export const tileSources: TileSource[] = [
  {
    name: 'CartoDB Positron',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd'],
    maxZoom: 19,
  },
  {
    name: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    subdomains: ['a', 'b', 'c'],
    maxZoom: 19,
  },
  {
    name: 'CartoDB Dark Matter',
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: ['a', 'b', 'c', 'd'],
    maxZoom: 19,
  },
]

// 默认使用的瓦片源（第一个）
export const defaultTileSource = tileSources[0]

/**
 * 自动降级瓦片层组件
 * 当当前瓦片源加载失败时，自动切换到下一个可用的瓦片源
 */
export function AutoFallbackTileLayer(props: Omit<TileLayerProps, 'url' | 'attribution' | 'subdomains' | 'maxZoom'>) {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [failedSources, setFailedSources] = useState<Set<number>>(new Set())

  const currentSource = tileSources[currentIndex]

  // 检测瓦片加载失败
  const handleTileError = useCallback(() => {
    if (!failedSources.has(currentIndex)) {
      const newFailedSources = new Set([...failedSources, currentIndex])
      setFailedSources(newFailedSources)
      
      // 切换到下一个可用的瓦片源
      const nextIndex = currentIndex + 1
      if (nextIndex < tileSources.length) {
        setCurrentIndex(nextIndex)
      }
    }
  }, [currentIndex, failedSources])

  // 当切换到新的瓦片源时，重置失败状态
  useEffect(() => {
    // 检查当前源是否可用
    if (failedSources.has(currentIndex) && currentIndex < tileSources.length - 1) {
      const nextIndex = currentIndex + 1
      setCurrentIndex(nextIndex)
    }
  }, [currentIndex, failedSources])

  return (
    <TileLayer
      {...props}
      url={currentSource.url}
      attribution={currentSource.attribution}
      subdomains={currentSource.subdomains}
      maxZoom={currentSource.maxZoom}
      eventHandlers={{
        ...props.eventHandlers,
        tileerror: handleTileError,
      }}
    />
  )
}
