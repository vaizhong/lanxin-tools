import { useState, useRef, useCallback } from 'react'
import { Upload, X, GripVertical, Download, Plus, FileText, Loader2 } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import type { PdfFile, MergeProgress, MergedPdfResult } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

// 配置 PDF.js worker - 使用本地文件
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

export default function PdfMerger() {
  const [files, setFiles] = useState<PdfFile[]>([])
  const [progress, setProgress] = useState<MergeProgress>({
    current: 0,
    total: 0,
    currentFileName: '',
    status: 'idle'
  })
  const [outputFileName, setOutputFileName] = useState('merged.pdf')
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [mergedResult, setMergedResult] = useState<MergedPdfResult | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  // 生成唯一ID
  const generateId = () => `pdf_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 获取PDF页数
  const getPdfPageCount = async (file: File): Promise<number> => {
    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      return pdf.numPages
    } catch (err) {
      console.error('Failed to get PDF page count:', err)
      throw new Error(t('ui.common.fileReadFailed'))
    }
  }

  // 生成PDF首页缩略图
  const generateThumbnail = async (file: File): Promise<string> => {
    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const page = await pdf.getPage(1)
      
      const viewport = page.getViewport({ scale: 0.3 })
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      
      if (!context) throw new Error('Canvas context creation failed')
      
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
    const selectedFiles = Array.from(e.target.files || [])
    
    if (selectedFiles.length === 0) return

    // 检查文件类型
    const pdfFiles = selectedFiles.filter(file => file.type === 'application/pdf')
    if (pdfFiles.length !== selectedFiles.length) {
      showError(t('ui.common.fileTypeError'), 'Only PDF files are allowed')
      return
    }

    // 检查文件大小
    const oversizedFiles = pdfFiles.filter(file => file.size > 100 * 1024 * 1024) // 100MB
    if (oversizedFiles.length > 0) {
      showError(t('ui.common.fileTooLarge'), `The following files exceed 100MB: ${oversizedFiles.map(f => f.name).join(', ')}`)
    }

    // 处理每个文件
    const newFiles: PdfFile[] = pdfFiles.map(file => ({
      id: generateId(),
      file,
      name: file.name,
      size: file.size,
      pageCount: 0,
      status: 'loading' as const
    }))

    setFiles(prev => [...prev, ...newFiles])

    // 异步获取页数和缩略图
    for (const pdfFile of newFiles) {
      try {
        const [pageCount, thumbnail] = await Promise.all([
          getPdfPageCount(pdfFile.file),
          generateThumbnail(pdfFile.file)
        ])

        setFiles(prev => prev.map(f => 
          f.id === pdfFile.id 
            ? { ...f, pageCount, thumbnail, status: 'ready' }
            : f
        ))
      } catch (err) {
        setFiles(prev => prev.map(f => 
          f.id === pdfFile.id 
            ? { ...f, status: 'error', error: (err as Error).message }
            : f
        ))
      }
    }

    // 重置input
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError])

  // 删除文件
  const handleRemoveFile = (fileId: string) => {
    setFiles(prev => prev.filter(f => f.id !== fileId))
    // 清除之前的合并结果
    if (mergedResult) {
      URL.revokeObjectURL(mergedResult.blobUrl)
      setMergedResult(null)
    }
  }

  // 下载合并后的PDF
  const handleDownload = () => {
    if (!mergedResult) return

    const a = document.createElement('a')
    a.href = mergedResult.blobUrl
    a.download = mergedResult.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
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

    const newFiles = [...files]
    const [draggedFile] = newFiles.splice(draggedIndex, 1)
    newFiles.splice(index, 0, draggedFile)
    
    setFiles(newFiles)
    setDraggedIndex(index)
  }

  // 合并PDF
  const handleMerge = async () => {
    if (files.length === 0) {
      showError(t('ui.common.noFiles'), t('ui.common.pleaseUploadFiles'))
      return
    }

    const readyFiles = files.filter(f => f.status === 'ready')
    if (readyFiles.length === 0) {
      showError(t('ui.common.filesNotReady'), t('ui.common.waitForFilesToLoad'))
      return
    }

    if (readyFiles.length < files.length) {
      showError(t('ui.common.someFilesFailed'), t('ui.common.removeFailedFiles'))
      return
    }

    setProgress({
      current: 0,
      total: readyFiles.length,
      currentFileName: '',
      status: 'processing'
    })

    try {
      // 创建新的PDF文档
      const mergedPdf = await PDFDocument.create()

      // 逐个处理PDF文件
      for (let i = 0; i < readyFiles.length; i++) {
        const pdfFile = readyFiles[i]
        
        setProgress(prev => ({
          ...prev,
          current: i + 1,
          currentFileName: pdfFile.name
        }))

        // 加载PDF
        const arrayBuffer = await pdfFile.file.arrayBuffer()
        const pdf = await PDFDocument.load(arrayBuffer)
        
        // 复制所有页面
        const pageIndices = Array.from({ length: pdf.getPageCount() }, (_, i) => i)
        const copiedPages = await mergedPdf.copyPages(pdf, pageIndices)
        
        // 添加到合并的PDF中
        copiedPages.forEach(page => mergedPdf.addPage(page))
      }

      // 保存PDF
      const pdfBytes = await mergedPdf.save()
      
      // 创建Blob和URL，但不自动下载
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const fileName = outputFileName.endsWith('.pdf') ? outputFileName : `${outputFileName}.pdf`
      
      const totalPages = readyFiles.reduce((sum, f) => sum + f.pageCount, 0)
      
      // 存储结果
      setMergedResult({
        blobUrl: url,
        fileName,
        fileCount: readyFiles.length,
        totalPages,
        fileSize: blob.size
      })

      setProgress(prev => ({ ...prev, status: 'completed' }))
      
      success(
        t('ui.common.mergeSuccess'),
        [
          { label: t('ui.common.fileCount'), value: readyFiles.length },
          { label: t('ui.common.totalPages'), value: totalPages },
          { label: t('ui.common.fileSize'), value: formatFileSize(blob.size) }
        ],
        t('ui.common.mergedFiles').replace('{count}', readyFiles.length.toString()).replace('{pages}', totalPages.toString())
      )

    } catch (err) {
      console.error('合并失败:', err)
      setProgress(prev => ({ 
        ...prev, 
        status: 'error',
        error: (err as Error).message 
      }))
      
      showError(t('ui.common.mergeFailed'), (err as Error).message || t('ui.common.unknownError'))
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const totalPages = files.filter(f => f.status === 'ready').reduce((sum, f) => sum + f.pageCount, 0)
  const totalSize = files.reduce((sum, f) => sum + f.size, 0)

  return (
    <div className="space-y-6">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/pdf"
          multiple
          onChange={handleFileChange}
          className="hidden"
          id="pdf-upload"
        />
        <label htmlFor="pdf-upload" className="cursor-pointer">
          <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-900 mb-2">
            {t('ui.common.clickToUpload')}
          </p>
          <p className="text-sm text-gray-500">
            {t('ui.common.supportMultipleFiles')}, {t('ui.common.maxFileSize')} 100MB
          </p>
        </label>
      </div>

      {/* 文件列表 */}
      {files.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">
              {t('ui.common.fileCount')}: {files.length}
            </h3>
            <div className="text-sm text-gray-500">
              {t('ui.common.totalPages')}: {totalPages} · {formatFileSize(totalSize)}
            </div>
          </div>

          <div className="space-y-2">
            {files.map((file, index) => (
              <div
                key={file.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragEnd={handleDragEnd}
                onDragOver={(e) => handleDragOver(e, index)}
                className={`
                  flex items-center gap-4 p-4 bg-white border rounded-lg
                  ${draggedIndex === index ? 'opacity-50' : ''}
                  ${file.status === 'error' ? 'border-red-300 bg-red-50' : 'border-gray-200'}
                  hover:border-gray-300 transition-colors cursor-move
                `}
              >
                {/* 拖拽手柄 */}
                <GripVertical className="h-5 w-5 text-gray-400 flex-shrink-0" />

                {/* 缩略图 */}
                <div className="w-16 h-20 bg-gray-100 rounded flex-shrink-0 overflow-hidden">
                  {file.status === 'loading' && (
                    <div className="w-full h-full flex items-center justify-center">
                      <Loader2 className="h-6 w-6 text-gray-400 animate-spin" />
                    </div>
                  )}
                  {file.status === 'ready' && file.thumbnail && (
                    <img src={file.thumbnail} alt={file.name} className="w-full h-full object-contain" />
                  )}
                  {file.status === 'ready' && !file.thumbnail && (
                    <div className="w-full h-full flex items-center justify-center">
                      <FileText className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                  {file.status === 'error' && (
                    <div className="w-full h-full flex items-center justify-center">
                      <X className="h-8 w-8 text-red-400" />
                    </div>
                  )}
                </div>

                {/* 文件信息 */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-gray-900 truncate">{file.name}</p>
                  <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                    {file.status === 'ready' && (
                      <>
                        <span>{file.pageCount} {t('ui.common.page')}</span>
                        <span>·</span>
                        <span>{formatFileSize(file.size)}</span>
                      </>
                    )}
                    {file.status === 'loading' && (
                      <span className="text-blue-600">{t('ui.common.loading')}</span>
                    )}
                    {file.status === 'error' && (
                      <span className="text-red-600">{file.error || t('ui.common.processingFailed')}</span>
                    )}
                  </div>
                </div>

                {/* 序号 */}
                <div className="text-sm text-gray-500 font-medium">
                  #{index + 1}
                </div>

                {/* 删除按钮 */}
                <button
                  onClick={() => handleRemoveFile(file.id)}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 输出设置 */}
      {files.length > 0 && (
        <div className="bg-gray-50 rounded-lg p-6 space-y-4">
          <h3 className="font-medium text-gray-900">{t('ui.common.settings')}</h3>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              {t('ui.common.outputFileName')}
            </label>
            <input
              type="text"
              value={outputFileName}
              onChange={(e) => {
                setOutputFileName(e.target.value)
                // 输出文件名改变时清除之前的结果
                if (mergedResult) {
                  URL.revokeObjectURL(mergedResult.blobUrl)
                  setMergedResult(null)
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="merged.pdf"
            />
            <p className="mt-1 text-sm text-gray-500">
              {!outputFileName.endsWith('.pdf') && '.pdf extension will be added automatically'}
            </p>
          </div>

          {/* 进度条 */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{t('ui.common.processing')}</span>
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
                {t('ui.common.processing')}: {progress.currentFileName}
              </p>
            </div>
          )}

          {/* 合并结果 */}
          {mergedResult && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <h4 className="font-medium text-green-900 mb-2">✓ {t('ui.common.processingComplete')}</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm text-green-800">
                    <div>{t('ui.common.fileCount')}: {mergedResult.fileCount}</div>
                    <div>{t('ui.common.totalPages')}: {mergedResult.totalPages}</div>
                    <div className="col-span-2">{t('ui.common.fileSize')}: {formatFileSize(mergedResult.fileSize)}</div>
                    <div className="col-span-2 font-medium">{t('ui.common.outputFileName')}: {mergedResult.fileName}</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          <div className="flex gap-3">
            {mergedResult && progress.status === 'completed' ? (
              <button
                onClick={handleDownload}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.download')}
              </button>
            ) : (
              <button
                onClick={handleMerge}
                disabled={
                  files.length === 0 || 
                  files.some(f => f.status !== 'ready') ||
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
                    <Download className="h-5 w-5" />
                    {t('ui.common.start')}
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
      {files.length === 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• {t('ui.common.supportMultipleFiles')}</li>
            <li>• Drag file cards to adjust merge order</li>
            <li>• {t('ui.common.maxFileSize')} 100MB recommended</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

