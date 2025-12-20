import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Trash2,
  RotateCw,
  Copy,
  CheckSquare,
  Square,
  MoveVertical,
  Eye,
  AlertTriangle
} from 'lucide-react'
import { PDFDocument, degrees } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import type { PdfPageInfo, ProcessProgress, ProcessResult } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

// Configure PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

export default function PdfPages() {
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState<PdfPageInfo[]>([])
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [selectMode, setSelectMode] = useState(false)
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)
  const [progress, setProgress] = useState<ProcessProgress>({
    status: 'idle',
    message: ''
  })
  const [result, setResult] = useState<ProcessResult | null>(null)
  const [modifications, setModifications] = useState<string[]>([])

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()

  // Clear results when configuration changes
  useEffect(() => {
    setResult(null)
  }, [pages, modifications])

  // Generate unique ID
  const generateId = () => `page_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Generate page thumbnail
  const generateThumbnail = async (pdfDoc: any, pageNum: number): Promise<string> => {
    try {
      const page = await pdfDoc.getPage(pageNum)
      const viewport = page.getViewport({ scale: 0.5 })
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

  // Handle file upload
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
    setProgress({ status: 'loading', message: t('ui.common.loading') })
    setPages([])
    setSelectedIds(new Set())
    setModifications([])
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const totalPages = pdfDoc.numPages

      const pagesData: PdfPageInfo[] = []
      for (let i = 1; i <= totalPages; i++) {
        setProgress({
          status: 'loading',
          message: `Loading page ${i}/${totalPages}...`,
          current: i,
          total: totalPages
        })

        const page = await pdfDoc.getPage(i)
        const viewport = page.getViewport({ scale: 1 })
        const thumbnail = await generateThumbnail(pdfDoc, i)

        pagesData.push({
          id: generateId(),
          pageNumber: i,
          thumbnail,
          width: viewport.width,
          height: viewport.height,
          rotation: 0,
          selected: false
        })
      }

      setPages(pagesData)
      setProgress({ status: 'idle', message: '' })
      success(
        'PDF loaded successfully',
        [{ label: t('ui.common.totalPages'), value: totalPages }],
        `Successfully loaded ${totalPages} pages`
      )

    } catch (err) {
      console.error('Failed to load PDF:', err)
      showError('Failed to load PDF', (err as Error).message || 'Unable to read PDF file')
      setFile(null)
      setPages([])
      setProgress({ status: 'error', message: 'Load failed', error: (err as Error).message })
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError, success])

  // 切换页面选中状态
  const togglePageSelection = (pageId: string) => {
    setSelectedIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(pageId)) {
        newSet.delete(pageId)
      } else {
        newSet.add(pageId)
      }
      return newSet
    })
  }

  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedIds.size === pages.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(pages.map(p => p.id)))
    }
  }

  // 删除页面
  const deletePages = (pageIds?: string[]) => {
    const idsToDelete = pageIds || Array.from(selectedIds)
    if (idsToDelete.length === 0) {
      showError('No pages selected', 'Please select pages to delete')
      return
    }

    if (pages.length - idsToDelete.length < 1) {
      showError('Cannot delete', 'PDF must have at least one page')
      return
    }

    setPages(prev => prev.filter(p => !idsToDelete.includes(p.id)))
    setSelectedIds(new Set())
    setModifications(prev => [...prev, `Deleted ${idsToDelete.length} pages`])
  }

  // 旋转页面
  const rotatePages = (pageIds?: string[], angle: number = 90) => {
    const idsToRotate = pageIds || Array.from(selectedIds)
    if (idsToRotate.length === 0) {
      showError('No pages selected', 'Please select pages to rotate first')
      return
    }

    setPages(prev => prev.map(p => {
      if (idsToRotate.includes(p.id)) {
        const newRotation = (p.rotation + angle) % 360
        return { ...p, rotation: newRotation }
      }
      return p
    }))

    setModifications(prev => [...prev, `Rotated ${idsToRotate.length} pages (${angle}°)`])
  }

  // 复制页面
  const duplicatePages = (pageIds?: string[]) => {
    const idsToDuplicate = pageIds || Array.from(selectedIds)
    if (idsToDuplicate.length === 0) {
      showError('No pages selected', 'Please select pages to copy first')
      return
    }

    const newPages: PdfPageInfo[] = []
    pages.forEach(page => {
      newPages.push(page)
      if (idsToDuplicate.includes(page.id)) {
        newPages.push({
          ...page,
          id: generateId(),
          isDuplicate: true,
          originalPageNumber: page.pageNumber
        })
      }
    })

    setPages(newPages)
    setSelectedIds(new Set())
    setModifications(prev => [...prev, `Copied ${idsToDuplicate.length} pages`])
  }

  // 拖拽开始
  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  // 拖拽结束
  const handleDragEnd = () => {
    setDraggedIndex(null)
  }

  // 拖拽经过
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()

    if (draggedIndex === null || draggedIndex === index) return

    const newPages = [...pages]
    const [draggedPage] = newPages.splice(draggedIndex, 1)
    newPages.splice(index, 0, draggedPage)

    setPages(newPages)
    setDraggedIndex(index)

    // 记录重排操作
    if (!modifications.includes('Adjusted page order')) {
      setModifications(prev => [...prev, 'Adjusted page order'])
    }
  }

  // 应用修改
  const handleApply = async () => {
    if (!file || pages.length === 0) return

    if (modifications.length === 0) {
      showError('No modifications', 'You have not made any modifications yet')
      return
    }

    setProgress({
      status: 'processing',
      message: t('ui.common.processing'),
      current: 0,
      total: pages.length
    })
    setResult(null)

    try {
      // 加载原始PDF
      const arrayBuffer = await file.arrayBuffer()
      const originalPdfDoc = await PDFDocument.load(arrayBuffer)

      // 创建新PDF
      const newPdfDoc = await PDFDocument.create()

      // 按照当前页面顺序处理
      for (let i = 0; i < pages.length; i++) {
        const pageInfo = pages[i]

        setProgress(prev => ({
          ...prev,
          message: `Processing page ${i + 1}/${pages.length}...`,
          current: i + 1
        }))

        // 复制原始页面
        const [copiedPage] = await newPdfDoc.copyPages(
          originalPdfDoc,
          [pageInfo.pageNumber - 1]
        )

        // 应用旋转
        if (pageInfo.rotation !== 0) {
          copiedPage.setRotation(degrees(pageInfo.rotation))
        }

        newPdfDoc.addPage(copiedPage)
      }

      // 保存PDF
      const pdfBytes = await newPdfDoc.save()

      const fileName = file.name.replace(/\.pdf$/i, '_edited.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      const originalPages = (await PDFDocument.load(arrayBuffer)).getPageCount()

      setResult({
        blobUrl: url,
        fileName,
        originalPages,
        finalPages: pages.length,
        operations: modifications,
        fileSize: blob.size
      })

      setProgress({ status: 'completed', message: t('ui.common.processingComplete') })

      success('Processing successful', [
        { label: 'Original Pages', value: originalPages },
        { label: 'Final Pages', value: pages.length },
        { label: 'File Name', value: fileName }
      ])

    } catch (err) {
      console.error(t('ui.common.processingFailed'), err)
      setProgress({
        status: 'error',
        message: t('ui.common.processingFailed'),
        error: (err as Error).message
      })
      showError(t('ui.common.processingFailed'), (err as Error).message || t('ui.common.unknownError'))
    }
  }

  // 处理下载
  const handleDownload = () => {
    if (!result) return

    const a = document.createElement('a')
    a.href = result.blobUrl
    a.download = result.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(result.blobUrl)
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 获取页面方向标签
  const getOrientationLabel = (width: number, height: number, rotation: number): string => {
    const effectiveRotation = rotation % 180
    const isRotated = effectiveRotation === 90 || effectiveRotation === 270
    const effectiveWidth = isRotated ? height : width
    const effectiveHeight = isRotated ? width : height

    return effectiveWidth > effectiveHeight ? t('ui.common.landscape') : t('ui.common.portrait')
  }

  return (
    <div className="space-y-6">
      {/* Upload Area */}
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
              {t('ui.common.clickToUpload')}
            </p>
            <p className="text-sm text-gray-500">
              {t('ui.common.supportSinglePdf')}
            </p>
          </label>
        </div>
      )}

      {/* Loading state */}
      {progress.status === 'loading' && (
        <div className="text-center py-12">
          <Loader2 className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">{progress.message}</p>
          {progress.total && (
            <p className="text-sm text-gray-500 mt-2">
              {progress.current} / {progress.total}
            </p>
          )}
        </div>
      )}

      {/* PDF Loaded */}
      {file && pages.length > 0 && progress.status !== 'loading' && (
        <>
          {/* File Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {pages.length} pages · {formatFileSize(file.size)}
                  {modifications.length > 0 && ` · ${modifications.length} modifications`}
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setPages([])
                  setSelectedIds(new Set())
                  setModifications([])
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                {t('ui.common.reset')}
              </button>
            </div>

            {/* Modifications */}
            {modifications.length > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-gray-600">
                    <span className="font-medium">{t('ui.common.modificationsMade')}</span>
                    <ul className="mt-1 space-y-0.5">
                      {modifications.map((mod, index) => (
                        <li key={index}>• {mod}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Toolbar */}
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex flex-wrap items-center gap-3">
              {/* Selection Mode */}
              <button
                onClick={() => {
                  setSelectMode(!selectMode)
                  if (selectMode) {
                    setSelectedIds(new Set())
                  }
                }}
                className={`
                  flex items-center gap-2 px-4 py-2 border rounded-lg text-sm font-medium transition-all
                  ${selectMode
                    ? 'border-black bg-black text-white'
                    : 'border-gray-300 hover:border-gray-400'
                  }
                `}
              >
                {selectMode ? <CheckSquare size={16} /> : <Square size={16} />}
                {selectMode ? t('ui.common.cancel') : t('ui.common.batchSelect')}
              </button>

              {/* Select All */}
              {selectMode && (
                <button
                  onClick={toggleSelectAll}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm hover:border-gray-400 transition-colors"
                >
                  {selectedIds.size === pages.length ? 'Deselect All' : 'Select All'}
                  {selectedIds.size > 0 && ` (${selectedIds.size})`}
                </button>
              )}

              <div className="flex-1" />

              {/* Actions */}
              <button
                onClick={() => rotatePages(undefined, 90)}
                disabled={selectedIds.size === 0 && !selectMode}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm hover:border-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                title={t('ui.common.rotateClockwise90')}
              >
                <RotateCw size={16} />
                Rotate
              </button>

              <button
                onClick={() => duplicatePages()}
                disabled={selectedIds.size === 0}
                className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg text-sm hover:border-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Copy size={16} />
                {t('ui.common.copy')}
              </button>

              <button
                onClick={() => deletePages()}
                disabled={selectedIds.size === 0 || pages.length <= 1}
                className="flex items-center gap-2 px-4 py-2 border border-red-300 text-red-600 rounded-lg text-sm hover:bg-red-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 size={16} />
                Delete
              </button>
            </div>

            {selectedIds.size > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-600">
                {selectedIds.size} pages selected
              </div>
            )}
          </div>

          {/* Pages Grid */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium text-gray-900">Page Preview</h3>
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <MoveVertical size={14} />
                <span>Drag pages to reorder</span>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {pages.map((page, index) => (
                <div
                  key={page.id}
                  draggable
                  onDragStart={() => handleDragStart(index)}
                  onDragEnd={handleDragEnd}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onClick={() => selectMode && togglePageSelection(page.id)}
                  className={`
                    relative bg-white border-2 rounded-lg overflow-hidden cursor-move transition-all group
                    ${draggedIndex === index ? 'opacity-50 scale-95' : ''}
                    ${selectedIds.has(page.id) ? 'border-blue-500 ring-2 ring-blue-200' : 'border-gray-200 hover:border-gray-300'}
                    ${selectMode ? 'cursor-pointer' : ''}
                  `}
                >
                  {/* Thumbnail */}
                  <div
                    className="aspect-[3/4] bg-gray-100 flex items-center justify-center overflow-hidden"
                    style={{
                      transform: `rotate(${page.rotation}deg)`
                    }}
                  >
                    {page.thumbnail ? (
                      <img
                        src={page.thumbnail}
                        alt={`Page ${index + 1}`}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <Eye className="h-8 w-8 text-gray-400" />
                    )}
                  </div>

                  {/* Page Number */}
                  <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                    {index + 1}
                  </div>

                  {/* Selection Indicator */}
                  {selectMode && (
                    <div className={`
                      absolute top-2 right-2 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all
                      ${selectedIds.has(page.id)
                        ? 'bg-blue-500 border-blue-500'
                        : 'bg-white border-gray-300 group-hover:border-gray-400'
                      }
                    `}>
                      {selectedIds.has(page.id) && (
                        <CheckSquare size={14} className="text-white" />
                      )}
                    </div>
                  )}

                  {/* Quick Actions */}
                  {!selectMode && (
                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          rotatePages([page.id], 90)
                        }}
                        className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                        title={t('ui.common.rotate')}
                      >
                        <RotateCw size={16} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicatePages([page.id])
                        }}
                        className="p-2 bg-white rounded-full hover:bg-gray-100 transition-colors"
                        title={t('ui.common.copy')}
                      >
                        <Copy size={16} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          if (pages.length > 1) {
                            deletePages([page.id])
                          }
                        }}
                        disabled={pages.length <= 1}
                        className="p-2 bg-white rounded-full hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title={t('ui.common.delete')}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}

                  {/* Page Info */}
                  <div className="p-2 text-xs text-gray-600 bg-white border-t border-gray-200">
                    <div>{getOrientationLabel(page.width, page.height, page.rotation)}</div>
                    {page.rotation !== 0 && (
                      <div className="text-blue-600">{page.rotation}° rotated</div>
                    )}
                    {page.isDuplicate && (
                      <div className="text-green-600">Copied page</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Progress Bar */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{progress.message}</span>
                {progress.total && (
                  <span className="text-gray-500">
                    {progress.current} / {progress.total}
                  </span>
                )}
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{
                    width: progress.total
                      ? `${((progress.current || 0) / progress.total) * 100}%`
                      : '100%'
                  }}
                />
              </div>
            </div>
          )}

          {/* Result Display */}
          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>Processing successful!</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>Original Pages: {result.originalPages}</li>
                <li>Final Pages: {result.finalPages}</li>
                <li>File Size: {formatFileSize(result.fileSize)}</li>
                <li>Output File: {result.fileName}</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.downloadProcessedPdf')}
              </button>
            </div>
          )}

          {/* Apply Button */}
          <div>
            <button
              onClick={handleApply}
              disabled={
                modifications.length === 0 ||
                progress.status === 'processing' ||
                result !== null
              }
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {progress.status === 'processing' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('ui.common.applying')}
                </>
              ) : (
                <>
                  <CheckCircle className="h-5 w-5" />
                  {t('ui.common.applyModifications')}
                </>
              )}
            </button>
          </div>
        </>
      )}

      {/* Usage Tips */}
      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Upload PDF to view all page thumbnails</li>
            <li>• Drag pages to reorder</li>
            <li>• Hover over pages for quick actions (rotate, copy, delete)</li>
            <li>• Enable "Batch Select" mode to operate on multiple pages</li>
            <li>• Support rotation (90° increments), copy, and delete pages</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

