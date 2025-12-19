import { useState, useRef, useCallback } from 'react'
import { Upload, Download, Loader2, Scissors, Grid3x3, List, CheckSquare } from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import * as pdfjsLib from 'pdfjs-dist'
import JSZip from 'jszip'
import type { SplitMode, PdfPage, PageRange, SplitProgress, SplitResultData } from './types'
import { useNotification } from '../../components/common/Notification'

// 配置 PDF.js worker - 使用本地文件
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs'

export default function PdfSplitter() {
  const [file, setFile] = useState<File | null>(null)
  const [pages, setPages] = useState<PdfPage[]>([])
  const [loading, setLoading] = useState(false)
  const [splitMode, setSplitMode] = useState<SplitMode>('by-pages')
  const [pagesPerFile, setPagesPerFile] = useState(10)
  const [ranges, setRanges] = useState<PageRange[]>([])
  const [outputPattern, setOutputPattern] = useState('page_{start}-{end}')
  const [progress, setProgress] = useState<SplitProgress>({
    current: 0,
    total: 0,
    currentFileName: '',
    status: 'idle'
  })
  const [splitResult, setSplitResult] = useState<SplitResultData | null>(null)
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()

  // 生成唯一ID
  const generateId = () => `range_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

  // 生成页面缩略图
  const generateThumbnail = async (pdfDoc: any, pageNum: number): Promise<string> => {
    try {
      const page = await pdfDoc.getPage(pageNum)
      const viewport = page.getViewport({ scale: 0.2 })
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d')
      
      if (!context) throw new Error('无法创建Canvas上下文')
      
      canvas.height = viewport.height
      canvas.width = viewport.width
      
      await page.render({
        canvasContext: context,
        viewport: viewport,
        canvas: canvas
      }).promise
      
      return canvas.toDataURL('image/png')
    } catch (err) {
      console.error('生成缩略图失败:', err)
      return ''
    }
  }

  // 处理文件上传
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    
    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError('文件类型错误', '只能上传PDF文件')
      return
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      showError('文件过大', '文件大小不能超过100MB')
      return
    }

    setFile(selectedFile)
    setLoading(true)
    setPages([])

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
      const totalPages = pdfDoc.numPages

      // 创建页面数组
      const pagesData: PdfPage[] = []
      for (let i = 1; i <= totalPages; i++) {
        const page = await pdfDoc.getPage(i)
        const viewport = page.getViewport({ scale: 1 })
        
        pagesData.push({
          pageNumber: i,
          selected: false,
          width: viewport.width,
          height: viewport.height,
          rotation: page.rotate
        })
      }

      setPages(pagesData)

      // 异步生成缩略图（只生成前20页，避免卡顿）
      const thumbnailCount = Math.min(20, totalPages)
      for (let i = 1; i <= thumbnailCount; i++) {
        const thumbnail = await generateThumbnail(pdfDoc, i)
        setPages(prev => prev.map(p => 
          p.pageNumber === i ? { ...p, thumbnail } : p
        ))
      }

      success('文件加载成功', [
        { label: '总页数', value: totalPages },
        { label: '文件名', value: selectedFile.name }
      ])

    } catch (err) {
      console.error('加载PDF失败:', err)
      showError('加载失败', (err as Error).message || '无法读取PDF文件')
      setFile(null)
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
    // 清除之前的拆分结果
    if (splitResult) {
      URL.revokeObjectURL(splitResult.blobUrl)
      setSplitResult(null)
    }
  }

  // 全选/取消全选
  const toggleSelectAll = () => {
    const allSelected = pages.every(p => p.selected)
    setPages(prev => prev.map(p => ({ ...p, selected: !allSelected })))
    // 清除之前的拆分结果
    if (splitResult) {
      URL.revokeObjectURL(splitResult.blobUrl)
      setSplitResult(null)
    }
  }

  // 添加范围
  const addRange = () => {
    if (pages.length === 0) return
    
    const newRange: PageRange = {
      id: generateId(),
      start: 1,
      end: Math.min(10, pages.length),
      name: `范围 ${ranges.length + 1}`
    }
    setRanges([...ranges, newRange])
    // 清除之前的拆分结果
    if (splitResult) {
      URL.revokeObjectURL(splitResult.blobUrl)
      setSplitResult(null)
    }
  }

  // 删除范围
  const removeRange = (id: string) => {
    setRanges(ranges.filter(r => r.id !== id))
    // 清除之前的拆分结果
    if (splitResult) {
      URL.revokeObjectURL(splitResult.blobUrl)
      setSplitResult(null)
    }
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 下载拆分后的ZIP
  const handleDownload = () => {
    if (!splitResult) return

    const a = document.createElement('a')
    a.href = splitResult.blobUrl
    a.download = splitResult.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  // 更新范围
  const updateRange = (id: string, field: 'start' | 'end', value: number) => {
    setRanges(ranges.map(r => 
      r.id === id ? { ...r, [field]: Math.max(1, Math.min(value, pages.length)) } : r
    ))
    // 清除之前的拆分结果
    if (splitResult) {
      URL.revokeObjectURL(splitResult.blobUrl)
      setSplitResult(null)
    }
  }

  // 计算预览信息
  const getPreviewInfo = () => {
    const totalPages = pages.length

    if (splitMode === 'by-pages') {
      const filesCount = Math.ceil(totalPages / pagesPerFile)
      return {
        filesCount,
        description: `将生成 ${filesCount} 个文件，每个文件包含 ${pagesPerFile} 页（最后一个文件可能较少）`
      }
    } else if (splitMode === 'by-range') {
      return {
        filesCount: ranges.length,
        description: `将生成 ${ranges.length} 个文件，按指定范围拆分`
      }
    } else {
      const selectedCount = pages.filter(p => p.selected).length
      return {
        filesCount: selectedCount > 0 ? 1 : 0,
        description: selectedCount > 0 
          ? `将提取 ${selectedCount} 个选中的页面到一个文件` 
          : '请选择要提取的页面'
      }
    }
  }

  // 执行拆分
  const handleSplit = async () => {
    if (!file) return

    const totalPages = pages.length

    if (splitMode === 'extract') {
      const selectedPages = pages.filter(p => p.selected)
      if (selectedPages.length === 0) {
        showError('未选择页面', '请至少选择一个页面')
        return
      }
    }

    if (splitMode === 'by-range' && ranges.length === 0) {
      showError('未添加范围', '请至少添加一个页面范围')
      return
    }

    setProgress({
      current: 0,
      total: 0,
      currentFileName: '',
      status: 'processing'
    })

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      const zip = new JSZip()

      let filesToCreate: { name: string; pageNumbers: number[] }[] = []

      // 根据模式生成文件列表
      if (splitMode === 'by-pages') {
        for (let i = 0; i < totalPages; i += pagesPerFile) {
          const start = i + 1
          const end = Math.min(i + pagesPerFile, totalPages)
          const pageNumbers = Array.from({ length: end - start + 1 }, (_, idx) => start + idx)
          
          filesToCreate.push({
            name: outputPattern
              .replace('{start}', start.toString().padStart(3, '0'))
              .replace('{end}', end.toString().padStart(3, '0'))
              .replace('{index}', (Math.floor(i / pagesPerFile) + 1).toString()) + '.pdf',
            pageNumbers
          })
        }
      } else if (splitMode === 'by-range') {
        filesToCreate = ranges.map((range, index) => ({
          name: (range.name || `range_${index + 1}`) + '.pdf',
          pageNumbers: Array.from(
            { length: range.end - range.start + 1 },
            (_, idx) => range.start + idx
          )
        }))
      } else {
        // extract mode
        const selectedPageNumbers = pages.filter(p => p.selected).map(p => p.pageNumber)
        filesToCreate = [{
          name: `extracted_pages.pdf`,
          pageNumbers: selectedPageNumbers
        }]
      }

      setProgress(prev => ({ ...prev, total: filesToCreate.length }))

      // 创建每个拆分文件
      for (let i = 0; i < filesToCreate.length; i++) {
        const fileInfo = filesToCreate[i]
        
        setProgress(prev => ({
          ...prev,
          current: i + 1,
          currentFileName: fileInfo.name
        }))

        const newPdf = await PDFDocument.create()
        const pageIndices = fileInfo.pageNumbers.map(n => n - 1)
        const copiedPages = await newPdf.copyPages(pdfDoc, pageIndices)
        
        copiedPages.forEach(page => newPdf.addPage(page))
        
        const pdfBytes = await newPdf.save()
        zip.file(fileInfo.name, pdfBytes)
      }

      // 生成ZIP文件
      const zipBlob = await zip.generateAsync({ type: 'blob' })
      const url = URL.createObjectURL(zipBlob)
      const zipFileName = `${file.name.replace('.pdf', '')}_split.zip`
      
      // 存储结果
      setSplitResult({
        blobUrl: url,
        fileName: zipFileName,
        fileCount: filesToCreate.length,
        totalPages,
        fileSize: zipBlob.size
      })

      setProgress(prev => ({ ...prev, status: 'completed' }))

      success('拆分成功', [
        { label: '生成文件', value: filesToCreate.length },
        { label: '原始页数', value: totalPages },
        { label: 'ZIP大小', value: formatFileSize(zipBlob.size) }
      ], '拆分完成，点击下载按钮保存ZIP文件')

    } catch (err) {
      console.error('拆分失败:', err)
      setProgress(prev => ({ 
        ...prev, 
        status: 'error',
        error: (err as Error).message 
      }))
      showError('拆分失败', (err as Error).message || '未知错误')
    }
  }

  const previewInfo = getPreviewInfo()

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
              点击上传PDF文件
            </p>
            <p className="text-sm text-gray-500">
              支持单个PDF文件，不超过100MB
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
                  setRanges([])
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                重新上传
              </button>
            </div>
          </div>

          {/* 拆分模式选择 */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold">拆分方式</h3>
            
            <div className="grid grid-cols-3 gap-3">
              <button
                onClick={() => {
                  setSplitMode('by-pages')
                  // 清除之前的拆分结果
                  if (splitResult) {
                    URL.revokeObjectURL(splitResult.blobUrl)
                    setSplitResult(null)
                  }
                }}
                className={`
                  p-4 border-2 rounded-lg transition-all text-left
                  ${splitMode === 'by-pages' 
                    ? 'border-black bg-black text-white' 
                    : 'border-gray-200 hover:border-gray-300'
                  }
                `}
              >
                <Scissors className="h-5 w-5 mb-2" />
                <div className="font-medium text-sm">按页数拆分</div>
                <div className={`text-xs mt-1 ${splitMode === 'by-pages' ? 'text-gray-300' : 'text-gray-500'}`}>
                  每N页一个文件
                </div>
              </button>

              <button
                onClick={() => {
                  setSplitMode('by-range')
                  // 清除之前的拆分结果
                  if (splitResult) {
                    URL.revokeObjectURL(splitResult.blobUrl)
                    setSplitResult(null)
                  }
                }}
                className={`
                  p-4 border-2 rounded-lg transition-all text-left
                  ${splitMode === 'by-range' 
                    ? 'border-black bg-black text-white' 
                    : 'border-gray-200 hover:border-gray-300'
                  }
                `}
              >
                <List className="h-5 w-5 mb-2" />
                <div className="font-medium text-sm">按范围拆分</div>
                <div className={`text-xs mt-1 ${splitMode === 'by-range' ? 'text-gray-300' : 'text-gray-500'}`}>
                  指定页面范围
                </div>
              </button>

              <button
                onClick={() => {
                  setSplitMode('extract')
                  // 清除之前的拆分结果
                  if (splitResult) {
                    URL.revokeObjectURL(splitResult.blobUrl)
                    setSplitResult(null)
                  }
                }}
                className={`
                  p-4 border-2 rounded-lg transition-all text-left
                  ${splitMode === 'extract' 
                    ? 'border-black bg-black text-white' 
                    : 'border-gray-200 hover:border-gray-300'
                  }
                `}
              >
                <CheckSquare className="h-5 w-5 mb-2" />
                <div className="font-medium text-sm">提取页面</div>
                <div className={`text-xs mt-1 ${splitMode === 'extract' ? 'text-gray-300' : 'text-gray-500'}`}>
                  选择要提取的页面
                </div>
              </button>
            </div>
          </div>

          {/* 拆分配置 */}
          <div className="bg-gray-50 rounded-lg p-6 space-y-4">
            {splitMode === 'by-pages' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  每个文件包含页数
                </label>
                <input
                  type="number"
                  min="1"
                  max={pages.length}
                  value={pagesPerFile}
                  onChange={(e) => {
                    setPagesPerFile(Math.max(1, parseInt(e.target.value) || 1))
                    // 清除之前的拆分结果
                    if (splitResult) {
                      URL.revokeObjectURL(splitResult.blobUrl)
                      setSplitResult(null)
                    }
                  }}
                  className="w-32 px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <p className="mt-2 text-sm text-gray-600">{previewInfo.description}</p>
              </div>
            )}

            {splitMode === 'by-range' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">
                    页面范围
                  </label>
                  <button
                    onClick={addRange}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    + 添加范围
                  </button>
                </div>

                {ranges.length === 0 && (
                  <p className="text-sm text-gray-500 text-center py-4">
                    点击"添加范围"开始配置
                  </p>
                )}

                {ranges.map((range) => (
                  <div key={range.id} className="flex items-center gap-3">
                    <input
                      type="number"
                      min="1"
                      max={pages.length}
                      value={range.start}
                      onChange={(e) => updateRange(range.id, 'start', parseInt(e.target.value) || 1)}
                      className="w-24 px-3 py-2 border border-gray-300 rounded-md text-sm"
                      placeholder="起始页"
                    />
                    <span className="text-gray-500">-</span>
                    <input
                      type="number"
                      min="1"
                      max={pages.length}
                      value={range.end}
                      onChange={(e) => updateRange(range.id, 'end', parseInt(e.target.value) || 1)}
                      className="w-24 px-3 py-2 border border-gray-300 rounded-md text-sm"
                      placeholder="结束页"
                    />
                    <span className="text-sm text-gray-500 flex-1">
                      ({range.end - range.start + 1} 页)
                    </span>
                    <button
                      onClick={() => removeRange(range.id)}
                      className="text-sm text-red-600 hover:text-red-700"
                    >
                      删除
                    </button>
                  </div>
                ))}

                {ranges.length > 0 && (
                  <p className="text-sm text-gray-600 mt-2">{previewInfo.description}</p>
                )}
              </div>
            )}

            {splitMode === 'extract' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">
                    选择要提取的页面
                  </label>
                  <button
                    onClick={toggleSelectAll}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    {pages.every(p => p.selected) ? '取消全选' : '全选'}
                  </button>
                </div>

                <div className="grid grid-cols-8 gap-2 max-h-96 overflow-y-auto p-2">
                  {pages.map((page) => (
                    <button
                      key={page.pageNumber}
                      onClick={() => togglePageSelection(page.pageNumber)}
                      className={`
                        aspect-square border-2 rounded flex items-center justify-center text-sm font-medium transition-all
                        ${page.selected 
                          ? 'border-black bg-black text-white' 
                          : 'border-gray-200 hover:border-gray-300'
                        }
                      `}
                    >
                      {page.pageNumber}
                    </button>
                  ))}
                </div>

                <p className="text-sm text-gray-600">{previewInfo.description}</p>
              </div>
            )}

            {/* 文件命名 */}
            {splitMode !== 'extract' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  输出文件名模式
                </label>
                <input
                  type="text"
                  value={outputPattern}
                  onChange={(e) => {
                    setOutputPattern(e.target.value)
                    // 清除之前的拆分结果
                    if (splitResult) {
                      URL.revokeObjectURL(splitResult.blobUrl)
                      setSplitResult(null)
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
                  placeholder="page_{start}-{end}"
                />
                <p className="mt-1 text-xs text-gray-500">
                  可用变量：{'{start}'} {'{end}'} {'{index}'}
                </p>
              </div>
            )}

            {/* 进度条 */}
            {progress.status === 'processing' && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-700">正在拆分...</span>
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
                  当前: {progress.currentFileName}
                </p>
              </div>
            )}

            {/* 拆分结果 */}
            {splitResult && progress.status === 'completed' && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-green-900 mb-2">✓ 拆分完成</h4>
                    <div className="grid grid-cols-2 gap-2 text-sm text-green-800">
                      <div>生成文件: {splitResult.fileCount} 个</div>
                      <div>原始页数: {splitResult.totalPages} 页</div>
                      <div className="col-span-2">ZIP大小: {formatFileSize(splitResult.fileSize)}</div>
                      <div className="col-span-2 font-medium">文件名: {splitResult.fileName}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 操作按钮 */}
            <div className="flex gap-3 pt-2">
              {splitResult && progress.status === 'completed' ? (
                <button
                  onClick={handleDownload}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium"
                >
                  <Download className="h-5 w-5" />
                  下载拆分后的文件 (ZIP)
                </button>
              ) : (
                <button
                  onClick={handleSplit}
                  disabled={
                    previewInfo.filesCount === 0 ||
                    progress.status === 'processing'
                  }
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
                >
                  {progress.status === 'processing' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      拆分中...
                    </>
                  ) : (
                    <>
                      <Download className="h-5 w-5" />
                      开始拆分 ({previewInfo.filesCount} 个文件)
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* 页面预览网格 */}
          {pages.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold">页面预览</h3>
              <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3">
                {pages.slice(0, 20).map((page) => (
                  <div
                    key={page.pageNumber}
                    className="border border-gray-200 rounded overflow-hidden"
                  >
                    {page.thumbnail ? (
                      <img
                        src={page.thumbnail}
                        alt={`Page ${page.pageNumber}`}
                        className="w-full aspect-[3/4] object-contain bg-gray-50"
                      />
                    ) : (
                      <div className="w-full aspect-[3/4] bg-gray-100 flex items-center justify-center">
                        <Grid3x3 className="h-6 w-6 text-gray-400" />
                      </div>
                    )}
                    <div className="text-xs text-center py-1 bg-gray-50 border-t border-gray-200">
                      第 {page.pageNumber} 页
                    </div>
                  </div>
                ))}
              </div>
              {pages.length > 20 && (
                <p className="text-sm text-gray-500 text-center">
                  仅显示前 20 页缩略图，共 {pages.length} 页
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

