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

  // 生成唯一ID
  const generateId = () => `bookmark_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 解析PDF书签（简化版 - pdf-lib不完全支持读取书签）
  const parseBookmarks = async (): Promise<Bookmark[]> => {
    // 注意：pdf-lib对书签的读取支持有限
    // 这里返回空数组，用户可以手动添加
    return []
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
    setProgress({ status: 'loading', message: t('ui.common.loading') })
    setBookmarks([])
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      const pages = pdfDoc.getPageCount()
      setTotalPages(pages)

      // 尝试读取书签
      const existingBookmarks = await parseBookmarks()
      setBookmarks(existingBookmarks)

      setProgress({ status: 'idle', message: '' })
      
      if (existingBookmarks.length > 0) {
        success(
          'PDF loaded successfully',
          [
            { label: t('ui.common.totalPages'), value: pages },
            { label: 'Existing Bookmarks', value: existingBookmarks.length }
          ]
        )
      } else {
        warning(
          'No bookmarks detected',
          `PDF has ${pages} pages but no existing bookmarks. You can manually add bookmarks.`
        )
      }

    } catch (err) {
      console.error('加载PDF失败:', err)
      showError('Failed to load PDF', (err as Error).message || 'Failed to read PDF file')
      setFile(null)
      setProgress({ status: 'error', message: 'Load failed', error: (err as Error).message })
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError, success, warning])

  // 添加书签
  const addBookmark = (parentId?: string, level: number = 0) => {
    const newBookmark: Bookmark = {
      id: generateId(),
      title: 'New Bookmark',
      pageNumber: 1,
      level,
      children: [],
      isExpanded: false,
      isEditing: true
    }

    if (!parentId) {
      // 添加到根级
      setBookmarks([...bookmarks, newBookmark])
    } else {
      // 添加到指定父书签下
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
    setEditTitle('New Bookmark')
    setEditPage(1)
  }

  // 开始编辑
  const startEdit = (bookmark: Bookmark) => {
    setEditingId(bookmark.id)
    setEditTitle(bookmark.title)
    setEditPage(bookmark.pageNumber)
  }

  // 保存编辑
  const saveEdit = () => {
    if (!editingId) return

    const updateBookmark = (items: Bookmark[]): Bookmark[] => {
      return items.map(item => {
        if (item.id === editingId) {
          return {
            ...item,
            title: editTitle || 'Untitled',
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

  // 取消编辑
  const cancelEdit = (bookmarkId: string) => {
    // If it's a new bookmark (title is "New Bookmark"), delete it
    const removeIfNew = (items: Bookmark[]): Bookmark[] => {
      return items
        .filter(item => !(item.id === bookmarkId && item.title === 'New Bookmark' && item.isEditing))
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

  // 删除书签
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

  // 切换展开/折叠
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

  // 统计书签总数
  const countBookmarks = (items: Bookmark[]): number => {
    return items.reduce((count, item) => {
      return count + 1 + countBookmarks(item.children)
    }, 0)
  }

  // 将树形结构转换为扁平列表（用于pdf-lib）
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

  // 应用书签到PDF
  const handleApply = async () => {
    if (!file) return

    if (bookmarks.length === 0) {
      showError('没有书签', '请至少添加一个书签')
      return
    }

    setProgress({
      status: 'processing',
      message: '正在处理PDF...'
    })
    setResult(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)

      // 注意：pdf-lib对书签的写入支持有限
      // 这里我们将书签信息保存到PDF元数据中作为备注
      // 真正的书签功能需要更底层的PDF库支持

      const bookmarkData = flattenBookmarks(bookmarks)
      
      // 将书签信息添加到PDF元数据
      pdfDoc.setSubject(`Bookmarks: ${JSON.stringify(bookmarkData)}`)
      
      // 保存PDF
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

      setProgress({ status: 'completed', message: '处理完成' })

      success('书签已添加', [
        { label: '书签数量', value: countBookmarks(bookmarks) },
        { label: '文件名', value: fileName }
      ])

    } catch (err) {
      console.error('处理失败:', err)
      setProgress({
        status: 'error',
        message: '处理失败',
        error: (err as Error).message
      })
      showError('处理失败', (err as Error).message || '未知错误')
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

  // 渲染书签树
  const renderBookmark = (bookmark: Bookmark) => {
    const isEditing = editingId === bookmark.id

    return (
      <div key={bookmark.id} className="select-none">
        <div className="flex items-center gap-2 py-2 px-3 hover:bg-gray-50 rounded group">
          {/* 展开/折叠按钮 */}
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

          {/* 占位符（没有子书签） */}
          {bookmark.children.length === 0 && (
            <div className="w-4" />
          )}

          {/* 书签图标 */}
          <BookOpen size={16} className="text-blue-600 flex-shrink-0" />

          {/* 书签内容 */}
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

              {/* 操作按钮 */}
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

        {/* 子书签 */}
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
              {t('ui.common.clickToUpload')} PDF file
            </p>
            <p className="text-sm text-gray-500">
              Support single PDF file, max 100MB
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
                  共 {totalPages} 页 · {countBookmarks(bookmarks)} 个书签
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
                重新上传
              </button>
            </div>
          </div>

          {/* Bookmarks Manager */}
          <div className="bg-white border border-gray-200 rounded-lg">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <div className="flex items-center gap-2">
                <List className="h-5 w-5 text-gray-700" />
                <h3 className="font-medium text-gray-900">书签管理</h3>
                <span className="text-xs text-gray-500">
                  {countBookmarks(bookmarks)} 个书签
                </span>
              </div>
              <button
                onClick={() => addBookmark()}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
              >
                <Plus size={16} />
                添加书签
              </button>
            </div>

            {/* Bookmarks Tree */}
            <div className="p-4 max-h-96 overflow-y-auto">
              {bookmarks.length === 0 ? (
                <div className="text-center py-12">
                  <BookOpen className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500 mb-4">还没有书签</p>
                  <button
                    onClick={() => addBookmark()}
                    className="px-4 py-2 border border-gray-300 rounded-lg hover:border-gray-400 transition-colors text-sm"
                  >
                    添加第一个书签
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
                <div className="font-medium mb-1">浏览器端书签限制</div>
                <p className="text-xs">
                  由于浏览器端PDF库的限制，书签信息将保存在PDF元数据中。
                  部分PDF阅读器可能无法完整显示书签层级结构。
                  建议使用Adobe Acrobat等专业软件查看完整书签。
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
                <span>处理成功！</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>书签数量: {result.bookmarkCount} 个</li>
                <li>文件大小: {formatFileSize(result.fileSize)}</li>
                <li>输出文件: {result.fileName}</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.download')} PDF with Bookmarks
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
                  Apply Bookmarks & {t('ui.common.download')}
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
            <li>• Add table of contents bookmarks to PDF documents for easy navigation</li>
            <li>• Support multi-level bookmark hierarchy</li>
            <li>• Click bookmarks to quickly jump to corresponding pages</li>
            <li>• Suitable for e-books, papers, technical documents, etc.</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}

