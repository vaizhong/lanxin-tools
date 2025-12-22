/**
 * HTML转PDF工具
 * 功能：URL/HTML代码/页面元素转换为PDF
 */

import { useState, useCallback, useRef } from 'react'
import { FileText, Download, Globe, Code, Monitor } from 'lucide-react'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { useNotification } from '../../components/common/Notification'
import type {
  HtmlToPdfSettings,
  HtmlToPdfResult,
  ConversionProgress,
  InputMode,
  PageSize,
} from './types'
import { PAGE_SIZES } from './types'
import { useTranslation } from '../../i18n'

export default function HtmlToPdf() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const htmlPreviewRef = useRef<HTMLDivElement>(null)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  // 状态管理
  const [settings, setSettings] = useState<HtmlToPdfSettings>({
    inputMode: 'html',
    url: '',
    html: '<!DOCTYPE html>\n<html>\n<head>\n  <title>Sample Document</title>\n</head>\n<body>\n  <h1>Hello World</h1>\n  <p>This is a sample HTML document</p>\n</body>\n</html>',
    pageSize: 'a4',
    customWidth: 210,
    customHeight: 297,
    orientation: 'portrait',
    margin: {
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    },
    scale: 2,
    quality: 0.95,
    waitForImages: true,
    waitForFonts: true,
    useCORS: true,
  })
  const [result, setResult] = useState<HtmlToPdfResult | null>(null)
  const [progress, setProgress] = useState<ConversionProgress | null>(null)
  const [processing, setProcessing] = useState(false)
  const [htmlPreview, setHtmlPreview] = useState<string>('')

  // 清除结果
  const clearResult = useCallback(() => {
    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }
  }, [result])

  // 更新设置时清除结果
  const updateSettings = useCallback(
    (newSettings: Partial<HtmlToPdfSettings>) => {
      setSettings((prev) => ({ ...prev, ...newSettings }))
      clearResult()
    },
    [clearResult]
  )

  // 预览HTML
  const handlePreview = useCallback(() => {
    if (settings.inputMode === 'html' && settings.html) {
      setHtmlPreview(settings.html)
    } else if (settings.inputMode === 'url' && settings.url) {
      if (iframeRef.current) {
        iframeRef.current.src = settings.url
      }
    }
  }, [settings])

  // 转换PDF
  const handleConvert = useCallback(async () => {
    setProcessing(true)
    setProgress({ stage: 'loading', percent: 0, message: 'Preparing conversion...' })

    try {
      let element: HTMLElement | null = null

      // 根据输入模式获取元素
      if (settings.inputMode === 'html') {
        if (!settings.html.trim()) {
          showError('Please enter HTML code')
          return
        }

        setProgress({ stage: 'rendering', percent: 20, message: 'Rendering HTML...' })

        // 创建临时容器
        const tempDiv = document.createElement('div')
        tempDiv.innerHTML = settings.html
        tempDiv.style.position = 'absolute'
        tempDiv.style.left = '-9999px'
        tempDiv.style.width = '800px'
        document.body.appendChild(tempDiv)
        element = tempDiv

        // 等待图片加载
        if (settings.waitForImages) {
          const images = tempDiv.querySelectorAll('img')
          await Promise.all(
            Array.from(images).map(
              (img) =>
                new Promise<void>((resolve) => {
                  if (img.complete) {
                    resolve()
                  } else {
                    img.onload = () => resolve()
                    img.onerror = () => resolve() // 即使失败也继续
                    setTimeout(() => resolve(), 5000) // 5秒超时
                  }
                })
            )
          )
        }
      } else if (settings.inputMode === 'url') {
        if (!settings.url.trim()) {
          showError('Please enter URL')
          return
        }

        setProgress({ stage: 'loading', percent: 10, message: 'Loading webpage...' })

        // 使用iframe加载URL
        if (!iframeRef.current) {
          showError('Unable to load URL, please use HTML code mode')
          return
        }

        await new Promise<void>((resolve, reject) => {
          const iframe = iframeRef.current!
          iframe.onload = () => {
            try {
              const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document
              if (iframeDoc) {
                element = iframeDoc.body
                resolve()
              } else {
                reject(new Error('Cannot access iframe content (CORS restriction)'))
              }
            } catch (e) {
              reject(new Error('无法访问iframe内容（跨域限制）'))
            }
          }
          iframe.onerror = () => reject(new Error('URL loading failed'))
          iframe.src = settings.url
          setTimeout(() => reject(new Error('Loading timeout')), 30000)
        })
      } else if (settings.inputMode === 'element') {
        if (!htmlPreview) {
          showError('Please preview HTML first')
          return
        }
        element = htmlPreviewRef.current
        if (!element) {
          showError('Unable to get preview element')
          return
        }
      }

      if (!element) {
        showError('Unable to get content to convert')
        return
      }

      setProgress({ stage: 'rendering', percent: 40, message: 'Rendering Canvas...' })

      // 使用html2canvas转换为Canvas
      const canvas = await html2canvas(element, {
        scale: settings.scale,
        useCORS: settings.useCORS,
        logging: false,
        backgroundColor: '#ffffff',
        width: element.scrollWidth,
        height: element.scrollHeight,
      })

      setProgress({ stage: 'converting', percent: 70, message: 'Generating PDF...' })

      // 计算PDF尺寸
      const pageSize = settings.pageSize === 'custom'
        ? { width: settings.customWidth, height: settings.customHeight }
        : PAGE_SIZES[settings.pageSize]

      const pdfWidth = settings.orientation === 'landscape' ? pageSize.height : pageSize.width
      const pdfHeight = settings.orientation === 'landscape' ? pageSize.width : pageSize.height

      const pdf = new jsPDF({
        orientation: settings.orientation,
        unit: 'mm',
        format: settings.pageSize === 'custom' ? [pdfWidth, pdfHeight] : settings.pageSize,
      })

      // 计算图片尺寸
      const imgWidth = pdfWidth - settings.margin.left - settings.margin.right
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      // 分页处理
      const pageHeight = pdfHeight - settings.margin.top - settings.margin.bottom
      let position = 0
      let pageCount = 1

      while (position < imgHeight) {
        if (pageCount > 1) {
          pdf.addPage()
        }

        const sourceY = (position / imgHeight) * canvas.height
        const sourceHeight = Math.min(
          (pageHeight / imgHeight) * canvas.height,
          canvas.height - sourceY
        )

        // 创建临时canvas用于当前页
        const pageCanvas = document.createElement('canvas')
        pageCanvas.width = canvas.width
        pageCanvas.height = sourceHeight
        const pageCtx = pageCanvas.getContext('2d')!
        pageCtx.drawImage(
          canvas,
          0,
          sourceY,
          canvas.width,
          sourceHeight,
          0,
          0,
          canvas.width,
          sourceHeight
        )

        const imgData = pageCanvas.toDataURL('image/png', settings.quality)
        pdf.addImage(
          imgData,
          'PNG',
          settings.margin.left,
          settings.margin.top,
          imgWidth,
          Math.min(pageHeight, imgHeight - position)
        )

        position += pageHeight
        pageCount++
      }

      setProgress({ stage: 'complete', percent: 100, message: t('ui.common.processingComplete') })

      // 生成Blob
      const pdfBlob = pdf.output('blob')
      const result: HtmlToPdfResult = {
        blob: pdfBlob,
        blobUrl: URL.createObjectURL(pdfBlob),
        fileSize: pdfBlob.size,
        pageCount: pageCount - 1,
      }

      setResult(result)

      // 清理临时元素
      if (settings.inputMode === 'html' && element.parentNode) {
        document.body.removeChild(element)
      }

      success(t('ui.common.pdfGeneratedSuccess'), [
        { label: t('ui.common.pageCount'), value: `${result.pageCount} ${t('ui.common.page')}` },
        { label: t('ui.common.size'), value: formatFileSize(result.fileSize) },
      ])
    } catch (err) {
      showError(`转换失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
      setProgress(null)
    }
  }, [settings, success, showError])

  // 下载PDF
  const handleDownload = () => {
    if (!result) return

    const link = document.createElement('a')
    link.href = result.blobUrl
    link.download = `document_${Date.now()}.pdf`
    link.click()

    success(t('ui.common.downloadSuccess'))
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
  }

  return (
    <div className="space-y-6">
      {/* 输入模式选择 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">Input Mode</h3>
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: 'html' as InputMode, label: 'HTML Code', icon: Code },
            { value: 'url' as InputMode, label: 'Web URL', icon: Globe },
            { value: 'element' as InputMode, label: 'Page Element', icon: Monitor },
          ].map((mode) => (
            <button
              key={mode.value}
              onClick={() => updateSettings({ inputMode: mode.value })}
              className={`px-4 py-3 rounded border transition-colors flex items-center justify-center gap-2 ${
                settings.inputMode === mode.value
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <mode.icon className="w-5 h-5" />
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* HTML代码输入 */}
      {settings.inputMode === 'html' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium">HTML代码</h3>
            <button
              onClick={handlePreview}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              Preview
            </button>
          </div>
          <textarea
            value={settings.html}
            onChange={(e) => updateSettings({ html: e.target.value })}
            className="w-full h-64 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
            placeholder="Enter HTML code..."
          />
        </div>
      )}

      {/* URL输入 */}
      {settings.inputMode === 'url' && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">网页URL</h3>
          <input
            type="url"
            value={settings.url}
            onChange={(e) => updateSettings({ url: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded"
            placeholder="https://example.com"
          />
          <p className="text-xs text-gray-500 mt-2">
            ⚠️ Note: Due to CORS restrictions, some websites may not load
          </p>
          <iframe
            ref={iframeRef}
            className="w-full h-96 border border-gray-300 rounded mt-4"
            title={t('ui.common.urlPreview')}
          />
        </div>
      )}

      {/* HTML预览 */}
      {(settings.inputMode === 'html' || settings.inputMode === 'element') && htmlPreview && (
        <div className="bg-white border border-gray-200 rounded-lg p-6">
          <h3 className="font-medium mb-4">HTML Preview</h3>
          <div
            ref={htmlPreviewRef}
            className="border border-gray-300 rounded p-4 bg-white"
            dangerouslySetInnerHTML={{ __html: htmlPreview }}
          />
        </div>
      )}

      {/* PDF设置 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">PDF Settings</h3>

        <div className="space-y-6">
          {/* 页面尺寸 */}
          <div>
            <label className="block text-sm font-medium mb-2">Page Size</label>
            <div className="grid grid-cols-5 gap-2">
              {(['a4', 'a3', 'letter', 'legal', 'custom'] as PageSize[]).map((size) => (
                <button
                  key={size}
                  onClick={() => updateSettings({ pageSize: size })}
                  className={`px-4 py-2 rounded border transition-colors ${
                    settings.pageSize === size
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white border-gray-300 hover:border-blue-500'
                  }`}
                >
                  {size.toUpperCase()}
                </button>
              ))}
            </div>
            {settings.pageSize === 'custom' && (
              <div className="grid grid-cols-2 gap-3 mt-3">
                <div>
                  <label className="block text-xs mb-1">宽度 (mm)</label>
                  <input
                    type="number"
                    min="50"
                    max="500"
                    value={settings.customWidth}
                    onChange={(e) =>
                      updateSettings({ customWidth: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-xs mb-1">高度 (mm)</label>
                  <input
                    type="number"
                    min="50"
                    max="500"
                    value={settings.customHeight}
                    onChange={(e) =>
                      updateSettings({ customHeight: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Page Orientation */}
          <div>
            <label className="block text-sm font-medium mb-2">{t('ui.common.pageOrientation')}</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'portrait' as const, label: t('ui.common.portrait') },
                { value: 'landscape' as const, label: t('ui.common.landscape') },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => updateSettings({ orientation: option.value })}
                  className={`px-4 py-2 rounded border transition-colors ${
                    settings.orientation === option.value
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white border-gray-300 hover:border-blue-500'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* 边距 */}
          <div>
            <label className="block text-sm font-medium mb-2">边距 (mm)</label>
            <div className="grid grid-cols-4 gap-3">
              {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
                <div key={side}>
                  <label className="block text-xs mb-1 capitalize">{side}</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={settings.margin[side]}
                    onChange={(e) =>
                      updateSettings({
                        margin: { ...settings.margin, [side]: Number(e.target.value) },
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* 缩放和质量 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                缩放: {settings.scale}x
              </label>
              <input
                type="range"
                min="1"
                max="4"
                step="0.5"
                value={settings.scale}
                onChange={(e) => updateSettings({ scale: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">
                质量: {Math.round(settings.quality * 100)}%
              </label>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={settings.quality}
                onChange={(e) => updateSettings({ quality: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>

          {/* 高级选项 */}
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.waitForImages}
                onChange={(e) => updateSettings({ waitForImages: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm">等待图片加载完成</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.useCORS}
                onChange={(e) => updateSettings({ useCORS: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm">启用CORS（跨域图片）</span>
            </label>
          </div>
        </div>

        {/* 转换按钮 */}
        <button
          onClick={handleConvert}
          disabled={processing}
          className="mt-6 w-full bg-blue-500 text-white px-6 py-3 rounded hover:bg-blue-600 disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2 font-medium"
        >
          {processing ? (
            <>转换中...</>
          ) : (
            <>
              <FileText className="w-5 h-5" />
              转换为PDF
            </>
          )}
        </button>
      </div>

      {/* 进度显示 */}
      {progress && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex justify-between items-center mb-2">
            <span className="text-sm font-medium">{progress.message}</span>
            <span className="text-sm text-gray-600">{progress.percent}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="bg-blue-500 h-2 rounded-full transition-all"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      )}

      {/* 转换结果 */}
      {result && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-medium text-green-900">转换完成</h3>
            <button
              onClick={handleDownload}
              className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              下载PDF
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-600">页数：</span>
              <span className="font-medium">{result.pageCount} 页</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">文件大小：</span>
              <span className="font-medium">{formatFileSize(result.fileSize)}</span>
            </div>
          </div>

          {/* PDF预览 */}
          <div className="mt-4">
            <iframe
              src={result.blobUrl}
              className="w-full h-96 border border-gray-200 rounded"
              title={t('ui.common.pdfPreview')}
            />
          </div>
        </div>
      )}
    </div>
  )
}

