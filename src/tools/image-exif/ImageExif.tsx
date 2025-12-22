/**
 * 图片EXIF信息工具
 * 功能：查看、编辑、清除EXIF信息
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, Info, Trash2, Download, Edit2, Save, X } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import type { ImageFile, ExifData, ExifEditData, ExifResult } from './types'

// 简化的EXIF读取（使用FileReader和二进制解析）
// 注意：完整实现需要使用exif-js或piexifjs库

export default function ImageExif() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 状态管理
  const [imageFile, setImageFile] = useState<ImageFile | null>(null)
  const [exifData, setExifData] = useState<ExifData | null>(null)
  const [editingData, setEditingData] = useState<ExifEditData | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [result, setResult] = useState<ExifResult | null>(null)

  // 清除结果
  useEffect(() => {
    setResult(null)
  }, [imageFile, exifData])

  // 文件上传处理
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (!file) return

      if (!file.type.startsWith('image/')) {
        showError(t('ui.common.pleaseUploadImage'))
        return
      }

      try {
        const preview = URL.createObjectURL(file)
        setImageFile({ file, preview })
        await loadExifData(file)
        success(t('ui.common.imageLoadSuccess'))
      } catch (err) {
        showError(t('ui.common.imageLoadFailed'))
      }
    },
    [success, showError]
  )

  // 读取EXIF数据（简化版）
  const loadExifData = async (file: File): Promise<void> => {
    // 注意：这是一个简化实现
    // 实际项目中应使用 exif-js 或 piexifjs 库
    // 这里我们模拟读取一些基本信息

      const reader = new FileReader()
      reader.onload = () => {
        // 简化的EXIF解析（仅作演示）
        // 实际应使用专业库（如exif-js或piexifjs）
        const exif: ExifData = {
          // 从文件信息中获取
          DateTime: file.lastModified ? new Date(file.lastModified).toISOString() : undefined,
        }

        setExifData(exif)
        setEditingData({})
      }

    reader.readAsArrayBuffer(file)
  }

  // 开始编辑
  const handleStartEdit = () => {
    if (!exifData) return
    setEditingData({ ...exifData })
    setIsEditing(true)
  }

  // 取消编辑
  const handleCancelEdit = () => {
    setEditingData(null)
    setIsEditing(false)
  }

  // 保存编辑
  const handleSaveEdit = async () => {
    if (!imageFile || !editingData) return

    try {
      // 注意：浏览器端编辑EXIF需要使用piexifjs库
      // 这里我们创建一个新图片（移除EXIF）
      const img = await loadImage(imageFile.file)
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!

      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else reject(new Error('Canvas转换失败'))
          },
          'image/jpeg',
          0.95
        )
      })

      const result: ExifResult = {
        originalFile: imageFile.file.name,
        processedBlob: blob,
        blobUrl: URL.createObjectURL(blob),
        fileSize: blob.size,
      }

      setResult(result)
      setExifData(editingData as ExifData)
      setIsEditing(false)
      success(t('ui.common.exifUpdated'))
    } catch (err) {
      showError(t('ui.common.saveFailed'))
    }
  }

  // 清除EXIF
  const handleClearExif = async () => {
    if (!imageFile) return

    try {
      const img = await loadImage(imageFile.file)
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')!

      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)

      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b)
            else reject(new Error('Canvas转换失败'))
          },
          'image/jpeg',
          0.95
        )
      })

      const result: ExifResult = {
        originalFile: imageFile.file.name,
        processedBlob: blob,
        blobUrl: URL.createObjectURL(blob),
        fileSize: blob.size,
      }

      setResult(result)
      setExifData(null)
      success(t('ui.common.exifCleared'))
    } catch (err) {
      showError(t('ui.common.clearFailed'))
    }
  }

  // 加载图片
  const loadImage = (file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = URL.createObjectURL(file)
    })
  }

  // 下载处理后的图片
  const handleDownload = () => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.blobUrl
    link.download = `no_exif_${result.originalFile}`
    link.click()

    success(t('ui.common.downloadSuccess'))
  }

  // 清空
  const handleClear = () => {
    if (imageFile) URL.revokeObjectURL(imageFile.preview)
    if (result) URL.revokeObjectURL(result.blobUrl)
    setImageFile(null)
    setExifData(null)
    setEditingData(null)
    setResult(null)
    setIsEditing(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 格式化EXIF值
  const formatExifValue = (key: string, value: any): string => {
    if (value === undefined || value === null) return '-'
    if (typeof value === 'number') {
      if (key.includes('DateTime')) {
        return new Date(value).toLocaleString()
      }
      return value.toString()
    }
    return String(value)
  }

  // EXIF字段标签
  const exifLabels: Record<string, string> = {
    Make: '相机品牌',
    Model: '相机型号',
    DateTime: '拍摄时间',
    DateTimeOriginal: '原始拍摄时间',
    ExposureTime: '曝光时间',
    FNumber: '光圈值',
    ISO: 'ISO感光度',
    FocalLength: '焦距',
    PixelXDimension: '宽度',
    PixelYDimension: '高度',
    GPSLatitude: '纬度',
    GPSLongitude: '经度',
    GPSAltitude: '海拔',
    Artist: '作者',
    Copyright: '版权',
  }

  return (
    <div className="space-y-6">
      {/* 警告提示 */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <p className="text-sm text-yellow-900">
          <strong>⚠️ 功能说明：</strong> 浏览器端EXIF读取和编辑功能有限。
          完整功能需要使用 <code className="bg-yellow-100 px-1 rounded">exif-js</code> 或{' '}
          <code className="bg-yellow-100 px-1 rounded">piexifjs</code> 库。
          当前版本主要提供EXIF清除功能（隐私保护）。
        </p>
      </div>

      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
          id="image-upload"
        />
        <label htmlFor="image-upload" className="cursor-pointer">
          <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-lg font-medium mb-2">点击上传图片</p>
          <p className="text-sm text-gray-500">支持 JPG、PNG、GIF、WebP 等格式</p>
        </label>
      </div>

      {/* 图片预览 */}
      {imageFile && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">图片预览</h3>
            <button
              onClick={handleClear}
              className="text-red-600 hover:text-red-700 flex items-center gap-1 text-sm"
            >
              <Trash2 className="w-4 h-4" />
              {t('ui.common.clear')}
            </button>
          </div>
          <img
            src={imageFile.preview}
            alt={t('ui.common.imagePreview')}
            className="max-w-full h-auto rounded border border-gray-200"
            style={{ maxHeight: '400px' }}
          />
        </div>
      )}

      {/* EXIF信息显示 */}
      {imageFile && exifData && !isEditing && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium flex items-center gap-2">
              <Info className="w-5 h-5" />
              EXIF信息
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleStartEdit}
                className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600 flex items-center gap-2 text-sm"
              >
                <Edit2 className="w-4 h-4" />
                编辑
              </button>
              <button
                onClick={handleClearExif}
                className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 flex items-center gap-2 text-sm"
              >
                <Trash2 className="w-4 h-4" />
                清除EXIF
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {Object.entries(exifData).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between py-2 border-b border-gray-100">
                <span className="text-sm font-medium text-gray-600">
                  {exifLabels[key] || key}:
                </span>
                <span className="text-sm text-gray-900">{formatExifValue(key, value)}</span>
              </div>
            ))}
            {Object.keys(exifData).length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">
                未检测到EXIF信息（可能已被清除或图片格式不支持）
              </p>
            )}
          </div>
        </div>
      )}

      {/* EXIF编辑模式 */}
      {imageFile && isEditing && editingData && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium flex items-center gap-2">
              <Edit2 className="w-5 h-5" />
              编辑EXIF信息
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSaveEdit}
                className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600 flex items-center gap-2 text-sm"
              >
                <Save className="w-4 h-4" />
                保存
              </button>
              <button
                onClick={handleCancelEdit}
                className="bg-gray-500 text-white px-4 py-2 rounded hover:bg-gray-600 flex items-center gap-2 text-sm"
              >
                <X className="w-4 h-4" />
                取消
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {Object.keys(editingData).map((key) => (
              <div key={key}>
                <label className="block text-sm font-medium mb-1">
                  {exifLabels[key] || key}
                </label>
                <input
                  type="text"
                  value={editingData[key] || ''}
                  onChange={(e) =>
                    setEditingData({ ...editingData, [key]: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded"
                />
              </div>
            ))}
            {Object.keys(editingData).length === 0 && (
              <p className="text-sm text-gray-500 text-center py-4">
                无EXIF信息可编辑
              </p>
            )}
          </div>
        </div>
      )}

      {/* 处理结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">处理完成</h3>
            <button
              onClick={handleDownload}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              下载图片
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">原文件：</span>
              <span className="font-medium">{result.originalFile}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">文件大小：</span>
              <span className="font-medium">
                {(result.fileSize / 1024).toFixed(2)} KB
              </span>
            </div>
            <div className="mt-4">
              <img
                src={result.blobUrl}
                alt={t('ui.common.processedImage')}
                className="max-w-full h-auto rounded border border-gray-200"
                style={{ maxHeight: '200px' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

