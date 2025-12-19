import { useState, useRef, useCallback } from 'react'
import { Upload, Download, Loader2, Type, Image as ImageIcon, Grid3x3, Droplet } from 'lucide-react'
import { PDFDocument, degrees } from 'pdf-lib'
import type { WatermarkType, WatermarkPosition, ProcessProgress, ProcessResult } from './types'
import { useNotification } from '../../components/common/Notification'

export default function PdfWatermark() {
  const [file, setFile] = useState<File | null>(null)
  const [totalPages, setTotalPages] = useState(0)
  const [watermarkType, setWatermarkType] = useState<WatermarkType>('text')
  const [position, setPosition] = useState<WatermarkPosition>('center')
  
  // 文字水印配置
  const [text, setText] = useState('CONFIDENTIAL')
  const [fontSize, setFontSize] = useState(48)
  const [textColor, setTextColor] = useState('#FF0000')
  const [textOpacity, setTextOpacity] = useState(0.3)
  const [textRotation, setTextRotation] = useState(45)
  const [fontFamily, setFontFamily] = useState<'helvetica' | 'times' | 'courier'>('helvetica')
  
  // 图片水印配置
  const [watermarkImage, setWatermarkImage] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string>('')
  const [imageScale, setImageScale] = useState(0.3)
  const [imageOpacity, setImageOpacity] = useState(0.5)
  const [imageRotation, setImageRotation] = useState(0)
  
  // 页面范围
  const [applyToPages, setApplyToPages] = useState<'all' | 'range'>('all')
  const [pageRangeStart, setPageRangeStart] = useState(1)
  const [pageRangeEnd, setPageRangeEnd] = useState(1)
  
  const [progress, setProgress] = useState<ProcessProgress>({
    current: 0,
    total: 0,
    currentPage: 0,
    status: 'idle'
  })
  const [result, setResult] = useState<ProcessResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError } = useNotification()

  // 处理PDF上传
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
    setResult(null)

    try {
      const arrayBuffer = await selectedFile.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      const pages = pdfDoc.getPageCount()
      setTotalPages(pages)
      setPageRangeEnd(pages)

      success('PDF加载成功', [
        { label: '总页数', value: pages },
        { label: '文件名', value: selectedFile.name }
      ])
    } catch (err) {
      console.error('加载PDF失败:', err)
      showError('加载失败', (err as Error).message || '无法加载PDF文件')
      setFile(null)
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [showError, success])

  // 处理水印图片上传
  const handleImageChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    
    if (!selectedFile) return

    if (!selectedFile.type.startsWith('image/')) {
      showError('文件类型错误', '只能上传图片文件')
      return
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      showError('图片过大', '图片大小不能超过10MB')
      return
    }

    setWatermarkImage(selectedFile)
    
    // 生成预览
    const reader = new FileReader()
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string)
    }
    reader.readAsDataURL(selectedFile)

    if (result) {
      URL.revokeObjectURL(result.blobUrl)
      setResult(null)
    }

    if (imageInputRef.current) {
      imageInputRef.current.value = ''
    }
  }, [showError, result])

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 将文字渲染为图片（支持中文、emoji等所有字符）
  const renderTextToImage = async (
    text: string,
    fontSize: number,
    color: string,
    fontFamily: string
  ): Promise<{ png: Uint8Array; width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      try {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d', { alpha: true })
        
        if (!ctx) {
          reject(new Error('无法创建Canvas上下文'))
          return
        }

        // 设置字体
        const fontMap: Record<string, string> = {
          'helvetica': 'Arial, sans-serif',
          'times': 'Times New Roman, serif',
          'courier': 'Courier New, monospace'
        }
        ctx.font = `${fontSize}px ${fontMap[fontFamily] || 'Arial, sans-serif'}`
        
        // 测量文字尺寸
        const metrics = ctx.measureText(text)
        const textWidth = metrics.width
        const textHeight = fontSize * 1.2 // 留一些上下空间
        
        // 设置Canvas尺寸（添加padding）
        const padding = 10
        canvas.width = textWidth + padding * 2
        canvas.height = textHeight + padding * 2
        
        // 清空画布（透明背景）
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        
        // 重新设置字体（设置canvas尺寸后需要重新设置）
        ctx.font = `${fontSize}px ${fontMap[fontFamily] || 'Arial, sans-serif'}`
        ctx.textBaseline = 'middle'
        ctx.textAlign = 'left'
        
        // 绘制文字
        ctx.fillStyle = color
        ctx.fillText(text, padding, canvas.height / 2)
        
        // 转换为PNG
        canvas.toBlob((blob) => {
          if (!blob) {
            reject(new Error('无法生成图片'))
            return
          }
          
          blob.arrayBuffer().then(buffer => {
            resolve({
              png: new Uint8Array(buffer),
              width: canvas.width,
              height: canvas.height
            })
          }).catch(reject)
        }, 'image/png')
      } catch (err) {
        reject(err)
      }
    })
  }

  // 应用水印
  const handleApplyWatermark = async () => {
    if (!file) {
      showError('没有文件', '请先上传PDF文件')
      return
    }

    if (watermarkType === 'text' && !text.trim()) {
      showError('水印内容为空', '请输入水印文字')
      return
    }

    if (watermarkType === 'image' && !watermarkImage) {
      showError('未选择图片', '请上传水印图片')
      return
    }

    // 验证页面范围
    if (applyToPages === 'range') {
      if (pageRangeStart < 1 || pageRangeEnd > totalPages || pageRangeStart > pageRangeEnd) {
        showError('页面范围错误', `请输入有效的页面范围（1-${totalPages}）`)
        return
      }
    }

    setProgress({
      current: 0,
      total: 0,
      currentPage: 0,
      status: 'processing'
    })

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer)
      const pages = pdfDoc.getPages()
      
      // 确定要处理的页面
      const startPage = applyToPages === 'all' ? 0 : pageRangeStart - 1
      const endPage = applyToPages === 'all' ? pages.length : pageRangeEnd
      const pagesToProcess = pages.slice(startPage, endPage)
      
      setProgress(prev => ({ ...prev, total: pagesToProcess.length }))

      // 准备文字水印（渲染为图片，支持中文和所有字符）
      let textImage
      let textImageWidth = 0
      let textImageHeight = 0
      
      if (watermarkType === 'text') {
        const { png, width, height } = await renderTextToImage(text, fontSize, textColor, fontFamily)
        textImage = await pdfDoc.embedPng(png)
        textImageWidth = width
        textImageHeight = height
      }

      // 准备图片（图片水印）
      let image
      if (watermarkType === 'image' && watermarkImage) {
        const imageBytes = await watermarkImage.arrayBuffer()
        if (watermarkImage.type === 'image/png') {
          image = await pdfDoc.embedPng(imageBytes)
        } else if (watermarkImage.type === 'image/jpeg' || watermarkImage.type === 'image/jpg') {
          image = await pdfDoc.embedJpg(imageBytes)
        } else {
          // 其他格式转PNG
          const canvas = document.createElement('canvas')
          const ctx = canvas.getContext('2d')
          const img = new Image()
          
          await new Promise((resolve, reject) => {
            img.onload = resolve
            img.onerror = reject
            img.src = imagePreview
          })
          
          canvas.width = img.width
          canvas.height = img.height
          ctx?.drawImage(img, 0, 0)
          
          const pngBlob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(blob => {
              if (blob) resolve(blob)
              else reject(new Error('转换失败'))
            }, 'image/png')
          })
          
          const pngBuffer = await pngBlob.arrayBuffer()
          image = await pdfDoc.embedPng(pngBuffer)
        }
      }

      // 逐页添加水印
      for (let i = 0; i < pagesToProcess.length; i++) {
        const page = pagesToProcess[i]
        const { width, height } = page.getSize()
        
        setProgress(prev => ({
          ...prev,
          current: i + 1,
          currentPage: startPage + i + 1
        }))

        if (watermarkType === 'text' && textImage) {
          // 文字已渲染为图片，使用drawImage（支持中文、emoji等所有字符）
          const imgWidth = textImageWidth
          const imgHeight = textImageHeight

          if (position === 'tile') {
            // 平铺水印
            const spacingX = 200
            const spacingY = 150
            const cols = Math.ceil(width / spacingX) + 1
            const rows = Math.ceil(height / spacingY) + 1

            for (let row = 0; row < rows; row++) {
              for (let col = 0; col < cols; col++) {
                const x = col * spacingX - 100
                const y = row * spacingY - 100

                page.drawImage(textImage, {
                  x,
                  y,
                  width: imgWidth,
                  height: imgHeight,
                  opacity: textOpacity,
                  rotate: degrees(textRotation)
                })
              }
            }
          } else {
            // 单个水印
            let x, y

            switch (position) {
              case 'center':
                x = (width - imgWidth) / 2
                y = (height - imgHeight) / 2
                break
              case 'top-left':
                x = 50
                y = height - 50 - imgHeight
                break
              case 'top-right':
                x = width - imgWidth - 50
                y = height - 50 - imgHeight
                break
              case 'bottom-left':
                x = 50
                y = 50
                break
              case 'bottom-right':
                x = width - imgWidth - 50
                y = 50
                break
              default:
                x = (width - imgWidth) / 2
                y = (height - imgHeight) / 2
            }

            page.drawImage(textImage, {
              x,
              y,
              width: imgWidth,
              height: imgHeight,
              opacity: textOpacity,
              rotate: degrees(textRotation)
            })
          }
        } else if (watermarkType === 'image' && image) {
          const imageWidth = image.width * imageScale
          const imageHeight = image.height * imageScale

          if (position === 'tile') {
            // 平铺水印
            const spacingX = imageWidth + 100
            const spacingY = imageHeight + 100
            const cols = Math.ceil(width / spacingX) + 1
            const rows = Math.ceil(height / spacingY) + 1

            for (let row = 0; row < rows; row++) {
              for (let col = 0; col < cols; col++) {
                const x = col * spacingX - 50
                const y = row * spacingY - 50

                page.drawImage(image, {
                  x,
                  y,
                  width: imageWidth,
                  height: imageHeight,
                  opacity: imageOpacity,
                  rotate: degrees(imageRotation)
                })
              }
            }
          } else {
            // 单个水印
            let x, y

            switch (position) {
              case 'center':
                x = (width - imageWidth) / 2
                y = (height - imageHeight) / 2
                break
              case 'top-left':
                x = 30
                y = height - 30 - imageHeight
                break
              case 'top-right':
                x = width - imageWidth - 30
                y = height - 30 - imageHeight
                break
              case 'bottom-left':
                x = 30
                y = 30
                break
              case 'bottom-right':
                x = width - imageWidth - 30
                y = 30
                break
              default:
                x = (width - imageWidth) / 2
                y = (height - imageHeight) / 2
            }

            page.drawImage(image, {
              x,
              y,
              width: imageWidth,
              height: imageHeight,
              opacity: imageOpacity,
              rotate: degrees(imageRotation)
            })
          }
        }
      }

      // 保存PDF
      const pdfBytes = await pdfDoc.save()
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const fileName = file.name.replace('.pdf', '_watermarked.pdf')

      setResult({
        blobUrl: url,
        fileName,
        pageCount: pagesToProcess.length,
        fileSize: blob.size
      })

      setProgress(prev => ({ ...prev, status: 'completed' }))

      success('水印添加成功', [
        { label: '处理页数', value: pagesToProcess.length },
        { label: '文件大小', value: formatFileSize(blob.size) }
      ], '水印已添加，点击下载按钮保存文件')

    } catch (err) {
      console.error('添加水印失败:', err)
      setProgress(prev => ({
        ...prev,
        status: 'error',
        error: (err as Error).message
      }))
      showError('处理失败', (err as Error).message || '未知错误')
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

      {/* PDF已加载 */}
      {file && (
        <>
          {/* 文件信息 */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-gray-900">{file.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  共 {totalPages} 页 · {(file.size / (1024 * 1024)).toFixed(2)} MB
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setResult(null)
                }}
                className="text-sm text-gray-600 hover:text-black transition-colors"
              >
                重新上传
              </button>
            </div>
          </div>

          {/* 水印配置 */}
          <div className="bg-gray-50 rounded-lg p-6 space-y-4">
            <h3 className="text-lg font-bold">水印设置</h3>

            {/* 水印类型 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                水印类型
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => {
                    setWatermarkType('text')
                    if (result) {
                      URL.revokeObjectURL(result.blobUrl)
                      setResult(null)
                    }
                  }}
                  className={`
                    p-4 border-2 rounded-lg transition-all text-left flex items-center gap-3
                    ${watermarkType === 'text'
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <Type className="h-5 w-5" />
                  <div>
                    <div className="font-medium text-sm">文字水印</div>
                    <div className={`text-xs mt-0.5 ${watermarkType === 'text' ? 'text-gray-300' : 'text-gray-500'}`}>
                      添加文字作为水印
                    </div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    setWatermarkType('image')
                    if (result) {
                      URL.revokeObjectURL(result.blobUrl)
                      setResult(null)
                    }
                  }}
                  className={`
                    p-4 border-2 rounded-lg transition-all text-left flex items-center gap-3
                    ${watermarkType === 'image'
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-300'
                    }
                  `}
                >
                  <ImageIcon className="h-5 w-5" />
                  <div>
                    <div className="font-medium text-sm">图片水印</div>
                    <div className={`text-xs mt-0.5 ${watermarkType === 'image' ? 'text-gray-300' : 'text-gray-500'}`}>
                      上传图片作为水印
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* 文字水印配置 */}
            {watermarkType === 'text' && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    水印文字
                  </label>
                  <input
                    type="text"
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value)
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                    placeholder="输入水印文字"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      字体大小 ({fontSize}pt)
                    </label>
                    <input
                      type="range"
                      min="12"
                      max="120"
                      value={fontSize}
                      onChange={(e) => {
                        setFontSize(Number(e.target.value))
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      透明度 ({(textOpacity * 100).toFixed(0)}%)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.1"
                      value={textOpacity}
                      onChange={(e) => {
                        setTextOpacity(Number(e.target.value))
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      旋转角度 ({textRotation}°)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="360"
                      value={textRotation}
                      onChange={(e) => {
                        setTextRotation(Number(e.target.value))
                        if (result) {
                          URL.revokeObjectURL(result.blobUrl)
                          setResult(null)
                        }
                      }}
                      className="w-full"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      文字颜色
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={textColor}
                        onChange={(e) => {
                          setTextColor(e.target.value)
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className="w-12 h-10 rounded border border-gray-300 cursor-pointer"
                      />
                      <input
                        type="text"
                        value={textColor}
                        onChange={(e) => {
                          setTextColor(e.target.value)
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    字体
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['helvetica', 'times', 'courier'] as const).map(f => (
                      <button
                        key={f}
                        onClick={() => {
                          setFontFamily(f)
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className={`
                          px-3 py-2 text-sm font-medium rounded border-2 transition-all
                          ${fontFamily === f
                            ? 'border-black bg-black text-white'
                            : 'border-gray-200 hover:border-gray-300'
                          }
                        `}
                      >
                        {f === 'helvetica' ? 'Helvetica' : f === 'times' ? 'Times' : 'Courier'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 图片水印配置 */}
            {watermarkType === 'image' && (
              <div className="space-y-4 pt-4 border-t border-gray-200">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    上传水印图片
                  </label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="hidden"
                    id="image-upload"
                  />
                  <div className="flex items-center gap-3">
                    {imagePreview && (
                      <div className="w-20 h-20 border border-gray-300 rounded overflow-hidden flex-shrink-0">
                        <img src={imagePreview} alt="水印预览" className="w-full h-full object-contain" />
                      </div>
                    )}
                    <label
                      htmlFor="image-upload"
                      className="flex-1 px-4 py-3 border-2 border-dashed border-gray-300 rounded text-center cursor-pointer hover:border-blue-500 transition-colors"
                    >
                      <ImageIcon className="mx-auto h-6 w-6 text-gray-400 mb-1" />
                      <p className="text-sm text-gray-600">
                        {watermarkImage ? watermarkImage.name : '点击上传图片'}
                      </p>
                    </label>
                  </div>
                </div>

                {watermarkImage && (
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        缩放比例 ({(imageScale * 100).toFixed(0)}%)
                      </label>
                      <input
                        type="range"
                        min="0.1"
                        max="2"
                        step="0.1"
                        value={imageScale}
                        onChange={(e) => {
                          setImageScale(Number(e.target.value))
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className="w-full"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        透明度 ({(imageOpacity * 100).toFixed(0)}%)
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.1"
                        value={imageOpacity}
                        onChange={(e) => {
                          setImageOpacity(Number(e.target.value))
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className="w-full"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        旋转角度 ({imageRotation}°)
                      </label>
                      <input
                        type="range"
                        min="0"
                        max="360"
                        value={imageRotation}
                        onChange={(e) => {
                          setImageRotation(Number(e.target.value))
                          if (result) {
                            URL.revokeObjectURL(result.blobUrl)
                            setResult(null)
                          }
                        }}
                        className="w-full"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 水印位置 */}
            <div className="pt-4 border-t border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                水印位置
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([
                  { value: 'top-left', label: '左上', icon: '↖' },
                  { value: 'center', label: '居中', icon: '○' },
                  { value: 'top-right', label: '右上', icon: '↗' },
                  { value: 'bottom-left', label: '左下', icon: '↙' },
                  { value: 'tile', label: '平铺', icon: Grid3x3 },
                  { value: 'bottom-right', label: '右下', icon: '↘' },
                ] as const).map(pos => (
                  <button
                    key={pos.value}
                    onClick={() => {
                      setPosition(pos.value as WatermarkPosition)
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className={`
                      px-3 py-2 text-sm font-medium rounded border-2 transition-all flex items-center justify-center gap-1
                      ${position === pos.value
                        ? 'border-black bg-black text-white'
                        : 'border-gray-200 hover:border-gray-300'
                      }
                    `}
                  >
                    {typeof pos.icon === 'string' ? (
                      <span className="text-lg">{pos.icon}</span>
                    ) : (
                      <pos.icon className="h-4 w-4" />
                    )}
                    <span>{pos.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 页面范围 */}
            <div className="pt-4 border-t border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                应用到页面
              </label>
              <div className="flex items-center gap-4 mb-3">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={applyToPages === 'all'}
                    onChange={() => {
                      setApplyToPages('all')
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className="rounded"
                  />
                  <span className="text-sm">全部页面</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    checked={applyToPages === 'range'}
                    onChange={() => {
                      setApplyToPages('range')
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className="rounded"
                  />
                  <span className="text-sm">指定范围</span>
                </label>
              </div>
              {applyToPages === 'range' && (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    max={totalPages}
                    value={pageRangeStart}
                    onChange={(e) => {
                      setPageRangeStart(Number(e.target.value))
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className="w-24 px-3 py-2 border border-gray-300 rounded text-sm"
                  />
                  <span className="text-sm text-gray-500">至</span>
                  <input
                    type="number"
                    min="1"
                    max={totalPages}
                    value={pageRangeEnd}
                    onChange={(e) => {
                      setPageRangeEnd(Number(e.target.value))
                      if (result) {
                        URL.revokeObjectURL(result.blobUrl)
                        setResult(null)
                      }
                    }}
                    className="w-24 px-3 py-2 border border-gray-300 rounded text-sm"
                  />
                  <span className="text-sm text-gray-500">
                    （共 {totalPages} 页）
                  </span>
                </div>
              )}
            </div>

            {/* 进度条 */}
            {progress.status === 'processing' && (
              <div className="space-y-2 pt-4 border-t border-gray-200">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-700">正在处理...</span>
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

            {/* 处理结果 */}
            {result && progress.status === 'completed' && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h4 className="font-medium text-green-900 mb-2 flex items-center gap-2">
                      <Droplet className="h-4 w-4" />
                      水印添加完成
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-sm text-green-800">
                      <div>处理页数: {result.pageCount} 页</div>
                      <div>文件大小: {formatFileSize(result.fileSize)}</div>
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
                  下载PDF文件
                </button>
              ) : (
                <button
                  onClick={handleApplyWatermark}
                  disabled={progress.status === 'processing'}
                  className="flex-1 flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
                >
                  {progress.status === 'processing' ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      处理中...
                    </>
                  ) : (
                    <>
                      <Droplet className="h-5 w-5" />
                      应用水印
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
          <h3 className="font-medium text-blue-900 mb-2">使用说明</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            <li>• 支持文字和图片两种水印类型</li>
            <li>• 可选择水印位置（中心、四角、平铺）</li>
            <li>• 支持自定义透明度、旋转角度等参数</li>
            <li>• 可选择应用到所有页面或指定页面范围</li>
            <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
          </ul>
        </div>
      )}
    </div>
  )
}

