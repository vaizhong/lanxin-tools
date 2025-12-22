import { useState, useRef, useCallback } from 'react'
import { Upload, Download, Loader2, X, GripVertical, Plus, FileImage } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import type { ImageFile, PageSize, PageOrientation, ImageFit, ConversionProgress, ConversionResult } from './types'
import { PAGE_SIZES } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function ImageToPdf() {
  const [images, setImages] = useState<ImageFile[]>([])
  const [pageSize, setPageSize] = useState<PageSize>('a4')
  const [orientation, setOrientation] = useState<PageOrientation>('portrait')
  const [imageFit, setImageFit] = useState<ImageFit>('contain')
  const [margin, setMargin] = useState(20)
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF')
  const [outputFileName, setOutputFileName] = useState('images.pdf')
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [progress, setProgress] = useState<ConversionProgress>({
    current: 0,
    total: 0,
    currentImage: '',
    status: 'idle'
  })
  const [result, setResult] = useState<ConversionResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  // 生成唯一ID
  const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 加载图片获取尺寸
  const loadImage = (file: File): Promise<{ width: number; height: number; preview: string }> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = (e) => {
        const img = new Image()
        img.onload = () => {
          resolve({
            width: img.width,
            height: img.height,
            preview: e.target?.result as string
          })
        }
        img.onerror = reject
        img.src = e.target?.result as string
      }
      reader.onerror = reject
      reader.readAsDataURL(file)
    })
  }

  // 处理文件上传
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || [])
    
    if (selectedFiles.length === 0) return

    // 检查文件类型
    const imageFiles = selectedFiles.filter(file => 
      file.type.startsWith('image/')
    )
    
    if (imageFiles.length !== selectedFiles.length) {
      showError(t('ui.common.fileTypeError'), 'Only image files are allowed')
      return
    }

    // 检查文件大小
    const oversizedFiles = imageFiles.filter(file => file.size > 50 * 1024 * 1024) // 50MB
    if (oversizedFiles.length > 0) {
      showError(t('ui.common.fileTooLarge'), `The following files exceed 50MB: ${oversizedFiles.map(f => f.name).join(', ')}`)
      return
    }

    // 创建图片对象
    const newImages: ImageFile[] = imageFiles.map(file => ({
      id: generateId(),
      file,
      name: file.name,
      size: file.size,
      width: 0,
      height: 0,
      status: 'loading' as const
    }))

    setImages(prev => [...prev, ...newImages])
    setResult(null)

    // 异步加载图片
    for (const img of newImages) {
      try {
        const { width, height, preview } = await loadImage(img.file)
        setImages(prev => prev.map(i =>
          i.id === img.id ? { ...i, width, height, preview, status: 'ready' } : i
        ))
      } catch (err) {
        console.error(t('ui.common.loadImageFailed'), err)
        setImages(prev => prev.map(i =>
          i.id === img.id ? { ...i, status: 'error', error: 'Load failed' } : i
        ))
      }
    }

    // 重置input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError])

  // 删除图片
  const handleRemoveImage = (imageId: string) => {
    setImages(prev => prev.filter(i => i.id !== imageId))
    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }
  }

  // 拖拽开始
  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  // 拖拽结束
  const handleDragEnd = () => {
    setDraggedIndex(null)
  }

  // 拖拽over
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    
    if (draggedIndex === null || draggedIndex === index) return

    const newImages = [...images]
    const [draggedImage] = newImages.splice(draggedIndex, 1)
    newImages.splice(index, 0, draggedImage)
    
    setImages(newImages)
    setDraggedIndex(index)
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 转换为PDF
  const handleConvert = async () => {
    const readyImages = images.filter(i => i.status === 'ready')
    
    if (readyImages.length === 0) {
      showError('No images', t('ui.common.pleaseUploadFiles'))
      return
    }

    setProgress({
      current: 0,
      total: readyImages.length,
      currentImage: '',
      status: 'processing'
    })

    try {
      const pdfDoc = await PDFDocument.create()
      
      for (let i = 0; i < readyImages.length; i++) {
        const imageFile = readyImages[i]
        
        setProgress(prev => ({
          ...prev,
          current: i + 1,
          currentImage: imageFile.name
        }))

        // 读取图片数据
        const arrayBuffer = await imageFile.file.arrayBuffer()
        
        // 根据文件类型嵌入图片
        let image
        if (imageFile.file.type === 'image/png') {
          image = await pdfDoc.embedPng(arrayBuffer)
        } else if (imageFile.file.type === 'image/jpeg' || imageFile.file.type === 'image/jpg') {
          image = await pdfDoc.embedJpg(arrayBuffer)
        } else {
          // 其他格式转换为PNG
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          const img = new Image()
          
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = reject
            img.src = imageFile.preview || ''
          })
          
          canvas.width = img.width
          canvas.height = img.height
          ctx?.drawImage(img, 0, 0)
          
          const pngBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => {
              if (blob) resolve(blob)
              else reject(new Error('转换失败'))
            }, 'image/png')
          })
          
          const pngBuffer = await pngBlob.arrayBuffer()
          image = await pdfDoc.embedPng(pngBuffer)
        }

        // 计算页面尺寸
        let pageWidth, pageHeight
        if (pageSize === 'auto') {
          // 自动尺寸：使用图片原始尺寸（转换为points）
          const dpi = 72
          pageWidth = (imageFile.width / dpi) * 72
          pageHeight = (imageFile.height / dpi) * 72
        } else {
          const size = PAGE_SIZES[pageSize]
          if (orientation === 'portrait') {
            pageWidth = size.width
            pageHeight = size.height
          } else {
            pageWidth = size.height
            pageHeight = size.width
          }
        }

        // 创建页面
        const page = pdfDoc.addPage([pageWidth, pageHeight])

        // 填充背景色
        if (backgroundColor !== '#FFFFFF') {
          const rgb = parseInt(backgroundColor.slice(1), 16)
          const r = ((rgb >> 16) & 255) / 255
          const g = ((rgb >> 8) & 255) / 255
          const b = (rgb & 255) / 255
          
          const { rgb: colorRgb } = await import('pdf-lib')
          
          page.drawRectangle({
            x: 0,
            y: 0,
            width: pageWidth,
            height: pageHeight,
            color: colorRgb(r, g, b)
          })
        }

        // 计算可用空间
        const availableWidth = pageWidth - margin * 2
        const availableHeight = pageHeight - margin * 2

        // 计算图片缩放
        const imgAspect = image.width / image.height
        const pageAspect = availableWidth / availableHeight

        let drawWidth, drawHeight, x, y

        switch (imageFit) {
          case 'contain': {
            // 完整显示，留白
            if (imgAspect > pageAspect) {
              drawWidth = availableWidth
              drawHeight = availableWidth / imgAspect
            } else {
              drawHeight = availableHeight
              drawWidth = availableHeight * imgAspect
            }
            x = margin + (availableWidth - drawWidth) / 2
            y = margin + (availableHeight - drawHeight) / 2
            break
          }
          case 'cover': {
            // 填充页面，可能裁剪
            if (imgAspect > pageAspect) {
              drawHeight = availableHeight
              drawWidth = availableHeight * imgAspect
            } else {
              drawWidth = availableWidth
              drawHeight = availableWidth / imgAspect
            }
            x = margin + (availableWidth - drawWidth) / 2
            y = margin + (availableHeight - drawHeight) / 2
            break
          }
          case 'fill': {
            // 拉伸填充
            drawWidth = availableWidth
            drawHeight = availableHeight
            x = margin
            y = margin
            break
          }
          case 'none': {
            // 原始尺寸居中
            drawWidth = image.width
            drawHeight = image.height
            x = (pageWidth - drawWidth) / 2
            y = (pageHeight - drawHeight) / 2
            break
          }
        }

        // 绘制图片
        page.drawImage(image, {
          x,
          y,
          width: drawWidth,
          height: drawHeight
        })
      }

      // 保存PDF
      const pdfBytes = await pdfDoc.save()
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const fileName = outputFileName.endsWith('.pdf') ? outputFileName : `${outputFileName}.pdf`

      // 存储结果
      setResult({
        blobUrl: url,
        fileName,
        pageCount: readyImages.length,
        fileSize: blob.size
      })

      setProgress(prev => ({ ...prev, status: 'completed' }))

      success('Conversion successful', [
        { label: 'Image Count', value: readyImages.length },
        { label: 'PDF Pages', value: readyImages.length },
        { label: t('ui.common.fileSize'), value: formatFileSize(blob.size) }
      ], 'Conversion complete, click download button to save PDF')

    } catch (err) {
      console.error(t('ui.common.convertFailed'), err)
      setProgress(prev => ({
        ...prev,
        status: 'error',
        error: (err as Error).message
      }))
      showError(t('ui.common.convertFailed'), (err as Error).message || t('ui.common.unknownError'))
    }
  }

  // 下载PDF
  const handleDownload = () => {
    if (!result) return

    const a = document.createElement('a')
    a.href = result.blobUrl
    a.download = result.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const totalSize = images.reduce((sum, i) => sum + i.size, 0)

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
          <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {t('ui.common.clickToUpload')} or drag images here
          </p>
          <p className="text-sm text-gray-500">
            Support JPG, PNG, WebP, GIF formats, max 50MB per file
          </p>
        </label>
      </div>

      {/* 图片列表 */}
      {images.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">
              已添加图片 ({images.length})
            </h3>
            <div className="text-sm text-gray-500">
              共 {formatFileSize(totalSize)}
            </div>
          </div>

          <div className="space-y-2">
            {images.map((image, index) => (
              <div
                key={image.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => handleDragOver(e, index)}
                className={`
                  flex items-center gap-4 p-4 bg-white border rounded-lg
                  ${draggedIndex === index ? 'opacity-50' : ''}
                  ${image.status === 'error' ? 'border-red-300 bg-red-50' : 'border-gray-200'}
                  hover:border-gray-300 transition-colors cursor-move
                `}
              >
                {/* 拖拽手柄 */}
                <GripVertical className="h-5 w-5 text-gray-400 flex-shrink-0" />

                {/* 预览图 */}
                <div className="w-20 h-20 bg-gray-100 rounded flex-shrink-0 overflow-hidden">
                  {image.status === 'loading' && (
                    <div className="w-full h-full flex items-center justify-center">
                      <Loader2 className="h-6 w-6 text-gray-400 animate-spin" />
                    </div>
                  )}
                  {image.status === 'ready' && image.preview && (
                    <img 
                      src={image.preview} 
                      alt={image.name} 
                      className="w-full h-full object-cover"
                    />
                  )}
                  {image.status === 'error' && (
                    <div className="w-full h-full flex items-center justify-center">
                      <X className="h-8 w-8 text-red-400" />
                    </div>
                  )}
                </div>

                {/* 图片信息 */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{image.name}</p>
                  <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                    {image.status === 'ready' && (
                      <>
                        <span>{image.width} x {image.height}</span>
                        <span>{formatFileSize(image.size)}</span>
                      </>
                    )}
                    {image.status === 'loading' && (
                      <span className="text-blue-600">加载中...</span>
                    )}
                    {image.status === 'error' && (
                      <span className="text-red-600">{image.error}</span>
                    )}
                  </div>
                </div>

                {/* 删除按钮 */}
                <button
                  onClick={() => handleRemoveImage(image.id)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PDF配置 */}
      {images.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-6 space-y-4">
          <h3 className="font-medium text-gray-900">PDF设置</h3>
          
          <div className="grid grid-cols-2 gap-4">
            {/* 页面大小 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                页面大小
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['a4', 'a3', 'letter', 'auto'] as PageSize[]).map(size => (
                  <button
                    key={size}
                    onClick={() => {
                      setPageSize(size)
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className={`
                      px-3 py-2 text-sm font-medium rounded border-2 transition-all
                      ${pageSize === size 
                        ? 'border-black bg-black text-white' 
                        : 'border-gray-200 hover:border-gray-300'
                      }
                    `}
                  >
                    {size === 'auto' ? '自动' : size.toUpperCase()}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                自动：根据图片尺寸调整
              </p>
            </div>

            {/* 页面方向 */}
            {pageSize !== 'auto' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  页面方向
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['portrait', 'landscape'] as PageOrientation[]).map(orient => (
                    <button
                      key={orient}
                      onClick={() => {
                        setOrientation(orient)
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className={`
                        px-3 py-2 text-sm font-medium rounded border-2 transition-all
                        ${orientation === orient 
                          ? 'border-black bg-black text-white' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {orient === 'portrait' ? '纵向' : '横向'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 图片适配 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                图片适配
              </label>
              <div className="grid grid-cols-4 gap-2">
                {(['contain', 'cover', 'fill', 'none'] as ImageFit[]).map(fit => (
                  <button
                    key={fit}
                    onClick={() => {
                      setImageFit(fit)
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className={`
                      px-3 py-2 text-xs font-medium rounded border-2 transition-all
                      ${imageFit === fit 
                        ? 'border-black bg-black text-white' 
                        : 'border-gray-200 hover:border-gray-300'
                      }
                    `}
                  >
                    {fit === 'contain' ? '完整' : fit === 'cover' ? '填充' : fit === 'fill' ? '拉伸' : '原始'}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-gray-500">
                完整: 留白 · 填充: 可能裁剪 · 拉伸: 变形 · 原始: 实际尺寸
              </p>
            </div>

            {/* 页边距 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                页边距 ({margin}pt)
              </label>
              <input
                type="range"
                min="0"
                max="100"
                value={margin}
                onChange={(e) => {
                  setMargin(Number(e.target.value))
                  if (result) {
                    URL.revokeObjectURL(result.blobUrl)
                    setResult(null)
                  }
                }}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0</span>
                <span>50</span>
                <span>100</span>
              </div>
            </div>

            {/* 背景颜色 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                背景颜色
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => {
                    setBackgroundColor(e.target.value)
                    if (result) {
                      URL.revokeObjectURL(result.blobUrl)
                      setResult(null)
                    }
                  }}
                  className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                />
                <input
                  type="text"
                  value={backgroundColor}
                  onChange={(e) => {
                    setBackgroundColor(e.target.value)
                    if (result) {
                      URL.revokeObjectURL(result.blobUrl)
                      setResult(null)
                    }
                  }}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                  placeholder="#FFFFFF"
                />
              </div>
            </div>

            {/* 输出文件名 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                输出文件名
              </label>
              <input
                type="text"
                value={outputFileName}
                onChange={(e) => {
                  setOutputFileName(e.target.value)
                  if (result) {
                    URL.revokeObjectURL(result.blobUrl)
                    setResult(null)
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                placeholder="images.pdf"
              />
              <p className="mt-1 text-xs text-gray-500">
                {!outputFileName.endsWith('.pdf') && '将自动添加 .pdf 后缀'}
              </p>
            </div>
          </div>

          {/* 进度条 */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">正在转换...</span>
                <span className="text-gray-500">
                  {progress.current} / {progress.total}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
              <p className="text-sm text-gray-600">
                当前: {progress.currentImage}
              </p>
            </div>
          )}

          {/* 转换结果 */}
          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-medium text-green-900 mb-2">✓ 转换完成</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm text-green-800">
                    <div>图片数量: {result.pageCount} 张</div>
                    <div>PDF页数: {result.pageCount} 页</div>
                    <div className="col-span-2">文件大小: {formatFileSize(result.fileSize)}</div>
                    <div className="col-span-2 font-medium">文件名: {result.fileName}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex gap-3 pt-2">
            {result && progress.status === 'completed' ? (
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.download')} PDF
              </button>
            ) : (
              <button
                onClick={handleConvert}
                disabled={
                  images.length === 0 ||
                  images.every(i => i.status !== 'ready') ||
                  progress.status === 'processing'
                }
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {progress.status === 'processing' ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    {t('ui.common.processing')}
                  </>
                ) : (
                  <>
                    <FileImage className="h-5 w-5" />
                    Start Convert ({images.filter(i => i.status === 'ready').length} images)
                  </>
                )}
              </button>
            )}

            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium flex items-center gap-2"
            >
              <Plus className="h-5 w-5" />
              {t('ui.common.add')}
            </button>
          </div>
        </div>
      )}

      {/* 使用提示 */}
      {images.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Support common image formats: JPG, PNG, WebP, GIF</li>
            <li>• Drag image cards to adjust page order</li>
            <li>• Support standard page sizes: A4, A3, Letter</li>
            <li>• Choose image fit mode (contain/fill/stretch/original)</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

