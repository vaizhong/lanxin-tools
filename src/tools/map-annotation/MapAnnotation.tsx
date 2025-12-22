/**
 * 地图标注工具
 * 功能：在地图上添加、管理标记点，支持分组、导入导出
 */

import { useState, useCallback, useEffect } from 'react'
import { MapContainer, Marker, Popup, useMapEvents } from 'react-leaflet'
import { Plus, Edit2, Trash2, Download, Upload, Search, X, Save } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { AutoFallbackTileLayer } from '../../utils/mapTiles'
import type { MapMarker, MarkerGroup } from './types'

// 修复Leaflet默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
})

// 颜色选项
const COLORS = [
  { name: 'Blue', value: '#3B82F6' },
  { name: 'Red', value: '#EF4444' },
  { name: 'Green', value: '#10B981' },
  { name: 'Yellow', value: '#F59E0B' },
  { name: 'Purple', value: '#8B5CF6' },
  { name: 'Pink', value: '#EC4899' },
]

// 地图点击事件处理组件
function MapClickHandler({
  onMapClick,
  disabled,
}: {
  onMapClick: (lat: number, lng: number) => void
  disabled: boolean
}) {
  useMapEvents({
    click: (e) => {
      if (!disabled) {
        onMapClick(e.latlng.lat, e.latlng.lng)
      }
    },
  })
  return null
}

