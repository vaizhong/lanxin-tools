import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  FileText,
  User,
  BookOpen,
  Tag,
  Calendar
} from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import type { PdfMetadata as MetadataType, ProcessProgress, ProcessResult } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function PdfMetadata() {
  const [file, setFile] = useState<File | null>(null)
  const [metadata, setMetadata] = useState<MetadataType>({
    title: '',
    author: '',
    subject: '',
    keywords: '',
    creator: '',
    producer: ''
  })
  const [originalMetadata, setOriginalMetadata] = useState<MetadataType>({})
  const [progress, setProgress] = useState<ProcessProgress>({
    status: 'idle',
    message: ''
  })
  const [result, setResult] = useState<ProcessResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  // 清除结果
  useEffect(() => {
    if (file && metadata !== originalMetadata) {
      setResult(null)
    }
  }, [file, metadata, originalMetadata])

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError(t('ui.common.fileTypeError'), 'Only PDF files are allowed')
      return
    }

    setFile(selectedFile)
    setProgress({ status: 'loading', message: t('ui.common.loading') })
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)

      // 读取现有元数据
      const existingMetadata: MetadataType = {
        title: pdfDoc.getTitle() || '',
        author: pdfDoc.getAuthor() || '',
        subject: pdfDoc.getSubject() || '',
        keywords: pdfDoc.getKeywords() || '',
        creator: pdfDoc.getCreator() || '',
        producer: pdfDoc.getProducer() || '',
        creationDate: pdfDoc.getCreationDate(),
        modificationDate: pdfDoc.getModificationDate()
      }

      setMetadata(existingMetadata)
      setOriginalMetadata(existingMetadata)
      setProgress({ status: 'idle', message: '' })

      success('PDF loaded successfully', [
        { label: 'File Name', value: selectedFile.name },
        { label: 'Current Title', value: existingMetadata.title || '(Not set)' }
      ])
    } catch (err) {
      showError('Load failed', (err as Error).message)
      setFile(null)
      setProgress({ status: 'error', message: 'Load failed', error: (err as Error).message })
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [showError, success])

  const handleApply = async () => {
    if (!file) return

    setProgress({ status: 'processing', message: t('ui.common.processing') })
    setResult(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)

      // 设置元数据
      if (metadata.title) pdfDoc.setTitle(metadata.title)
      if (metadata.author) pdfDoc.setAuthor(metadata.author)
      if (metadata.subject) pdfDoc.setSubject(metadata.subject)
      if (metadata.keywords) pdfDoc.setKeywords(metadata.keywords.split(',').map(k => k.trim()))
      if (metadata.creator) pdfDoc.setCreator(metadata.creator)
      pdfDoc.setProducer(t('ui.common.browserDocumentTool'))
      pdfDoc.setModificationDate(new Date())

      const pdfBytes = await pdfDoc.save()
      const fileName = file.name.replace(/\.pdf$/i, '_metadata.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      setResult({
        blobUrl: url,
        fileName,
        fileSize: blob.size
      })

      setProgress({ status: 'completed', message: t('ui.common.processingComplete') })
      success('Metadata updated', [{ label: 'File Name', value: fileName }])
    } catch (err) {
      showError(t('ui.common.processingFailed'), (err as Error).message)
      setProgress({ status: 'error', message: t('ui.common.processingFailed'), error: (err as Error).message })
    }
  }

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

  const formatDate = (date?: Date) => {
    if (!date) return 'Not set'
    return new Date(date).toLocaleString('zh-CN')
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div className="space-y-6">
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
            <p className="text-lg font-medium text-gray-900 mb-2">{t('ui.common.clickToUpload')}</p>
            <p className="text-sm text-gray-500">Support single PDF file, max 100MB</p>
          </label>
        </div>
      )}

      {progress.status === 'loading' && (
        <div className="text-center py-12">
          <Loader2 className="h-12 w-12 text-blue-600 animate-spin mx-auto mb-4" />
          <p className="text-gray-600">{progress.message}</p>
        </div>
      )}

      {file && progress.status !== 'loading' && (
        <>
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {formatFileSize(file.size)}
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setMetadata({})
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                {t('ui.common.reset')}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-6 space-y-4">
            <h3 className="font-medium text-gray-900 mb-4">PDF Metadata</h3>

            <div className="space-y-4">
              {/* 标题 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <FileText size={16} />
                  Title
                </label>
                <input
                  type="text"
                  value={metadata.title || ''}
                  onChange={(e) => setMetadata({ ...metadata, title: e.target.value })}
                  placeholder="PDF Document Title"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* 作者 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <User size={16} />
                  Author
                </label>
                <input
                  type="text"
                  value={metadata.author || ''}
                  onChange={(e) => setMetadata({ ...metadata, author: e.target.value })}
                  placeholder="Author Name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* 主题 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <BookOpen size={16} />
                  Subject
                </label>
                <input
                  type="text"
                  value={metadata.subject || ''}
                  onChange={(e) => setMetadata({ ...metadata, subject: e.target.value })}
                  placeholder="Document Subject"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* 关键词 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <Tag size={16} />
                  Keywords
                </label>
                <input
                  type="text"
                  value={metadata.keywords || ''}
                  onChange={(e) => setMetadata({ ...metadata, keywords: e.target.value })}
                  placeholder="Keywords (comma-separated)"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-xs text-gray-500 mt-1">Separate multiple keywords with commas, e.g., PDF, Tools, Documents</p>
              </div>

              {/* 创建者 */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                  <User size={16} />
                  Creator
                </label>
                <input
                  type="text"
                  value={metadata.creator || ''}
                  onChange={(e) => setMetadata({ ...metadata, creator: e.target.value })}
                  placeholder="Creator tool or application name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>

              {/* 只读信息 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                    <Calendar size={16} />
                    Creation Date
                  </label>
                  <div className="text-sm text-gray-600 px-4 py-2 bg-gray-50 rounded-lg">
                    {formatDate(originalMetadata.creationDate)}
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-2">
                    <Calendar size={16} />
                    Modification Date
                  </label>
                  <div className="text-sm text-gray-600 px-4 py-2 bg-gray-50 rounded-lg">
                    {formatDate(originalMetadata.modificationDate)}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>Metadata Updated!</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>{t('ui.common.fileSize')}: {formatFileSize(result.fileSize)}</li>
                <li>Output File: {result.fileName}</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.downloadUpdatedPdf')}
              </button>
            </div>
          )}

          <button
            onClick={handleApply}
            disabled={progress.status === 'processing' || result !== null}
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
                {t('ui.common.applyChangesAndDownload')}
              </>
            )}
          </button>
        </>
      )}

      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Edit PDF document metadata: title, author, subject, etc.</li>
            <li>• Add keywords to improve document search visibility</li>
            <li>• Standardize document information for easy management and archiving</li>
            <li>• Suitable for corporate documents, academic papers, e-books, etc.</li>
            <li>• {t('ui.common.allProcessingDoneLocally')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}


