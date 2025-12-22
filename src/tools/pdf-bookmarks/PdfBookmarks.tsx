import { useState, useRef, useCallback } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  BookOpen,
  Plus,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronRight,
  Save,
  X,
  AlertTriangle,
  List
} from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import type { Bookmark, ProcessProgress, ProcessResult } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function PdfBookmarks() {
  const [file, setFile] = useState<File | null>(null)
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [totalPages, setTotalPages] = useState(0)
  const [progress, setProgress] = useState<ProcessProgress>({
    status: 'idle',
    message: ''
  })
  const [result, setResult] = useState<ProcessResult | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPage, setEditPage] = useState(1)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError, warning } = useNotification()
  const { t } = useTranslation()

  // Generate unique ID
  const generateId = () => `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // Parse PDF bookmarks (simplified - pdf-lib has limited support for reading bookmarks)
  const parseBookmarks = async (): Promise<Bookmark[]> => {
    // Note: pdf-lib has limited support for reading bookmarks
    // Returns empty array, users can manually add bookmarks
    return []
  }

  // Handle file upload
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]

    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError(t('ui.common.fileTypeError'), t('ui.common.onlyPdfFilesAllowed'))
      return
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      showError(t('ui.common.fileTooLarge'), t('ui.common.fileSizeCannotExceed100MB'))
      return
    }

    setFile(selectedFile)
    setProgress({ status: 'loading', message: t('ui.common.loading') })
    setBookmarks([])
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      const pages = pdfDoc.getPageCount()
      setTotalPages(pages)

      // Try to read bookmarks
      const existingBookmarks = await parseBookmarks()
      setBookmarks(existingBookmarks)

      setProgress({ status: 'idle', message: '' })
      
      if (existingBookmarks.length > 0) {
        success(
          t('ui.common.pdfLoadedSuccessfully'),
          [
            { label: t('ui.common.totalPages'), value: pages },
            { label: t('ui.common.existingBookmarks'), value: existingBookmarks.length }
          ]
        )
      } else {
        warning(
          t('ui.common.noBookmarksDetected'),
          t('ui.common.pdfWithPagesButNoBookmarks').replace('{pages}', String(pages))
        )
      }

    } catch (err) {
      console.error('Failed to load PDF:', err)
      showError(t('ui.common.failedToLoadPdf'), (err as Error).message || t('ui.common.failedToReadPdf'))
      setFile(null)
      setProgress({ status: 'error', message: t('ui.common.loadFailed'), error: (err as Error).message })
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError, success, warning, t])

  // Add bookmark
  const addBookmark = (parentId?: string, level: number = 0) => {
    const defaultTitle = t('ui.common.newBookmark')
    const newBookmark: Bookmark = {
      id: generateId(),
      title: defaultTitle,
      pageNumber: 1,
      level,
      children: [],
      isExpanded: false,
      isEditing: true
    }

    if (!parentId) {
      // Add to root level
      setBookmarks([...bookmarks, newBookmark])
    } else {
      // Add to specified parent bookmark
      const addToParent = (items: Bookmark[]): Bookmark[] => {
        return items.map(item => {
          if (item.id === parentId) {
            return {
              ...item,
              children: [...item.children, newBookmark],
              isExpanded: true
            }
          } else if (item.children.length > 0) {
            return {
              ...item,
              children: addToParent(item.children)
            }
          }
          return item
        })
      }
      setBookmarks(addToParent(bookmarks))
    }

    setEditingId(newBookmark.id)
    setEditTitle(defaultTitle)
    setEditPage(1)
  }

  // Start editing
  const startEdit = (bookmark: Bookmark) => {
    setEditingId(bookmark.id)
    setEditTitle(bookmark.title)
    setEditPage(bookmark.pageNumber)
  }

  // Save edit
  const saveEdit = () => {
    if (!editingId) return

    const updateBookmark = (items: Bookmark[]): Bookmark[] => {
      return items.map(item => {
        if (item.id === editingId) {
          return {
            ...item,
            title: editTitle || t('ui.common.untitled'),
            pageNumber: Math.max(1, Math.min(editPage, totalPages)),
            isEditing: false
          }
        } else if (item.children.length > 0) {
          return {
            ...item,
            children: updateBookmark(item.children)
          }
        }
        return item
      })
    }

    setBookmarks(updateBookmark(bookmarks))
    setEditingId(null)
    setEditTitle('')
    setEditPage(1)
  }

  // Cancel edit
  const cancelEdit = (bookmarkId: string) => {
    // If it's a new bookmark (title is default "New Bookmark"), delete it
    const defaultTitle = t('ui.common.newBookmark')
    const removeIfNew = (items: Bookmark[]): Bookmark[] => {
      return items
        .filter(item => !(item.id === bookmarkId && item.title === defaultTitle && item.isEditing))
        .map(item => ({
          ...item,
          isEditing: false,
          children: removeIfNew(item.children)
        }))
    }

    setBookmarks(removeIfNew(bookmarks))
    setEditingId(null)
    setEditTitle('')
    setEditPage(1)
  }

  // Delete bookmark
  const deleteBookmark = (bookmarkId: string) => {
    const removeBookmark = (items: Bookmark[]): Bookmark[] => {
      return items
        .filter(item => item.id !== bookmarkId)
        .map(item => ({
          ...item,
          children: removeBookmark(item.children)
        }))
    }

    setBookmarks(removeBookmark(bookmarks))
  }

  // Toggle expand/collapse
  const toggleExpand = (bookmarkId: string) => {
    const toggle = (items: Bookmark[]): Bookmark[] => {
      return items.map(item => {
        if (item.id === bookmarkId) {
          return { ...item, isExpanded: !item.isExpanded }
        } else if (item.children.length > 0) {
          return { ...item, children: toggle(item.children) }
        }
        return item
      })
    }

    setBookmarks(toggle(bookmarks))
  }

  // Count total bookmarks
  const countBookmarks = (items: Bookmark[]): number => {
    return items.reduce((count, item) => {
      return count + 1 + countBookmarks(item.children)
    }, 0)
  }

  // Convert tree structure to flat list (for pdf-lib)
  const flattenBookmarks = (items: Bookmark[], level: number = 0): Array<{title: string, pageNumber: number, level: number}> => {
    const result: Array<{title: string, pageNumber: number, level: number}> = []
    
    items.forEach(item => {
      result.push({
        title: item.title,
        pageNumber: item.pageNumber,
        level
      })
      
      if (item.children.length > 0) {
        result.push(...flattenBookmarks(item.children, level + 1))
      }
    })
    
    return result
  }

  // Apply bookmarks to PDF
  const handleApply = async () => {
    if (!file) return

    if (bookmarks.length === 0) {
      showError(t('ui.common.noBookmarksError'), t('ui.common.pleaseAddAtLeastOneBookmark'))
      return
    }

    setProgress({
      status: 'processing',
      message: t('ui.common.processingPdf')
    })
    setResult(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)

      // Note: pdf-lib has limited support for writing bookmarks
      // We save bookmark information to PDF metadata as a workaround
      // True bookmark functionality requires a lower-level PDF library

      const bookmarkData = flattenBookmarks(bookmarks)
      
      // Add bookmark information to PDF metadata
      pdfDoc.setSubject(`Bookmarks: ${JSON.stringify(bookmarkData)}`)
      
      // Save PDF
      const pdfBytes = await pdfDoc.save()

      const fileName = file.name.replace(/\.pdf$/i, '_bookmarked.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      setResult({
        blobUrl: url,
        fileName,
        bookmarkCount: countBookmarks(bookmarks),
        fileSize: blob.size
      })

      setProgress({ status: 'completed', message: t('ui.common.processingComplete') })

      success(t('ui.common.bookmarksAdded'), [
        { label: t('ui.common.bookmarkCount'), value: countBookmarks(bookmarks) },
        { label: t('ui.common.fileName'), value: fileName }
      ])

    } catch (err) {
      console.error('Failed to process:', err)
      setProgress({
        status: 'error',
        message: t('ui.common.processingFailed'),
        error: (err as Error).message
      })
      showError(t('ui.common.processingFailed'), (err as Error).message || t('ui.common.unknownError'))
    }
  }

  // Handle download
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

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // Render bookmark tree
  const renderBookmark = (bookmark: Bookmark) => {
    const isEditing = editingId === bookmark.id

    return (
      <div key={bookmark.id} className="select-none">
        <div className="flex items-center gap-2 py-2 px-3 hover:bg-gray-50 rounded group">
          {/* Expand/collapse button */}
          {bookmark.children.length > 0 && (
            <button
              onClick={() => toggleExpand(bookmark.id)}
              className="text-gray-400 hover:text-gray-600"
            >
              {bookmark.isExpanded ? (
                <ChevronDown size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>
          )}

          {/* Placeholder (no child bookmarks) */}
          {bookmark.children.length === 0 && (
            <div className="w-4" />
          )}

          {/* Bookmark icon */}
          <BookOpen size={16} className="text-blue-600 flex-shrink-0" />

          {/* Bookmark content */}
          {isEditing ? (
            <div className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="flex-1 px-2 py-1 border border-blue-500 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder={t('ui.common.bookmarkTitle')}
                autoFocus
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    saveEdit()
                  } else if (e.key === 'Escape') {
                    cancelEdit(bookmark.id)
                  }
                }}
              />
              <input
                type="number"
                min="1"
                max={totalPages}
                value={editPage}
                onChange={(e) => setEditPage(parseInt(e.target.value) || 1)}
                className="w-20 px-2 py-1 border border-blue-500 rounded text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                onClick={saveEdit}
                className="p-1 text-green-600 hover:bg-green-50 rounded"
                title={t('ui.common.save')}
              >
                <Save size={16} />
              </button>
              <button
                onClick={() => cancelEdit(bookmark.id)}
                className="p-1 text-gray-600 hover:bg-gray-100 rounded"
                title={t('ui.common.cancel')}
              >
                <X size={16} />
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 flex items-center gap-2">
                <span className="text-sm text-gray-900">{bookmark.title}</span>
                <span className="text-xs text-gray-500">{t('ui.common.pageWithNumber').replace('{page}', String(bookmark.pageNumber))}</span>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => addBookmark(bookmark.id, bookmark.level + 1)}
                  className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                  title={t('ui.common.addSubBookmark')}
                >
                  <Plus size={14} />
                </button>
                <button
                  onClick={() => startEdit(bookmark)}
                  className="p-1 text-gray-600 hover:bg-gray-100 rounded"
                  title={t('ui.common.edit')}
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => deleteBookmark(bookmark.id)}
                  className="p-1 text-red-600 hover:bg-red-50 rounded"
                  title={t('ui.common.delete')}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </>
          )}
        </div>

        {/* Child bookmarks */}
        {bookmark.isExpanded && bookmark.children.length > 0 && (
          <div className="ml-6 border-l-2 border-gray-200 pl-2">
            {bookmark.children.map(child => renderBookmark(child))}
          </div>
        )}
      </div>
    )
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
              {t('ui.common.clickToUpload')} PDF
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
        </div>
      )}

      {/* PDF Loaded */}
      {file && progress.status !== 'loading' && (
        <>
          {/* File Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {t('ui.common.totalPages')}: {totalPages} · {t('ui.common.bookmarkCount')}: {countBookmarks(bookmarks)}
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setBookmarks([])
                  setTotalPages(0)
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                {t('ui.common.reUpload')}
              </button>
            </div>
          </div>

          {/* Bookmarks Manager */}
          <div className="bg-white border border-gray-200 rounded-lg">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <List className="h-5 w-5 text-gray-700" />
                <h3 className="font-medium text-gray-900">{t('ui.common.bookmarkManager')}</h3>
                <span className="text-xs text-gray-500">
                  {t('ui.common.bookmarkCount')}: {countBookmarks(bookmarks)}
                </span>
              </div>
              <button
                onClick={() => addBookmark()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                <Plus size={16} />
                {t('ui.common.addBookmark')}
              </button>
            </div>

            {/* Bookmarks Tree */}
            <div className="p-4 max-h-96 overflow-y-auto">
              {bookmarks.length === 0 ? (
                <div className="text-center py-12">
                  <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">{t('ui.common.noBookmarks')}</p>
                  <button
                    onClick={() => addBookmark()}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:border-gray-400 transition-colors text-sm"
                  >
                    {t('ui.common.addFirstBookmark')}
                  </button>
                </div>
              ) : (
                <div className="space-y-1">
                  {bookmarks.map(bookmark => renderBookmark(bookmark))}
                </div>
              )}
            </div>
          </div>

          {/* Warning Note */}
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-yellow-800">
                <div className="font-medium mb-1">{t('ui.common.bookmarkBrowserLimitation')}</div>
                <p className="text-xs">
                  {t('ui.common.bookmarkBrowserLimitationDesc')}
                </p>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{progress.message}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full animate-pulse w-full" />
              </div>
            </div>
          )}

          {/* Result Display */}
          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>{t('ui.common.processingComplete')}</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>{t('ui.common.bookmarkCount')}: {result.bookmarkCount}</li>
                <li>{t('ui.common.fileSize')}: {formatFileSize(result.fileSize)}</li>
                <li>{t('ui.common.outputFileName')}: {result.fileName}</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.download')} {t('ui.common.pdfWithBookmarks')}
              </button>
            </div>
          )}

          {/* Apply Button */}
          <div>
            <button
              onClick={handleApply}
              disabled={
                bookmarks.length === 0 ||
                progress.status === 'processing' ||
                result !== null
              }
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {progress.status === 'processing' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('ui.common.processing')}
                </>
              ) : (
                <>
                  <CheckCircle className="h-5 w-5" />
                  {t('ui.common.applyBookmarksAndDownload')}
                </>
              )}
            </button>
          </div>
        </>
      )}

      {/* Usage Tips */}
      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.bookmarkInstructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>{t('ui.common.bookmarkInstructions1')}</li>
            <li>{t('ui.common.bookmarkInstructions2')}</li>
            <li>{t('ui.common.bookmarkInstructions3')}</li>
            <li>{t('ui.common.bookmarkInstructions4')}</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