export default function MapAnnotation() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const [markers, setMarkers] = useState<MapMarker[]>([])
  const [groups, setGroups] = useState<MarkerGroup[]>([
    { id: 'default', name: t('ui.common.default'), color: '#3B82F6' },
  ])
  const [selectedGroup, setSelectedGroup] = useState<string>('default')
  const [editingMarker, setEditingMarker] = useState<MapMarker | null>(null)
  const [isAdding, setIsAdding] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [filterGroup, setFilterGroup] = useState<string>('all')

  // 从本地存储加载
  useEffect(() => {
    const savedMarkers = localStorage.getItem('map_annotations_markers')
    const savedGroups = localStorage.getItem('map_annotations_groups')
    if (savedMarkers) {
      try {
        setMarkers(JSON.parse(savedMarkers))
      } catch (e) {
        console.error('Failed to load markers', e)
      }
    }
    if (savedGroups) {
      try {
        setGroups(JSON.parse(savedGroups))
      } catch (e) {
        console.error('Failed to load groups', e)
      }
    }
  }, [])

  // 保存到本地存储
  const saveToLocalStorage = useCallback(() => {
    localStorage.setItem('map_annotations_markers', JSON.stringify(markers))
    localStorage.setItem('map_annotations_groups', JSON.stringify(groups))
  }, [markers, groups])

  useEffect(() => {
    if (markers.length > 0 || groups.length > 0) {
      saveToLocalStorage()
    }
  }, [markers, groups, saveToLocalStorage])

  // 地图点击处理
  const handleMapClick = useCallback(
    (lat: number, lng: number) => {
      if (!isAdding) return

      const newMarker: MapMarker = {
        id: `marker-${Date.now()}-${Math.random()}`,
        lat,
        lng,
        title: `标记 ${markers.length + 1}`,
        description: '',
        icon: 'default',
        color: groups.find((g) => g.id === selectedGroup)?.color || COLORS[0].value,
        group: selectedGroup,
        createdAt: Date.now(),
      }

      setMarkers([...markers, newMarker])
      setEditingMarker(newMarker)
      setIsAdding(false)
      success(t('ui.common.markerAddedPleaseEdit'))
    },
    [isAdding, markers, selectedGroup, groups, success]
  )

  // 创建自定义图标
  const createCustomIcon = useCallback((color: string) => {
    return L.divIcon({
      className: 'custom-marker',
      html: `<div style="background-color: ${color}; width: 32px; height: 32px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); border: 3px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div><div style="position: absolute; top: 8px; left: 8px; transform: rotate(45deg); width: 16px; height: 16px; background-color: white; border-radius: 50%;"></div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 32],
      popupAnchor: [0, -32],
    })
  }, [])

  // 更新标记
  const handleUpdateMarker = useCallback(
    (updated: MapMarker) => {
      setMarkers(markers.map((m) => (m.id === updated.id ? updated : m)))
      setEditingMarker(null)
      success(t('ui.common.markerUpdated'))
    },
    [markers, success]
  )

  // 删除标记
  const handleDeleteMarker = useCallback(
    (id: string) => {
      setMarkers(markers.filter((m) => m.id !== id))
      if (editingMarker?.id === id) {
        setEditingMarker(null)
      }
      success(t('ui.common.markerDeleted'))
    },
    [markers, editingMarker, success]
  )

  // 添加分组
  const handleAddGroup = useCallback(() => {
    const newGroup: MarkerGroup = {
      id: `group-${Date.now()}`,
      name: `分组 ${groups.length + 1}`,
      color: COLORS[groups.length % COLORS.length].value,
    }
    setGroups([...groups, newGroup])
    setSelectedGroup(newGroup.id)
    success(t('ui.common.groupAdded'))
  }, [groups, success])

  // 导出数据
  const handleExport = useCallback(() => {
    const data = {
      markers,
      groups,
      exportDate: new Date().toISOString(),
    }
    const json = JSON.stringify(data, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `map_annotations_${Date.now()}.json`
    link.click()
    URL.revokeObjectURL(url)
    success(t('ui.common.exportSuccess'))
  }, [markers, groups, success])

  // 导入数据
  const handleImport = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0]
      if (!file) return

      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target?.result as string)
          if (data.markers && Array.isArray(data.markers)) {
            setMarkers(data.markers)
          }
          if (data.groups && Array.isArray(data.groups)) {
            setGroups(data.groups)
          }
          success(t('ui.common.importSuccess'))
        } catch (err) {
          showError(t('ui.common.importFailed'), t('ui.common.fileTypeError'))
        }
      }
      reader.readAsText(file)
    },
    [success, showError]
  )

  // 过滤标记
  const filteredMarkers = markers.filter((marker) => {
    if (filterGroup !== 'all' && marker.group !== filterGroup) {
      return false
    }
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return (
        marker.title.toLowerCase().includes(query) ||
        marker.description.toLowerCase().includes(query)
      )
    }
    return true
  })

  return (
    <div className="space-y-6">
      {/* 工具栏 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium">{t('ui.common.toolbar')}</h3>
          <div className="flex gap-2">
            <button
              onClick={() => {
                setIsAdding(!isAdding)
                setEditingMarker(null)
              }}
              className={`px-4 py-2 rounded border transition-colors flex items-center gap-2 ${
                isAdding
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <Plus className="w-4 h-4" />
              {isAdding ? t('ui.common.cancelAdd') : t('ui.common.addMarker')}
            </button>
            <label className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-50 flex items-center gap-2 cursor-pointer">
              <Upload className="w-4 h-4" />
              {t('ui.common.import')}
              <input
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
            </label>
            <button
              onClick={handleExport}
              disabled={markers.length === 0}
              className="px-4 py-2 rounded border border-gray-300 hover:bg-gray-50 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4" />
              {t('ui.common.export')}
            </button>
          </div>
        </div>

        {/* 分组选择 */}
        <div className="flex items-center gap-3 mb-4">
          <label className="text-sm font-medium">{t('ui.common.currentGroup')}</label>
          <select
            value={selectedGroup}
            onChange={(e) => setSelectedGroup(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded"
            disabled={isAdding}
          >
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
          <button
            onClick={handleAddGroup}
            className="px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50"
          >
            <Plus className="w-4 h-4 inline mr-1" />
            {t('ui.common.newGroup')}
          </button>
        </div>

        {/* 搜索和筛选 */}
        <div className="flex gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('ui.common.searchMarker')}
              className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <select
            value={filterGroup}
            onChange={(e) => setFilterGroup(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded"
          >
            <option value="all">{t('ui.common.allGroups')}</option>
            {groups.map((group) => (
              <option key={group.id} value={group.id}>
                {group.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 地图 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="mb-4">
          <h3 className="font-medium">{t('ui.common.map')}</h3>
          {isAdding && (
            <p className="text-sm text-blue-600 mt-1">{t('ui.common.clickMapToAddMarker')}</p>
          )}
        </div>
        <div className="h-96 w-full rounded border border-gray-300 overflow-hidden">
          <MapContainer
            center={[39.9042, 116.4074]}
            zoom={13}
            style={{ height: '100%', width: '100%' }}
          >
            <AutoFallbackTileLayer />
            <MapClickHandler onMapClick={handleMapClick} disabled={!isAdding} />

            {/* 标记 */}
            {filteredMarkers.map((marker) => (
              <Marker
                key={marker.id}
                position={[marker.lat, marker.lng]}
                icon={createCustomIcon(marker.color)}
              >
                <Popup>
                  <div className="p-2">
                    <div className="font-medium mb-1">{marker.title}</div>
                    {marker.description && (
                      <div className="text-sm text-gray-600 mb-2">{marker.description}</div>
                    )}
                    <div className="text-xs text-gray-500 mb-2">
                      {marker.lat.toFixed(6)}, {marker.lng.toFixed(6)}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setEditingMarker(marker)}
                        className="text-blue-600 hover:text-blue-700 text-xs"
                      >
                        <Edit2 className="w-3 h-3 inline mr-1" />
                        编辑
                      </button>
                      <button
                        onClick={() => handleDeleteMarker(marker.id)}
                        className="text-red-600 hover:text-red-700 text-xs"
                      >
                        <Trash2 className="w-3 h-3 inline mr-1" />
                        删除
                      </button>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>

      {/* 标记编辑 */}
      {editingMarker && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">{t('ui.common.editMarker')}</h3>
            <button
              onClick={() => setEditingMarker(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.title')}</label>
              <input
                type="text"
                value={editingMarker.title}
                onChange={(e) =>
                  setEditingMarker({ ...editingMarker, title: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">{t('ui.common.description')}</label>
              <textarea
                value={editingMarker.description}
                onChange={(e) =>
                  setEditingMarker({ ...editingMarker, description: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded"
                rows={3}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">{t('ui.common.group')}</label>
                <select
                  value={editingMarker.group}
                  onChange={(e) =>
                    setEditingMarker({ ...editingMarker, group: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                >
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">{t('ui.common.color')}</label>
                <div className="grid grid-cols-6 gap-2">
                  {COLORS.map((color) => (
                    <button
                      key={color.value}
                      onClick={() =>
                        setEditingMarker({ ...editingMarker, color: color.value })
                      }
                      className={`w-10 h-10 rounded border-2 ${
                        editingMarker.color === color.value
                          ? 'border-blue-500'
                          : 'border-gray-300'
                      }`}
                      style={{ backgroundColor: color.value }}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => handleUpdateMarker(editingMarker)}
                className="flex-1 bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 flex items-center justify-center gap-2"
              >
                <Save className="w-4 h-4" />
                保存
              </button>
              <button
                onClick={() => handleDeleteMarker(editingMarker.id)}
                className="px-4 py-2 border border-red-300 text-red-600 rounded hover:bg-red-50 flex items-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                删除
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 标记列表 */}
      {filteredMarkers.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">{t('ui.common.markerList')} ({filteredMarkers.length})</h3>
          <div className="space-y-2">
            {filteredMarkers.map((marker) => {
              const group = groups.find((g) => g.id === marker.group)
              return (
                <div
                  key={marker.id}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-200"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-4 h-4 rounded-full"
                      style={{ backgroundColor: marker.color }}
                    />
                    <div>
                      <div className="font-medium">{marker.title}</div>
                      <div className="text-xs text-gray-500">
                        {marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}
                        {group && ` · ${group.name}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setEditingMarker(marker)}
                      className="text-blue-600 hover:text-blue-700"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteMarker(marker.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

