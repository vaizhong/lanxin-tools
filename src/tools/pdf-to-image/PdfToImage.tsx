import { useState, useRef, useCallback } from 'react'
import { Upload, Download, Loader2, Image as ImageIcon, CheckSquare } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import JSZip from 'jszip'
import type { ImageFormat, ImageQuality, DPI, PdfPageInfo, ConversionProgress, ConversionResultData } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

// 配置 PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

export default function PdfToImage() {
  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState<PdfPageInfo[]>([])
  const [loading, setLoading] = useState(false)
  const [format, setFormat] = useState<ImageFormat>('png')
  const [quality, setQuality] = useState<ImageQuality>('high')
  const [dpi, setDpi] = useState<DPI>(150)
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF')
  const [includeAllPages, setIncludeAllPages] = useState(true)
  const [progress, setProgress] = useState<ConversionProgress>({
    current: 0,
    total: 0,
    currentPage: 0,
    status: 'idle'
  })
  const [result, setResult] = useState<ConversionResultData | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  // 质量映射
  const getQualityValue = (q: ImageQuality): number => {
    switch (q) {
      case 'high': return 0.95
      case 'medium': return 0.8
      case 'low': return 0.6
    }
  }

  // 生成页面缩略图
  const generateThumbnail = async (pdfDoc: any, pageNum: number): Promise<string> => {
    try {
      const page = await pdfDoc.getPage(pageNum)
      const viewport = page.getViewport({ scale: 0.2 })
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      
      if (!context) throw new Error('Failed to create canvas context')
      
      canvas.height = viewport.height
      canvas.width = viewport.width
      
      await page.render({
        canvasContext: context,
        viewport: viewport,
        canvas: canvas
      }).promise
      
      return canvas.toDataURL('image/png')
    } catch (err) {
      console.error('Failed to generate thumbnail:', err)
      return ''
    }
  }

  // 处理文件上传
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    
    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError(t('ui.common.fileTypeError'), 'Only PDF files are allowed')
      return
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      showError(t('ui.common.fileTooLarge'), 'File size cannot exceed 100MB')
      return
    }

    setFile(selectedFile)
    setLoading(true)
    setPages([])
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const totalPages = pdfDoc.numPages

      // 创建页面数组
      const pagesData: PdfPageInfo[] = []
      for (let i = 1; i <= totalPages; i++) {
        const page = await pdfDoc.getPage(i)
        const viewport = page.getViewport({ scale: 1 })
        
        pagesData.push({
          pageNumber: i,
          selected: true,
          width: viewport.width,
          height: viewport.height
        })
      }

      setPages(pagesData)

      // 异步生成缩略图
      for (let i = 0; i < totalPages; i++) {
        const thumbnail = await generateThumbnail(pdfDoc, i + 1)
        setPages(prev => prev.map(p => 
          p.pageNumber === i + 1 ? { ...p, thumbnail } : p
        ))
      }

      success('PDF loaded successfully', [
        { label: t('ui.common.totalPages'), value: totalPages },
        { label: 'File Name', value: selectedFile.name }
      ])
    } catch (err) {
      console.error(t('ui.common.fileReadFailed'), err)
      showError('Load failed', (err as Error).message || 'Failed to load PDF file')
    } finally {
      setLoading(false)
    }

    // 重置input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError, success])

  // 切换页面选择
  const togglePageSelection = (pageNumber: number) => {
    setPages(prev => prev.map(p =>
      p.pageNumber === pageNumber ? { ...p, selected: !p.selected } : p
    ))
    // 清除之前的结果
    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }
  }

  // 全选/取消全选
  const toggleSelectAll = () => {
    const allSelected = pages.every(p => p.selected)
    setPages(prev => prev.map(p => ({ ...p, selected: !allSelected })))
    // 清除之前的结果
    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 执行转换
  const handleConvert = async () => {
    if (!file) return

    const selectedPages = includeAllPages ? pages : pages.filter(p => p.selected)
    
    if (selectedPages.length === 0) {
      showError('No pages selected', 'Please select at least one page to convert')
      return
    }

    setProgress({
      current: 0,
      total: selectedPages.length,
      currentPage: 0,
      status: 'processing'
    })

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const zip = new JSZip()
      const scale = dpi / 72
      const qualityValue = getQualityValue(quality)
      const mimeType = format === 'jpeg' ? 'image/jpeg' : `image/${format}`

      let totalSize = 0

      // 转换每一页
      for (let i = 0; i < selectedPages.length; i++) {
        const pageInfo = selectedPages[i]
        
        setProgress(prev => ({
          ...prev,
          current: i + 1,
          currentPage: pageInfo.pageNumber
        }))

        const page = await pdfDoc.getPage(pageInfo.pageNumber)
        const viewport = page.getViewport({ scale })
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        
        if (!context) throw new Error('Failed to create canvas context')
        
        canvas.height = viewport.height
        canvas.width = viewport.width

        // 如果是JPEG格式，填充背景色
        if (format === 'jpeg') {
          context.fillStyle = backgroundColor
          context.fillRect(0, 0, canvas.width, canvas.height)
        }
        
        await page.render({
          canvasContext: context,
          viewport: viewport,
          canvas: canvas
        }).promise

        // 转换为Blob
        const blob = await new Promise<Blob>((resolve, reject) => {
          canvas.toBlob(
            (blob) => {
              if (blob) resolve(blob)
              else reject(new Error('无法生成图片'))
            },
            mimeType,
            qualityValue
          )
        })

        totalSize += blob.size

        // 添加到ZIP
        const fileName = `page_${pageInfo.pageNumber.toString().padStart(3, '0')}.${format}`
        zip.file(fileName, blob)
      }

      // 生成ZIP文件
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(zipBlob)
      const zipFileName = `${file.name.replace('.pdf', '')}_images.zip`
      
      // 存储结果
      setResult({
        blobUrl: url,
        fileName: zipFileName,
        pageCount: selectedPages.length,
        fileSize: zipBlob.size,
        format
      })

      setProgress(prev => ({ ...prev, status: 'completed' }))

      success(t('ui.common.convertSuccess'), [
        { label: t('ui.common.convertedPages'), value: selectedPages.length },
        { label: t('ui.common.zipSize'), value: formatFileSize(zipBlob.size) },
        { label: '图片格式', value: format.toUpperCase() }
      ], '转换完成，点击下载按钮保存ZIP文件')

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

  // 下载结果
  const handleDownload = () => {
    if (!result) return

    const a = document.createElement('a')
    a.href = result.blobUrl
    a.download = result.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const selectedCount = pages.filter(p => p.selected).length

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
      {!file && (
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="hidden"
            id="pdf-upload"
          />
          <label htmlFor="pdf-upload" className="cursor-pointer">
            <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium text-gray-900 mb-2">
              {t('ui.common.clickToUpload')} PDF file
            </p>
            <p className="text-sm text-gray-500">
              Support single PDF file, max 100MB
            </p>
          </label>
        </div>
      )}

      {/* 加载中 */}
      {loading && (
        <div className="text-center py-12">
          <Loader2 className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">正在加载PDF...</p>
        </div>
      )}

      {/* PDF已加载 */}
      {file && !loading && pages.length > 0 && (
        <>
          {/* 文件信息 */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  共 {pages.length} 页 · {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setPages([])
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                重新上传
              </button>
            </div>
          </div>

          {/* 转换配置 */}
          <div className="bg-gray-50 rounded-lg p-6 space-y-4">
            <h3 className="text-lg font-bold">转换设置</h3>
            
            <div className="grid grid-cols-2 gap-4">
              {/* 图片格式 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  图片格式
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['png', 'jpeg', 'webp'] as ImageFormat[]).map(f => (
                    <button
                      key={f}
                      onClick={() => {
                        setFormat(f)
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className={`
                        px-3 py-2 text-sm font-medium rounded border-2 transition-all
                        ${format === f 
                          ? 'border-black bg-black text-white' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {f.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              {/* 图片质量 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  图片质量
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['high', 'medium', 'low'] as ImageQuality[]).map(q => (
                    <button
                      key={q}
                      onClick={() => {
                        setQuality(q)
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className={`
                        px-3 py-2 text-sm font-medium rounded border-2 transition-all
                        ${quality === q 
                          ? 'border-black bg-black text-white' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {q === 'high' ? '高' : q === 'medium' ? '中' : '低'}
                    </button>
                  ))}
                </div>
              </div>

              {/* DPI */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  分辨率 (DPI)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {([72, 150, 300] as DPI[]).map(d => (
                    <button
                      key={d}
                      onClick={() => {
                        setDpi(d)
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className={`
                        px-3 py-2 text-sm font-medium rounded border-2 transition-all
                        ${dpi === d 
                          ? 'border-black bg-black text-white' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  72: 网页 · 150: 打印 · 300: 高清
                </p>
              </div>

              {/* 背景颜色 (仅JPEG) */}
              {format === 'jpeg' && (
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
                  <p className="mt-1 text-xs text-gray-500">
                    JPEG不支持透明，需要背景色
                  </p>
                </div>
              )}
            </div>

            {/* 页面选择 */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-700">
                  选择要转换的页面
                </label>
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={includeAllPages}
                      onChange={(e) => {
                        setIncludeAllPages(e.target.checked)
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className="rounded border-gray-300"
                    />
                    转换所有页面
                  </label>
                  {!includeAllPages && (
                    <button
                      onClick={toggleSelectAll}
                      className="text-sm text-blue-600 hover:text-blue-700"
                    >
                      {pages.every(p => p.selected) ? '取消全选' : '全选'}
                    </button>
                  )}
                </div>
              </div>

              {!includeAllPages && (
                <div className="grid grid-cols-8 gap-2 max-h-96 overflow-y-auto p-2 bg-white rounded border border-gray-200">
                  {pages.map((page) => (
                    <button
                      key={page.pageNumber}
                      onClick={() => togglePageSelection(page.pageNumber)}
                      className={`
                        relative aspect-square border-2 rounded flex items-center justify-center text-sm font-medium transition-all overflow-hidden
                        ${page.selected 
                          ? 'border-black bg-black/5' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {page.thumbnail && (
                        <img 
                          src={page.thumbnail} 
                          alt={t('ui.common.pageWithNumber').replace('{page}', String(page.pageNumber))}
                          className="absolute inset-0 w-full h-full object-contain"
                        />
                      )}
                      {page.selected && (
                        <div className="absolute top-1 right-1 bg-black text-white rounded-full p-0.5">
                          <CheckSquare size={12} />
                        </div>
                      )}
                      <div className="absolute bottom-0 left-0 right-0 bg-black/70 text-white text-xs py-0.5">
                        {page.pageNumber}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {!includeAllPages && (
                <p className="text-sm text-gray-600">
                  已选择 {selectedCount} / {pages.length} 页
                </p>
              )}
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
                  当前页面: {progress.currentPage}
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
                      <div>转换页数: {result.pageCount} 页</div>
                      <div>图片格式: {result.format.toUpperCase()}</div>
                      <div className="col-span-2">ZIP大小: {formatFileSize(result.fileSize)}</div>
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
                  {t('ui.common.download')} Images (ZIP)
                </button>
              ) : (
                <button
                  onClick={handleConvert}
                  disabled={
                    (!includeAllPages && selectedCount === 0) ||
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
                      <ImageIcon className="h-5 w-5" />
                      Start Convert ({includeAllPages ? pages.length : selectedCount} {t('ui.common.pages')})
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </>
      )}

      {/* 使用提示 */}
      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Support PNG, JPEG, WebP formats</li>
            <li>• Select DPI (72/150/300) to control image resolution</li>
            <li>• Converted images will be packaged as ZIP file for download</li>
            <li>• JPEG format does not support transparency, background color can be set</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}


