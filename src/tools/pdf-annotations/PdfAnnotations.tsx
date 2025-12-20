import { useState, useRef, useCallback } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Type,
  Square,
  Circle,
  ArrowRight,
  Highlighter,
  StickyNote,
  Palette
} from 'lucide-react'
import { PDFDocument, rgb } from 'pdf-lib'
import type { Annotation, AnnotationType, ProcessProgress, ProcessResult } from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function PdfAnnotations() {
  const [file, setFile] = useState<File | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [selectedTool, setSelectedTool] = useState<AnnotationType>('text')
  const [color, setColor] = useState('#FF0000')
  const [totalPages, setTotalPages] = useState(0)
  const [progress, setProgress] = useState<ProcessProgress>({
    status: 'idle',
    message: ''
  })
  const [result, setResult] = useState<ProcessResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()

  const generateId = () => `annotation_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError(t('ui.common.fileTypeError'), 'Only PDF files are allowed')
      return
    }

    setFile(selectedFile)
    setProgress({ status: 'loading', message: t('ui.common.loading') })

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      setTotalPages(pdfDoc.getPageCount())
      setProgress({ status: 'idle', message: '' })
      success('PDF loaded successfully', [{ label: t('ui.common.totalPages'), value: pdfDoc.getPageCount() }])
    } catch (err) {
      showError('Load failed', (err as Error).message)
      setFile(null)
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [showError, success])

  const addAnnotation = (pageNumber: number) => {
    const annotation: Annotation = {
      id: generateId(),
      type: selectedTool,
      pageNumber,
      x: 100,
      y: 100,
      width: 200,
      height: 100,
      text: 'Annotation Text',
      color,
      opacity: 0.5,
      fontSize: 12
    }
    setAnnotations([...annotations, annotation])
  }

  const handleApply = async () => {
    if (!file || annotations.length === 0) return

    setProgress({ status: 'processing', message: t('ui.common.processing') })

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)

      annotations.forEach(annotation => {
        const page = pdfDoc.getPages()[annotation.pageNumber - 1]
        const hexColor = annotation.color.slice(1)
        const r = parseInt(hexColor.slice(0, 2), 16) / 255
        const g = parseInt(hexColor.slice(2, 4), 16) / 255
        const b = parseInt(hexColor.slice(4, 6), 16) / 255

        switch (annotation.type) {
          case 'text':
            page.drawText(annotation.text || '', {
              x: annotation.x,
              y: annotation.y,
              size: annotation.fontSize,
              color: rgb(r, g, b)
            })
            break
          case 'rectangle':
            page.drawRectangle({
              x: annotation.x,
              y: annotation.y,
              width: annotation.width || 100,
              height: annotation.height || 100,
              borderColor: rgb(r, g, b),
              borderWidth: 2,
              opacity: annotation.opacity
            })
            break
          case 'circle':
            page.drawCircle({
              x: annotation.x + (annotation.width || 50) / 2,
              y: annotation.y + (annotation.height || 50) / 2,
              size: Math.min(annotation.width || 50, annotation.height || 50) / 2,
              borderColor: rgb(r, g, b),
              borderWidth: 2,
              opacity: annotation.opacity
            })
            break
        }
      })

      const pdfBytes = await pdfDoc.save()
      const fileName = file.name.replace(/\.pdf$/i, '_annotated.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      setResult({
        blobUrl: url,
        fileName,
        annotationCount: annotations.length,
        fileSize: blob.size
      })

      setProgress({ status: 'completed', message: t('ui.common.processingComplete') })
      success('Annotations added', [
        { label: 'Annotation Count', value: annotations.length },
        { label: 'File Name', value: fileName }
      ])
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

  const tools: { type: AnnotationType; icon: React.ElementType; label: string }[] = [
    { type: 'text', icon: Type, label: t('ui.common.text') },
    { type: 'rectangle', icon: Square, label: 'Rectangle' },
    { type: 'circle', icon: Circle, label: 'Circle' },
    { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
    { type: 'highlight', icon: Highlighter, label: 'Highlight' },
    { type: 'note', icon: StickyNote, label: 'Note' }
  ]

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

      {file && (
        <>
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.totalPages')}: {totalPages} · {annotations.length} annotations</p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setAnnotations([])
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                {t('ui.common.reset')}
              </button>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-medium">{t('ui.common.annotationTools')}</h3>
              <div className="flex items-center gap-2">
                <Palette size={16} />
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-10 h-8 border-none cursor-pointer"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-4">
              {tools.map(tool => {
                const Icon = tool.icon
                return (
                  <button
                    key={tool.type}
                    onClick={() => setSelectedTool(tool.type)}
                    className={`
                      flex flex-col items-center gap-1 p-3 border rounded-lg transition-all
                      ${selectedTool === tool.type
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 hover:border-gray-300'
                      }
                    `}
                  >
                    <Icon size={20} />
                    <span className="text-xs">{tool.label}</span>
                  </button>
                )
              })}
            </div>

            <button
              onClick={() => addAnnotation(1)}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {t('ui.common.addAnnotationToPage').replace('{page}', '1')}
            </button>
          </div>

          {annotations.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="font-medium mb-3">Added Annotations ({annotations.length})</h3>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {annotations.map((ann, index) => (
                  <div key={ann.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <div className="flex items-center gap-2">
                      <div className="w-4 h-4 rounded" style={{ backgroundColor: ann.color }} />
                      <span className="text-sm">{ann.type} - {t('ui.common.page')} {ann.pageNumber}</span>
                    </div>
                    <button
                      onClick={() => setAnnotations(annotations.filter((_, i) => i !== index))}
                      className="text-red-600 hover:text-red-700 text-sm"
                    >
                      {t('ui.common.delete')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>{t('ui.common.success')}!</span>
              </div>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                {t('ui.common.downloadPdfWithAnnotations')}
              </button>
            </div>
          )}

          <button
            onClick={handleApply}
            disabled={annotations.length === 0 || progress.status === 'processing' || result !== null}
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
                {t('ui.common.applyAnnotationsAndDownload')}
              </>
            )}
          </button>
        </>
      )}

      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• Add text, shapes, highlights and other annotations to PDF</li>
            <li>• Support custom colors and positions</li>
            <li>• Suitable for document review, annotation, and marking</li>
            <li>• {t('ui.common.allProcessingDoneLocallyBrowser')}</li>
          </ul>
        </div>
      )}
    </div>
  )
}


