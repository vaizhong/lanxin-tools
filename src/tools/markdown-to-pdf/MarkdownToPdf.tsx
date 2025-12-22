/**
 * Markdown转PDF工具
 * 功能：Markdown文档转换为PDF或HTML
 */

import { useState, useCallback, useRef, useEffect } from 'react'
import { FileText, Download, Code, Eye } from 'lucide-react'
import { marked } from 'marked'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { useNotification } from '../../components/common/Notification'
import type {
  MarkdownToPdfSettings,
  MarkdownToPdfResult,
  ConversionProgress,
  OutputFormat,
} from './types'
import type { PageSize } from '../html-to-pdf/types'
import { PAGE_SIZES } from '../html-to-pdf/types'
import { useTranslation } from '../../i18n'

export default function MarkdownToPdf() {
  const { success, error: showError } = useNotification()
  const { t } = useTranslation()
  const previewRef = useRef<HTMLDivElement>(null)

  // 状态管理
  const [settings, setSettings] = useState<MarkdownToPdfSettings>({
    markdown: `# Markdown to PDF Example

This is a **Markdown** document example.

## Features

- Support standard Markdown syntax
- Code highlighting
- Table support
- Math formulas (LaTeX)

## Code Example

\`\`\`javascript
function hello() {
  console.log('Hello, World!');
}
\`\`\`

## Table Example

| Column 1 | Column 2 | Column 3 |
|----------|----------|----------|
| Data 1 | Data 2 | Data 3 |
| Data 4 | Data 5 | Data 6 |

## Quote

> This is a quote text

## List

1. First item
2. Second item
3. Third item
`,
    outputFormat: 'pdf',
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
    theme: 'default',
    customCSS: '',
    codeHighlight: true,
    toc: false,
    tocDepth: 3,
  })
  const [result, setResult] = useState<MarkdownToPdfResult | null>(null)
  const [progress, setProgress] = useState<ConversionProgress | null>(null)
  const [processing, setProcessing] = useState(false)
  const [htmlContent, setHtmlContent] = useState<string>('')
  const [previewMode, setPreviewMode] = useState<'markdown' | 'html'>('markdown')

  // 清除结果
  const clearResult = useCallback(() => {
    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }
  }, [result])

  // 更新设置时清除结果
  const updateSettings = useCallback(
    (newSettings: Partial<MarkdownToPdfSettings>) => {
      setSettings((prev) => ({ ...prev, ...newSettings }))
      clearResult()
    },
    [clearResult]
  )

  // 配置marked
  useEffect(() => {
    marked.setOptions({
      breaks: true,
      gfm: true,
    })
  }, [])

  // 渲染Markdown为HTML
  const renderMarkdown = useCallback(async () => {
    if (!settings.markdown.trim()) {
      setHtmlContent('')
      return
    }

    try {
      const html = await marked.parse(settings.markdown)
      setHtmlContent(html)
    } catch (err) {
      showError(`Markdown解析失败: ${err instanceof Error ? err.message : String(err)}`)
    }
  }, [settings.markdown, showError])

  // 当Markdown或设置变化时重新渲染
  useEffect(() => {
    renderMarkdown()
  }, [renderMarkdown])

  // 获取主题CSS
  const getThemeCSS = useCallback(() => {
    const baseCSS = `
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      body {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
        line-height: 1.6;
        color: #333;
        padding: 20px;
        max-width: 800px;
        margin: 0 auto;
      }
      h1, h2, h3, h4, h5, h6 {
        margin-top: 1.5em;
        margin-bottom: 0.5em;
        font-weight: 600;
      }
      h1 { font-size: 2em; border-bottom: 2px solid #eaecef; padding-bottom: 0.3em; }
      h2 { font-size: 1.5em; border-bottom: 1px solid #eaecef; padding-bottom: 0.3em; }
      h3 { font-size: 1.25em; }
      p { margin-bottom: 1em; }
      ul, ol { margin-left: 2em; margin-bottom: 1em; }
      li { margin-bottom: 0.5em; }
      blockquote {
        border-left: 4px solid #dfe2e5;
        padding-left: 1em;
        color: #6a737d;
        margin: 1em 0;
      }
      code {
        background-color: #f6f8fa;
        padding: 0.2em 0.4em;
        border-radius: 3px;
        font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
        font-size: 0.9em;
      }
      pre {
        background-color: #f6f8fa;
        border-radius: 6px;
        padding: 1em;
        overflow-x: auto;
        margin: 1em 0;
      }
      pre code {
        background-color: transparent;
        padding: 0;
      }
      table {
        border-collapse: collapse;
        width: 100%;
        margin: 1em 0;
      }
      th, td {
        border: 1px solid #dfe2e5;
        padding: 0.6em 1em;
        text-align: left;
      }
      th {
        background-color: #f6f8fa;
        font-weight: 600;
      }
      img {
        max-width: 100%;
        height: auto;
        margin: 1em 0;
      }
      a {
        color: #0366d6;
        text-decoration: none;
      }
      a:hover {
        text-decoration: underline;
      }
      hr {
        border: none;
        border-top: 1px solid #eaecef;
        margin: 2em 0;
      }
    `

    switch (settings.theme) {
      case 'github':
        return baseCSS + `
          body { background-color: #ffffff; }
        `
      case 'dark':
        return baseCSS + `
          body { background-color: #1e1e1e; color: #d4d4d4; }
          h1, h2 { border-color: #3e3e3e; }
          code { background-color: #2d2d2d; }
          pre { background-color: #2d2d2d; }
          blockquote { border-color: #3e3e3e; color: #858585; }
          th { background-color: #2d2d2d; }
          th, td { border-color: #3e3e3e; }
          hr { border-color: #3e3e3e; }
        `
      default:
        return baseCSS
    }
  }, [settings.theme])

  // 生成目录
  const generateTOC = useCallback((html: string): string => {
    if (!settings.toc) return html

    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    const headings = doc.querySelectorAll(`h1, h2, h3, h4, h5, h6`)

    if (headings.length === 0) return html

    let tocHTML = '<div class="toc"><h2>Table of Contents</h2><ul>'
    let currentLevel = 0

    headings.forEach((heading, index) => {
      const level = parseInt(heading.tagName.charAt(1))
      if (level > settings.tocDepth) return

      const id = `heading-${index}`
      heading.id = id

      if (level > currentLevel) {
        tocHTML += '<ul>'.repeat(level - currentLevel)
      } else if (level < currentLevel) {
        tocHTML += '</ul>'.repeat(currentLevel - level)
      }

      tocHTML += `<li><a href="#${id}">${heading.textContent}</a></li>`
      currentLevel = level
    })

    tocHTML += '</ul>'.repeat(currentLevel) + '</ul></div>'

    return tocHTML + html
  }, [settings.toc, settings.tocDepth])

  // 转换PDF
  const handleConvert = useCallback(async () => {
    if (!settings.markdown.trim()) {
      showError(t('ui.common.pleaseEnterMarkdownContent'))
      return
    }

    setProcessing(true)
    setProgress({ stage: 'parsing', percent: 10, message: '解析Markdown...' })

    try {
      // 解析Markdown
      const parsedHTML = await marked.parse(settings.markdown)
      const htmlWithTOC = generateTOC(parsedHTML)
      const themeCSS = getThemeCSS()
      const customCSS = settings.customCSS || ''

      // 创建完整HTML文档
      const fullHTML = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>${themeCSS}${customCSS}</style>
        </head>
        <body>${htmlWithTOC}</body>
        </html>
      `

      if (settings.outputFormat === 'html') {
        // 直接生成HTML文件
        setProgress({ stage: 'complete', percent: 100, message: '生成HTML...' })

        const htmlBlob = new Blob([fullHTML], { type: 'text/html;charset=utf-8' })
        const result: MarkdownToPdfResult = {
          blob: htmlBlob,
          blobUrl: URL.createObjectURL(htmlBlob),
          fileSize: htmlBlob.size,
        }

        setResult(result)
        success('HTML生成成功', [
          { label: '大小', value: formatFileSize(result.fileSize) },
        ])
      } else {
        // 转换为PDF
        setProgress({ stage: 'rendering', percent: 30, message: '渲染HTML...' })

        // 创建临时容器
        const tempDiv = document.createElement('div')
        tempDiv.innerHTML = parsedHTML
        tempDiv.style.position = 'absolute'
        tempDiv.style.left = '-9999px'
        tempDiv.style.width = '800px'
        tempDiv.style.padding = '20px'
        tempDiv.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
        tempDiv.style.lineHeight = '1.6'
        tempDiv.style.color = '#333'
        tempDiv.style.backgroundColor = '#ffffff'

        // 应用CSS
        const style = document.createElement('style')
        style.textContent = themeCSS + customCSS
        document.head.appendChild(style)
        document.body.appendChild(tempDiv)

        // 等待图片加载
        const images = tempDiv.querySelectorAll('img')
        await Promise.all(
          Array.from(images).map(
            (img) =>
              new Promise<void>((resolve) => {
                if (img.complete) {
                  resolve()
                } else {
                  img.onload = () => resolve()
                  img.onerror = () => resolve()
                  setTimeout(() => resolve(), 5000)
                }
              })
          )
        )

        setProgress({ stage: 'converting', percent: 60, message: '生成PDF...' })

        // 使用html2canvas转换为Canvas
        const canvas = await html2canvas(tempDiv, {
          scale: settings.scale,
          useCORS: true,
          logging: false,
          backgroundColor: '#ffffff',
          width: tempDiv.scrollWidth,
          height: tempDiv.scrollHeight,
        })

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

        setProgress({ stage: 'complete', percent: 100, message: '转换完成' })

        // 生成Blob
        const pdfBlob = pdf.output('blob')
        const result: MarkdownToPdfResult = {
          blob: pdfBlob,
          blobUrl: URL.createObjectURL(pdfBlob),
          fileSize: pdfBlob.size,
          pageCount: pageCount - 1,
        }

        setResult(result)

        // 清理
        document.body.removeChild(tempDiv)
        document.head.removeChild(style)

        success('PDF生成成功', [
          { label: '页数', value: `${result.pageCount} 页` },
          { label: '大小', value: formatFileSize(result.fileSize) },
        ])
      }
    } catch (err) {
      showError(`转换失败: ${err instanceof Error ? err.message : String(err)}`)
    } finally {
      setProcessing(false)
      setProgress(null)
    }
  }, [settings, success, showError, generateTOC, getThemeCSS])

  // 下载文件
  const handleDownload = () => {
    if (!result) return

    const extension = settings.outputFormat === 'pdf' ? 'pdf' : 'html'
    const link = document.createElement('a')
    link.href = result.blobUrl
    link.download = `document_${Date.now()}.${extension}`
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
      {/* Markdown输入 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-medium">Markdown Content</h3>
          <div className="flex gap-2">
            <button
              onClick={() => setPreviewMode('markdown')}
              className={`px-3 py-1 text-sm rounded border transition-colors ${
                previewMode === 'markdown'
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <Code className="w-4 h-4 inline mr-1" />
              Edit
            </button>
            <button
              onClick={() => setPreviewMode('html')}
              className={`px-3 py-1 text-sm rounded border transition-colors ${
                previewMode === 'html'
                  ? 'bg-blue-500 text-white border-blue-500'
                  : 'bg-white border-gray-300 hover:border-blue-500'
              }`}
            >
              <Eye className="w-4 h-4 inline mr-1" />
              预览
            </button>
          </div>
        </div>

        {previewMode === 'markdown' ? (
          <textarea
            value={settings.markdown}
            onChange={(e) => updateSettings({ markdown: e.target.value })}
            className="w-full h-96 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
            placeholder="Enter Markdown content..."
          />
        ) : (
          <div
            ref={previewRef}
            className="w-full h-96 px-4 py-3 border border-gray-300 rounded overflow-auto prose max-w-none"
            dangerouslySetInnerHTML={{ __html: htmlContent }}
            style={{
              fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
              lineHeight: '1.6',
            }}
          />
        )}
      </div>

      {/* 输出格式和设置 */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-medium mb-4">Output Settings</h3>

        <div className="space-y-6">
          {/* 输出格式 */}
          <div>
            <label className="block text-sm font-medium mb-2">Output Format</label>
            <div className="grid grid-cols-2 gap-2">
              {(['pdf', 'html'] as OutputFormat[]).map((format) => (
                <button
                  key={format}
                  onClick={() => updateSettings({ outputFormat: format })}
                  className={`px-4 py-2 rounded border transition-colors ${
                    settings.outputFormat === format
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white border-gray-300 hover:border-blue-500'
                  }`}
                >
                  {format.toUpperCase()}
                </button>
              ))}
            </div>
          </div>

          {/* PDF设置（仅PDF格式显示） */}
          {settings.outputFormat === 'pdf' && (
            <>
              {/* 页面尺寸 */}
              <div>
                <label className="block text-sm font-medium mb-2">页面尺寸</label>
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

              {/* 页面方向 */}
              <div>
                <label className="block text-sm font-medium mb-2">页面方向</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'portrait' as const, label: '纵向' },
                    { value: 'landscape' as const, label: '横向' },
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
            </>
          )}

          {/* 主题 */}
          <div>
            <label className="block text-sm font-medium mb-2">主题</label>
            <div className="grid grid-cols-4 gap-2">
              {(['default', 'github', 'dark', 'custom'] as const).map((theme) => (
                <button
                  key={theme}
                  onClick={() => updateSettings({ theme })}
                  className={`px-4 py-2 rounded border transition-colors ${
                    settings.theme === theme
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-white border-gray-300 hover:border-blue-500'
                  }`}
                >
                  {theme === 'default' ? 'Default' : theme === 'github' ? 'GitHub' : theme === 'dark' ? 'Dark' : 'Custom'}
                </button>
              ))}
            </div>
          </div>

          {/* 自定义CSS */}
          {settings.theme === 'custom' && (
            <div>
              <label className="block text-sm font-medium mb-2">Custom CSS</label>
              <textarea
                value={settings.customCSS}
                onChange={(e) => updateSettings({ customCSS: e.target.value })}
                className="w-full h-32 px-3 py-2 border border-gray-300 rounded font-mono text-sm"
                placeholder="Enter custom CSS styles..."
              />
            </div>
          )}

          {/* 其他选项 */}
          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.toc}
                onChange={(e) => updateSettings({ toc: e.target.checked })}
                className="rounded"
              />
              <span className="text-sm">生成目录</span>
            </label>
            {settings.toc && (
              <div className="ml-6">
                <label className="block text-xs mb-1">目录深度</label>
                <input
                  type="number"
                  min="1"
                  max="6"
                  value={settings.tocDepth}
                  onChange={(e) => updateSettings({ tocDepth: Number(e.target.value) })}
                  className="w-24 px-2 py-1 border border-gray-300 rounded"
                />
              </div>
            )}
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
              转换为{settings.outputFormat.toUpperCase()}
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
              下载{settings.outputFormat.toUpperCase()}
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded p-4 space-y-2 text-sm">
            {result.pageCount && (
              <div className="flex justify-between">
                <span className="text-gray-600">页数：</span>
                <span className="font-medium">{result.pageCount} 页</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-600">文件大小：</span>
              <span className="font-medium">{formatFileSize(result.fileSize)}</span>
            </div>
          </div>

          {/* 预览 */}
          {settings.outputFormat === 'pdf' && (
            <div className="mt-4">
              <iframe
                src={result.blobUrl}
                className="w-full h-96 border border-gray-200 rounded"
                title={t('ui.common.pdfPreview')}
              />
            </div>
          )}
          {settings.outputFormat === 'html' && (
            <div className="mt-4">
              <iframe
                src={result.blobUrl}
                className="w-full h-96 border border-gray-200 rounded"
                title={t('ui.common.htmlPreview')}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}


