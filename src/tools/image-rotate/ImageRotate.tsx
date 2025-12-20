/**
 * 图片旋转/翻转工具
 * 功能：旋转、翻转、自定义角度
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { Upload, RotateCw, Trash2, Download } from 'lucide-react'
import JSZip from 'jszip'
import { useNotification } from '../../components/common/Notification'
import type {
  ImageFile,
  RotateSettings,
  RotateResult,
  RotateProgress,
} from './types'
import { ROTATE_ANGLES, FLIP_TYPES } from './types'
import { useTranslation } from '../../i18n'

export default function ImageRotate() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 状态管理
  const [files, setFiles] = useState<ImageFile[]>([])
  const [settings, setSettings] = useState<RotateSettings>({
    angle: 90,
    customAngle: 0,
    flipType: 'none',
    backgroundColor: '#FFFFFF',
    maintainQuality: true,
  })
  const [results, setResults] = useState<RotateResult[]>([])
  const [progress, setProgress] = useState<RotateProgress | null>(null)
  const [processing, setProcessing] = useState(false)

  // 清除结果
  useEffect(() => {
    setResults([])
  }, [files, settings.angle, settings.customAngle, settings.flipType, settings.backgroundColor])

  // 文件上传处理
  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const selectedFiles = Array.from(e.target.files || [])
      if (selectedFiles.length === 0) return

      const imageFiles: ImageFile[] = []

      for (const file of selectedFiles) {
        if (!file.type.startsWith('image/')) {
          showError(t('ui.common.fileTypeError'))
          continue
        }

        try {
          const img = await loadImage(file)
          imageFiles.push({
            file,
            preview: URL.createObjectURL(file),
            originalWidth: img.width,
            originalHeight: img.height,
          })
        } catch (err) {
          showError('Image loading failed')
        }
      }

      setFiles(imageFiles)
      success('Images loaded successfully', [{ label: 'Count', value: `${imageFiles.length}` }])
    },
    [success, showError]
  )

  // 加载图片
  const loadImage = (file: File): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = URL.createObjectURL(file)
    })
  }

  // 旋转和翻转处理
  const handleRotate = useCallback(async () => {
    if (files.length === 0) {
      showError(t('ui.common.pleaseUploadFiles'))
      return
    }

    setProcessing(true)
    const newResults: RotateResult[] = []

    for (let i = 0; i < files.length; i++) {
      const imageFile = files[i]
      setProgress({
        current: i + 1,
        total: files.length,
        fileName: imageFile.file.name,
      })

      try {
        const img = await loadImage(imageFile.file)
        const result = await processImage(img, imageFile.file.name)
        newResults.push(result)
      } catch (err) {
        showError(t('ui.common.processingFailed'))
      }
    }

    setResults(newResults)
    setProgress(null)
    setProcessing(false)

    success(t('ui.common.processingComplete'), [
      { label: t('ui.common.success'), value: `${newResults.length}` },
      { label: t('ui.common.error'), value: `${files.length - newResults.length}` },
    ])
  }, [files, settings, success, showError])

  // 处理单张图片
  const processImage = async (
    img: HTMLImageElement,
    fileName: string
  ): Promise<RotateResult> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!

    // 计算旋转后的尺寸
    const angle = settings.customAngle !== 0 ? settings.customAngle : settings.angle
    const rad = (angle * Math.PI) / 180

    // 对于90度和270度旋转，需要交换宽高
    const needSwap = angle % 180 !== 0
    canvas.width = needSwap ? img.height : img.width
    canvas.height = needSwap ? img.width : img.height

    // 填充背景色
    ctx.fillStyle = settings.backgroundColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // 移动到中心点
    ctx.translate(canvas.width / 2, canvas.height / 2)

    // 旋转
    ctx.rotate(rad)

    // 翻转
    let scaleX = 1
    let scaleY = 1

    if (settings.flipType === 'horizontal' || settings.flipType === 'both') {
      scaleX = -1
    }
    if (settings.flipType === 'vertical' || settings.flipType === 'both') {
      scaleY = -1
    }

    ctx.scale(scaleX, scaleY)

    // 绘制图片
    ctx.drawImage(img, -img.width / 2, -img.height / 2, img.width, img.height)

    // 转换为Blob
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => {
          if (b) resolve(b)
          else reject(new Error('Canvas conversion failed'))
        },
        'image/png',
        settings.maintainQuality ? 1.0 : 0.92
      )
    })

    return {
      originalFile: fileName,
      processedBlob: blob,
      blobUrl: URL.createObjectURL(blob),
      width: canvas.width,
      height: canvas.height,
      fileSize: blob.size,
    }
  }

  // 下载单张
  const handleDownloadSingle = (result: RotateResult) => {
    const link = document.createElement('a')
    link.href = result.blobUrl
    link.download = `rotated_${result.originalFile}`
    link.click()
  }

  // 下载全部（ZIP）
  const handleDownloadAll = async () => {
    if (results.length === 0) return

    const zip = new JSZip()
    results.forEach((result) => {
      zip.file(`rotated_${result.originalFile}`, result.processedBlob)
    })

    const zipBlob = await zip.generateAsync({ type: 'blob' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(zipBlob)
    link.download = `rotated_images_${Date.now()}.zip`
    link.click()

    success('Download successful', [{ label: 'File Count', value: `${results.length}` }])
  }

  // 清空文件
  const handleClear = () => {
    files.forEach((f) => URL.revokeObjectURL(f.preview))
    results.forEach((r) => URL.revokeObjectURL(r.blobUrl))
    setFiles([])
    setResults([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleFileChange}
          className="hidden"
          id="image-upload"
        />
        <label htmlFor="image-upload" className="cursor-pointer">
          <Upload className="w-12 h-12 mx-auto mb-4 text-gray-400" />
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUpload')} images</p>
          <p className="text-sm text-gray-500">Support JPG, PNG, GIF, WebP formats</p>
          <p className="text-sm text-gray-500">Batch upload supported</p>
        </label>
      </div>

      {/* 已上传文件列表 */}
      {files.length > 0 && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-medium">Uploaded Images ({files.length})</h3>
            <button
              onClick={handleClear}
              className="text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {files.map((file, index) => (
              <div key={index} className="relative group">
                <img
                  src={file.preview}
                  alt={file.file.name}
                  className="w-full h-24 object-cover rounded border border-gray-200"
                />
                <div className="absolute inset-0 bg-black bg-opacity-50 opacity-0 group-hover:opacity-100 transition-opacity rounded flex items-center justify-center">
                  <p className="text-white text-xs text-center px-2 truncate">
                    {file.file.name}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 设置区域 */}
      {files.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">Rotate/Flip Settings</h3>

          <div className="space-y-6">
            {/* 预设角度 */}
            <div>
              <label className="block text-sm font-medium mb-2">Preset Angles</label>
              <div className="grid grid-cols-4 gap-2">
                {ROTATE_ANGLES.map((item) => (
                  <button
                    key={item.value}
                    onClick={() =>
                      setSettings({ ...settings, angle: item.value, customAngle: 0 })
                    }
                    className={`px-4 py-2 rounded border transition-colors ${
                      settings.angle === item.value && settings.customAngle === 0
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* 自定义角度 */}
            <div>
              <label className="block text-sm font-medium mb-2">
                Custom Angle: {settings.customAngle}°
              </label>
              <input
                type="range"
                min="0"
                max="360"
                value={settings.customAngle}
                onChange={(e) =>
                  setSettings({ ...settings, customAngle: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>

            {/* 翻转类型 */}
            <div>
              <label className="block text-sm font-medium mb-2">Flip Type</label>
              <div className="grid grid-cols-4 gap-2">
                {FLIP_TYPES.map((item) => (
                  <button
                    key={item.value}
                    onClick={() => setSettings({ ...settings, flipType: item.value })}
                    className={`px-4 py-2 rounded border transition-colors flex items-center justify-center gap-2 ${
                      settings.flipType === item.value
                        ? 'bg-blue-500 text-white border-blue-500'
                        : 'bg-white border-gray-300 hover:border-blue-500'
                    }`}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 背景颜色 */}
            <div>
              <label className="block text-sm font-medium mb-2">Background Color (visible when transparent)</label>
              <div className="flex items-center gap-3">
                <input
                  type="color"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                  className="h-10 w-20 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={settings.backgroundColor}
                  onChange={(e) => setSettings({ ...settings, backgroundColor: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded"
                  placeholder="#FFFFFF"
                />
              </div>
            </div>

            {/* 质量选项 */}
            <div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={settings.maintainQuality}
                  onChange={(e) => setSettings({ ...settings, maintainQuality: e.target.checked })}
                  className="rounded"
                />
                <span className="text-sm">Maintain highest quality (file may be larger)</span>
              </label>
            </div>
          </div>

          {/* 处理按钮 */}
          <button
            onClick={handleRotate}
            disabled={processing}
            className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
          >
            {processing ? (
              <>{t('ui.common.processing')}</>
            ) : (
              <>
                <RotateCw className="w-5 h-5" />
                Start Processing
              </>
            )}
          </button>
        </div>
      )}

      {/* 进度显示 */}
      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">
              Processing: {progress.fileName}
            </span>
            <span className="text-sm text-gray-600">
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all"
              style={{ width: `${(progress.current / progress.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* 处理结果 */}
      {results.length > 0 && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">Processing Complete</h3>
            <button
              onClick={handleDownloadAll}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              {t('ui.common.downloadAll')} (ZIP)
            </button>
          </div>

          <div className="space-y-3">
            {results.map((result, index) => (
              <div
                key={index}
                className="bg-white border border-gray-200 rounded p-3 flex items-center gap-4"
              >
                <img
                  src={result.blobUrl}
                  alt={result.originalFile}
                  className="w-16 h-16 object-cover rounded border border-gray-200"
                />
                <div className="flex-1">
                  <p className="font-medium text-sm">{result.originalFile}</p>
                  <p className="text-xs text-gray-600">
                    {result.width} × {result.height} px · {formatFileSize(result.fileSize)}
                  </p>
                </div>
                <button
                  onClick={() => handleDownloadSingle(result)}
                  className="bg-blue-500 text-white px-3 py-1.5 rounded hover:bg-blue-600 flex items-center gap-1 text-sm"
                >
                  <Download className="w-4 h-4" />
                  {t('ui.common.download')}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

