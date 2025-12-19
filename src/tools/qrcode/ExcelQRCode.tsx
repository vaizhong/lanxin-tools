import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import QRCode from 'qrcode'
import { 
  Upload,
  Play,
  Settings,
  Image as ImageIcon
} from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { QRConfig, GenerateResult, ErrorCorrectionLevel } from './types'

export default function ExcelQRCode() {
  const { success, error } = useNotification()
  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [data, setData] = useState<any[][]>([])
  const [config, setConfig] = useState<QRConfig>({
    size: 300,
    errorCorrectionLevel: 'M',
    foregroundColor: '#000000',
    backgroundColor: '#ffffff',
    margin: 4,
    dataColumn: '',
    fileNameColumn: '',
    outputMode: 'images'
  })
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<GenerateResult | null>(null)
  const [previewQR, setPreviewQR] = useState<string>('')

  const fileInputRef = useRef<HTMLInputElement>(null)

  /**
   * 处理文件上传
   */
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0]
    if (!uploadedFile) return

    try {
      const arrayBuffer = await uploadedFile.arrayBuffer()
      const workbook = XLSX.read(arrayBuffer, { type: 'array' })
      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (jsonData.length === 0) {
        error('文件错误', '文件为空')
        return
      }

      const fileHeaders = jsonData[0].map(h => String(h || ''))
      const fileData = jsonData.slice(1)

      setFile(uploadedFile)
      setHeaders(fileHeaders)
      setData(fileData)
      setConfig({ ...config, dataColumn: fileHeaders[0] || '' })
      setResult(null)
      
      // 生成预览
      if (fileData.length > 0 && fileHeaders.length > 0) {
        generatePreview(String(fileData[0][0] || ''))
      }
    } catch (err) {
      error('文件读取失败', String(err))
    }
  }

  /**
   * 生成预览二维码
   */
  const generatePreview = async (text: string) => {
    try {
      const dataURL = await QRCode.toDataURL(text, {
        width: config.size,
        errorCorrectionLevel: config.errorCorrectionLevel,
        color: {
          dark: config.foregroundColor,
          light: config.backgroundColor
        },
        margin: config.margin
      })
      setPreviewQR(dataURL)
    } catch (error) {
      console.error('预览生成失败:', error)
    }
  }

  /**
   * 更新配置并刷新预览
   */
  const updateConfig = (updates: Partial<QRConfig>) => {
    const newConfig = { ...config, ...updates }
    setConfig(newConfig)
    
    // 刷新预览
    if (data.length > 0 && newConfig.dataColumn) {
      const colIndex = headers.indexOf(newConfig.dataColumn)
      if (colIndex !== -1 && data[0]) {
        generatePreview(String(data[0][colIndex] || ''))
      }
    }
    
    // 配置变化，清空旧结果
    setResult(null)
  }

  /**
   * 生成单个二维码
   */
  const generateQRCode = async (text: string): Promise<string> => {
    return await QRCode.toDataURL(text, {
      width: config.size,
      errorCorrectionLevel: config.errorCorrectionLevel,
      color: {
        dark: config.foregroundColor,
        light: config.backgroundColor
      },
      margin: config.margin
    })
  }

  /**
   * 批量生成二维码
   */
  const handleGenerate = async () => {
    if (!file || !config.dataColumn) {
      error('配置错误', '请先上传文件并选择数据列')
      return
    }

    const dataColIndex = headers.indexOf(config.dataColumn)
    const nameColIndex = config.fileNameColumn ? headers.indexOf(config.fileNameColumn) : -1

    if (dataColIndex === -1) {
      error('配置错误', '数据列未找到')
      return
    }

    setProcessing(true)
    setProgress(0)
    const startTime = Date.now()

    try {
      const qrCodes = []
      let successCount = 0
      let failedCount = 0

      for (let i = 0; i < data.length; i++) {
        try {
          const text = String(data[i][dataColIndex] || '')
          if (!text) {
            failedCount++
            qrCodes.push({
              index: i,
              data: '',
              dataURL: '',
              fileName: '',
              success: false,
              error: '数据为空'
            })
            continue
          }

          const dataURL = await generateQRCode(text)
          const fileName = nameColIndex !== -1 && data[i][nameColIndex]
            ? String(data[i][nameColIndex])
            : `QR_${(i + 1).toString().padStart(4, '0')}`

          qrCodes.push({
            index: i,
            data: text,
            dataURL,
            fileName,
            success: true
          })
          successCount++

          // 更新进度
          setProgress(Math.floor((i + 1) / data.length * 100))
        } catch (error) {
          failedCount++
          qrCodes.push({
            index: i,
            data: String(data[i][dataColIndex] || ''),
            dataURL: '',
            fileName: '',
            success: false,
            error: String(error)
          })
        }
      }

      const timeElapsed = Date.now() - startTime

      const generateResult: GenerateResult = {
        totalCount: data.length,
        successCount,
        failedCount,
        timeElapsed,
        qrCodes
      }

      setResult(generateResult)

      // 自动下载
      await downloadResults(qrCodes)

      success('二维码生成成功', [
        { label: '数量', value: data.length, important: true },
        { label: '输出模式', value: config.outputMode === 'images' ? '仅图片' : config.outputMode === 'sheet' ? '仅Excel' : '图片+Excel' }
      ])
    } catch (err) {
      error('生成失败', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * 下载结果
   */
  const downloadResults = async (qrCodes: GenerateResult['qrCodes']) => {
    const zip = new JSZip()
    const successQRs = qrCodes.filter(qr => qr.success)

    if (config.outputMode === 'images' || config.outputMode === 'both') {
      // 导出图片
      const imgFolder = zip.folder('qrcodes')
      if (imgFolder) {
        for (const qr of successQRs) {
          const base64Data = qr.dataURL.split(',')[1]
          imgFolder.file(`${qr.fileName}.png`, base64Data, { base64: true })
        }
      }
    }

    if (config.outputMode === 'sheet' || config.outputMode === 'both') {
      // 导出Excel清单
      const workbook = XLSX.utils.book_new()
      const sheetData = [
        ['序号', '二维码内容', '文件名', '状态'],
        ...qrCodes.map((qr, idx) => [
          idx + 1,
          qr.data,
          qr.fileName,
          qr.success ? '成功' : `失败: ${qr.error || '未知错误'}`
        ])
      ]
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
      XLSX.utils.book_append_sheet(workbook, worksheet, '二维码清单')
      
      const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
      zip.file('二维码清单.xlsx', buffer)
    }

    // 生成统计报告
    const reportData = [
      ['二维码生成报告'],
      [''],
      ['总数', qrCodes.length],
      ['成功', result?.successCount || 0],
      ['失败', result?.failedCount || 0],
      ['成功率', `${((result?.successCount || 0) / qrCodes.length * 100).toFixed(2)}%`],
      ['生成时间', `${result?.timeElapsed || 0}ms`],
      [''],
      ['配置信息'],
      ['尺寸', `${config.size}px`],
      ['容错率', config.errorCorrectionLevel],
      ['前景色', config.foregroundColor],
      ['背景色', config.backgroundColor]
    ]
    const reportWorkbook = XLSX.utils.book_new()
    const reportSheet = XLSX.utils.aoa_to_sheet(reportData)
    XLSX.utils.book_append_sheet(reportWorkbook, reportSheet, '统计报告')
    const reportBuffer = XLSX.write(reportWorkbook, { type: 'array', bookType: 'xlsx' })
    zip.file('统计报告.xlsx', reportBuffer)

    // 下载ZIP
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `二维码_${Date.now()}.zip`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* 文件上传 */}
      {!file && (
        <div className="border-2 border-dashed border-gray-200 rounded p-12 hover:border-blue-500 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex flex-col items-center justify-center space-y-4"
          >
            <Upload className="w-16 h-16 text-gray-400" />
            <div className="text-center">
              <p className="text-lg font-medium text-gray-900">上传Excel文件</p>
              <p className="text-sm text-gray-500 mt-2">支持 .xlsx 和 .xls 格式</p>
            </div>
          </button>
        </div>
      )}

      {/* 配置区 */}
      {file && (
        <>
          <div className="border border-gray-200 rounded p-4 bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">{file.name}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {data.length} 行数据
                </p>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setHeaders([])
                  setData([])
                  setResult(null)
                  setPreviewQR('')
                }}
                className="text-sm text-red-600 hover:text-red-700"
              >
                重新上传
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {/* 左侧：配置 */}
            <div className="space-y-6">
              {/* 数据列选择 */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-medium text-gray-900">数据源</h3>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      二维码内容列
                    </label>
                    <select
                      value={config.dataColumn}
                      onChange={(e) => updateConfig({ dataColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">请选择</option>
                      {headers.map((header, idx) => (
                        <option key={idx} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      文件命名列（可选）
                    </label>
                    <select
                      value={config.fileNameColumn}
                      onChange={(e) => updateConfig({ fileNameColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">使用序号</option>
                      {headers.map((header, idx) => (
                        <option key={idx} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 二维码配置 */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-2">
                  <Settings className="w-5 h-5 text-gray-700" />
                  <h3 className="font-medium text-gray-900">二维码配置</h3>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      尺寸: {config.size}px
                    </label>
                    <input
                      type="range"
                      min="100"
                      max="500"
                      step="50"
                      value={config.size}
                      onChange={(e) => updateConfig({ size: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      容错率
                    </label>
                    <select
                      value={config.errorCorrectionLevel}
                      onChange={(e) => updateConfig({ errorCorrectionLevel: e.target.value as ErrorCorrectionLevel })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="L">L - 低 (7%)</option>
                      <option value="M">M - 中 (15%)</option>
                      <option value="Q">Q - 高 (25%)</option>
                      <option value="H">H - 极高 (30%)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        前景色
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="color"
                          value={config.foregroundColor}
                          onChange={(e) => updateConfig({ foregroundColor: e.target.value })}
                          className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                        />
                        <input
                          type="text"
                          value={config.foregroundColor}
                          onChange={(e) => updateConfig({ foregroundColor: e.target.value })}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        背景色
                      </label>
                      <div className="flex items-center space-x-2">
                        <input
                          type="color"
                          value={config.backgroundColor}
                          onChange={(e) => updateConfig({ backgroundColor: e.target.value })}
                          className="w-12 h-10 border border-gray-300 rounded cursor-pointer"
                        />
                        <input
                          type="text"
                          value={config.backgroundColor}
                          onChange={(e) => updateConfig({ backgroundColor: e.target.value })}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 输出方式 */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-2">
                  <ImageIcon className="w-5 h-5 text-gray-700" />
                  <h3 className="font-medium text-gray-900">输出方式</h3>
                </div>
                <div className="p-4 space-y-3">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'images'}
                      onChange={() => updateConfig({ outputMode: 'images' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">仅导出图片</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'sheet'}
                      onChange={() => updateConfig({ outputMode: 'sheet' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">仅导出清单</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'both'}
                      onChange={() => updateConfig({ outputMode: 'both' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">图片 + 清单</span>
                  </label>
                </div>
              </div>
            </div>

            {/* 右侧：预览 */}
            <div className="space-y-6">
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-medium text-gray-900">预览</h3>
                </div>
                <div className="p-8 flex flex-col items-center justify-center bg-gray-50">
                  {previewQR ? (
                    <div className="space-y-4">
                      <img 
                        src={previewQR} 
                        alt="二维码预览" 
                        className="border border-gray-300 rounded"
                        style={{ width: config.size, height: config.size }}
                      />
                      <p className="text-sm text-gray-500 text-center">
                        {config.size}px × {config.size}px
                      </p>
                    </div>
                  ) : (
                    <p className="text-gray-400">暂无预览</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 开始生成 */}
          <button
            onClick={handleGenerate}
            disabled={processing || !config.dataColumn}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            <Play className="w-5 h-5" />
            <span>
              {processing 
                ? `生成中... ${progress}%` 
                : `开始批量生成（${data.length} 个二维码）`
              }
            </span>
          </button>

          {/* 进度条 */}
          {processing && (
            <div className="bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-600 h-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {/* 结果统计 */}
          {result && (
            <div className="border border-gray-200 rounded">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <h3 className="font-medium text-gray-900">生成结果</h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-light text-gray-900">{result.totalCount}</p>
                    <p className="text-sm text-gray-500 mt-1">总数</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-green-600">{result.successCount}</p>
                    <p className="text-sm text-gray-500 mt-1">成功</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-red-600">{result.failedCount}</p>
                    <p className="text-sm text-gray-500 mt-1">失败</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-blue-600">
                      {(result.timeElapsed / 1000).toFixed(2)}s
                    </p>
                    <p className="text-sm text-gray-500 mt-1">耗时</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

