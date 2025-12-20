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
import { useTranslation } from '../../i18n'

export default function ExcelQRCode() {
  const { success, error } = useNotification()
  const { t } = useTranslation()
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
   * Handle file upload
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
        error('File error', 'File is empty')
        return
      }

      const fileHeaders = jsonData[0].map(h => String(h || ''))
      const fileData = jsonData.slice(1)

      setFile(uploadedFile)
      setHeaders(fileHeaders)
      setData(fileData)
      setConfig({ ...config, dataColumn: fileHeaders[0] || '' })
      setResult(null)
      
      // Generate preview
      if (fileData.length > 0 && fileHeaders.length > 0) {
        generatePreview(String(fileData[0][0] || ''))
      }
    } catch (err) {
      error(t('ui.common.fileReadFailed'), String(err))
    }
  }

  /**
   * Generate preview QR code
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
      console.error('Preview generation failed:', error)
    }
  }

  /**
   * Update configuration and refresh preview
   */
  const updateConfig = (updates: Partial<QRConfig>) => {
    const newConfig = { ...config, ...updates }
    setConfig(newConfig)
    
    // Refresh preview
    if (data.length > 0 && newConfig.dataColumn) {
      const colIndex = headers.indexOf(newConfig.dataColumn)
      if (colIndex !== -1 && data[0]) {
        generatePreview(String(data[0][colIndex] || ''))
      }
    }
    
    // Configuration changed, clear old results
    setResult(null)
  }

  /**
   * Generate single QR code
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
   * Batch generate QR codes
   */
  const handleGenerate = async () => {
    if (!file || !config.dataColumn) {
      error('Configuration error', 'Please upload file and select data column first')
      return
    }

    const dataColIndex = headers.indexOf(config.dataColumn)
    const nameColIndex = config.fileNameColumn ? headers.indexOf(config.fileNameColumn) : -1

    if (dataColIndex === -1) {
      error('Configuration error', 'Data column not found')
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
              error: 'Data is empty'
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

          // Update progress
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

      // Auto download
      await downloadResults(qrCodes)

      success('QR codes generated successfully', [
        { label: 'Count', value: data.length, important: true },
        { label: 'Output Mode', value: config.outputMode === 'images' ? 'Images Only' : config.outputMode === 'sheet' ? 'Excel Only' : 'Images + Excel' }
      ])
    } catch (err) {
      error('Generation failed', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * Download results
   */
  const downloadResults = async (qrCodes: GenerateResult['qrCodes']) => {
    const zip = new JSZip()
    const successQRs = qrCodes.filter(qr => qr.success)

    if (config.outputMode === 'images' || config.outputMode === 'both') {
      // Export images
      const imgFolder = zip.folder('qrcodes')
      if (imgFolder) {
        for (const qr of successQRs) {
          const base64Data = qr.dataURL.split(',')[1]
          imgFolder.file(`${qr.fileName}.png`, base64Data, { base64: true })
        }
      }
    }

    if (config.outputMode === 'sheet' || config.outputMode === 'both') {
      // Export Excel list
      const workbook = XLSX.utils.book_new()
      const sheetData = [
        ['No.', 'QR Code Content', 'File Name', 'Status'],
        ...qrCodes.map((qr, idx) => [
          idx + 1,
          qr.data,
          qr.fileName,
          qr.success ? 'Success' : `Failed: ${qr.error || t('ui.common.unknownError')}`
        ])
      ]
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData)
      XLSX.utils.book_append_sheet(workbook, worksheet, 'QR Code List')
      
      const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
      zip.file('qr_code_list.xlsx', buffer)
    }

    // Generate statistics report
    const reportData = [
      ['QR Code Generation Report'],
      [''],
      ['Total', qrCodes.length],
      ['Success', result?.successCount || 0],
      ['Failed', result?.failedCount || 0],
      ['Success Rate', `${((result?.successCount || 0) / qrCodes.length * 100).toFixed(2)}%`],
      ['Generation Time', `${result?.timeElapsed || 0}ms`],
      [''],
      ['Configuration'],
      ['Size', `${config.size}px`],
      ['Error Correction Level', config.errorCorrectionLevel],
      ['Foreground Color', config.foregroundColor],
      ['Background Color', config.backgroundColor]
    ]
    const reportWorkbook = XLSX.utils.book_new()
    const reportSheet = XLSX.utils.aoa_to_sheet(reportData)
    XLSX.utils.book_append_sheet(reportWorkbook, reportSheet, 'Statistics Report')
    const reportBuffer = XLSX.write(reportWorkbook, { type: 'array', bookType: 'xlsx' })
    zip.file('statistics_report.xlsx', reportBuffer)

    // Download ZIP
    const blob = await zip.generateAsync({ type: 'blob' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `qr_codes_${Date.now()}.zip`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      {/* File upload */}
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
              <p className="text-lg font-medium text-gray-900">Upload Excel File</p>
              <p className="text-sm text-gray-500 mt-2">Support .xlsx and .xls formats</p>
            </div>
          </button>
        </div>
      )}

      {/* Configuration area */}
      {file && (
        <>
          <div className="border border-gray-200 rounded p-4 bg-gray-50">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900">{file.name}</p>
                <p className="text-sm text-gray-500 mt-1">
                  {data.length} rows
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
                {t('ui.common.reset')}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            {/* Left: Configuration */}
            <div className="space-y-6">
              {/* Data column selection */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-medium text-gray-900">Data Source</h3>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      QR Code Content Column
                    </label>
                    <select
                      value={config.dataColumn}
                      onChange={(e) => updateConfig({ dataColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">Please Select</option>
                      {headers.map((header, idx) => (
                        <option key={idx} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      File Naming Column (Optional)
                    </label>
                    <select
                      value={config.fileNameColumn}
                      onChange={(e) => updateConfig({ fileNameColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">Use Sequence</option>
                      {headers.map((header, idx) => (
                        <option key={idx} value={header}>{header}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* QR code configuration */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-2">
                  <Settings className="w-5 h-5 text-gray-700" />
                  <h3 className="font-medium text-gray-900">QR Code Configuration</h3>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Size: {config.size}px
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
                      Error Correction Level
                    </label>
                    <select
                      value={config.errorCorrectionLevel}
                      onChange={(e) => updateConfig({ errorCorrectionLevel: e.target.value as ErrorCorrectionLevel })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="L">L - Low (7%)</option>
                      <option value="M">M - Medium (15%)</option>
                      <option value="Q">Q - High (25%)</option>
                      <option value="H">H - Very High (30%)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Foreground Color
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
                        Background Color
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

              {/* Output mode */}
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center space-x-2">
                  <ImageIcon className="w-5 h-5 text-gray-700" />
                  <h3 className="font-medium text-gray-900">Output Mode</h3>
                </div>
                <div className="p-4 space-y-3">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'images'}
                      onChange={() => updateConfig({ outputMode: 'images' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">Images Only</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'sheet'}
                      onChange={() => updateConfig({ outputMode: 'sheet' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">List Only</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={config.outputMode === 'both'}
                      onChange={() => updateConfig({ outputMode: 'both' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">Images + List</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Preview */}
            <div className="space-y-6">
              <div className="border border-gray-200 rounded">
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <h3 className="font-medium text-gray-900">Preview</h3>
                </div>
                <div className="p-8 flex flex-col items-center justify-center bg-gray-50">
                  {previewQR ? (
                    <div className="space-y-4">
                      <img 
                        src={previewQR} 
                        alt="QR Code Preview" 
                        className="border border-gray-300 rounded"
                        style={{ width: config.size, height: config.size }}
                      />
                      <p className="text-sm text-gray-500 text-center">
                        {config.size}px × {config.size}px
                      </p>
                    </div>
                  ) : (
                    <p className="text-gray-400">No preview available</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Start generation */}
          <button
            onClick={handleGenerate}
            disabled={processing || !config.dataColumn}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
          >
            <Play className="w-5 h-5" />
            <span>
              {processing 
                ? `Generating... ${progress}%` 
                : `Start Batch Generation (${data.length} QR codes)`
              }
            </span>
          </button>

          {/* Progress bar */}
          {processing && (
            <div className="bg-gray-100 rounded-full h-2 overflow-hidden">
              <div
                className="bg-blue-600 h-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}

          {/* Result statistics */}
          {result && (
            <div className="border border-gray-200 rounded">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <h3 className="font-medium text-gray-900">Generation Results</h3>
              </div>
              <div className="p-6">
                <div className="grid grid-cols-4 gap-4">
                  <div className="text-center">
                    <p className="text-2xl font-light text-gray-900">{result.totalCount}</p>
                    <p className="text-sm text-gray-500 mt-1">Total</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-green-600">{result.successCount}</p>
                    <p className="text-sm text-gray-500 mt-1">Success</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-red-600">{result.failedCount}</p>
                    <p className="text-sm text-gray-500 mt-1">Failed</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-light text-blue-600">
                      {(result.timeElapsed / 1000).toFixed(2)}s
                    </p>
                    <p className="text-sm text-gray-500 mt-1">Time</p>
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

