import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Download, AlertCircle, CheckCircle, XCircle, Trash2 } from 'lucide-react'
import type { FileInfo, MergeMode, MergeProgress } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelMerger() {
  const { t } = useTranslation()
  // 状态管理
  const [files, setFiles] = useState<FileInfo[]>([])
  const [mergeMode, setMergeMode] = useState<MergeMode>('vertical')
  const [keepHeader, setKeepHeader] = useState(true)
  const [outputFileName, setOutputFileName] = useState('merged')
  const [progress, setProgress] = useState<MergeProgress>({
    current: 0,
    total: 0,
    currentFileName: '',
    status: 'idle',
    message: ''
  })
  const [logMessages, setLogMessages] = useState<string[]>([])
  const abortControllerRef = useRef<AbortController | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 添加日志
  const addLog = (message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
    const timestamp = new Date().toLocaleTimeString()
    const prefix = {
      info: 'ℹ️',
      success: '✅',
      warning: '⚠️',
      error: '❌'
    }[type]
    setLogMessages(prev => [...prev, `[${timestamp}] ${prefix} ${message}`])
  }

  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFiles = e.target.files
    if (!uploadedFiles || uploadedFiles.length === 0) return

    setLogMessages([])
    addLog(`Reading ${uploadedFiles.length} files...`, 'info')

    const newFiles: FileInfo[] = []

    for (let i = 0; i < uploadedFiles.length; i++) {
      const file = uploadedFiles[i]
      
      try {
        const data = await file.arrayBuffer()
        const workbook = XLSX.read(data, {
          type: 'array',
          cellStyles: true,
          cellDates: true,
        })

        const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
        const range = XLSX.utils.decode_range(firstSheet['!ref'] || 'A1')
        const rowCount = range.e.r - range.s.r + 1
        const colCount = range.e.c - range.s.c + 1

        newFiles.push({
          file,
          name: file.name,
          sheets: workbook.SheetNames,
          rowCount,
          colCount,
          selected: true,
          sheetToMerge: workbook.SheetNames[0]
        })

        addLog(`✓ ${file.name} - ${rowCount} rows × ${colCount} cols, ${workbook.SheetNames.length} sheets`, 'success')
      } catch (error) {
        addLog(`✗ ${file.name} read failed: ${error}`, 'error')
      }
    }

    setFiles(prev => [...prev, ...newFiles])
    addLog(`Successfully read ${newFiles.length} files`, 'success')

    // 清空input，允许重复上传相同文件
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  // 删除文件
  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index))
    addLog(`Removed file: ${files[index].name}`, 'info')
  }

  // 切换文件选中状态
  const toggleFileSelection = (index: number) => {
    setFiles(prev => prev.map((f, i) => 
      i === index ? { ...f, selected: !f.selected } : f
    ))
  }

  // 更新选择的Sheet
  const updateSelectedSheet = (index: number, sheetName: string) => {
    setFiles(prev => prev.map((f, i) => 
      i === index ? { ...f, sheetToMerge: sheetName } : f
    ))
  }

  // 开始合并
  const handleMerge = async () => {
    const selectedFiles = files.filter(f => f.selected)
    
    if (selectedFiles.length < 2) {
      addLog('Please select at least 2 files to merge', 'warning')
      return
    }

    setProgress({
      current: 0,
      total: selectedFiles.length,
      currentFileName: '',
      status: 'processing',
      message: 'Starting merge...'
    })

    abortControllerRef.current = new AbortController()
    setLogMessages([])
    addLog(`Starting merge of ${selectedFiles.length} files, mode: ${getModeLabel(mergeMode)}`, 'info')

    try {
      let mergedWorkbook: XLSX.WorkBook

      switch (mergeMode) {
        case 'vertical':
          mergedWorkbook = await mergeVertical(selectedFiles)
          break
        case 'horizontal':
          mergedWorkbook = await mergeHorizontal(selectedFiles)
          break
        case 'sheets':
          mergedWorkbook = await mergeSheetsToOne(selectedFiles)
          break
        case 'preserve':
          mergedWorkbook = await mergePreserveSheets(selectedFiles)
          break
        default:
          throw new Error('Unknown merge mode')
      }

      // 检查是否取消
      if (abortControllerRef.current?.signal.aborted) {
        addLog('Merge cancelled', 'warning')
        setProgress(prev => ({ ...prev, status: 'idle', message: 'Cancelled' }))
        return
      }

      // 生成文件
      addLog('Generating Excel file...', 'info')
      const wbout = XLSX.write(mergedWorkbook, {
        bookType: 'xlsx',
        type: 'array',
        bookSST: true,
        compression: true
      })

      // 下载
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${outputFileName}.xlsx`
      a.click()
      URL.revokeObjectURL(url)

      setProgress({
        current: selectedFiles.length,
        total: selectedFiles.length,
        currentFileName: '',
        status: 'completed',
        message: 'Merge completed!'
      })

      addLog(`✓ Merge completed! File downloaded: ${outputFileName}.xlsx`, 'success')
    } catch (error) {
      setProgress(prev => ({ ...prev, status: 'error', message: 'Merge failed' }))
      addLog(`✗ Merge failed: ${error}`, 'error')
    }
  }

  // 纵向合并（追加行）
  const mergeVertical = async (selectedFiles: FileInfo[]): Promise<XLSX.WorkBook> => {
    const mergedData: any[][] = []
    let headerRow: any[] | null = null

    for (let i = 0; i < selectedFiles.length; i++) {
      const fileInfo = selectedFiles[i]
      
      if (abortControllerRef.current?.signal.aborted) {
        throw new Error('Operation cancelled')
      }

      setProgress(prev => ({
        ...prev,
        current: i + 1,
        currentFileName: fileInfo.name,
        message: t('ui.common.processingFileWithName').replace('{name}', fileInfo.name)
      }))

      addLog(`Processing file ${i + 1}/${selectedFiles.length}: ${fileInfo.name}`, 'info')

      const data = await fileInfo.file.arrayBuffer()
      const workbook = XLSX.read(data, {
        type: 'array',
        cellStyles: true,
        cellDates: true,
      })

      const sheetName = fileInfo.sheetToMerge || workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (jsonData.length === 0) {
        addLog(`⚠️ Sheet ${sheetName} in ${fileInfo.name} is empty, skipped`, 'warning')
        continue
      }

      // 处理标题行
      if (i === 0) {
        if (keepHeader) {
          headerRow = jsonData[0]
          mergedData.push(headerRow)
          mergedData.push(...jsonData.slice(1))
        } else {
          mergedData.push(...jsonData)
        }
      } else {
        if (keepHeader) {
          mergedData.push(...jsonData.slice(1))
        } else {
          mergedData.push(...jsonData)
        }
      }

      await new Promise(resolve => setTimeout(resolve, 10)) // 让UI有机会更新
    }

    const totalRows = mergedData.length
    addLog(`Vertical merge completed, ${totalRows} rows of data`, 'success')

    const newWorkbook = XLSX.utils.book_new()
    const newWorksheet = XLSX.utils.aoa_to_sheet(mergedData)
    XLSX.utils.book_append_sheet(newWorkbook, newWorksheet, 'Merged')

    return newWorkbook
  }

  // 横向合并（追加列）
  const mergeHorizontal = async (selectedFiles: FileInfo[]): Promise<XLSX.WorkBook> => {
    const allData: any[][][] = []
    let maxRows = 0

    // 读取所有文件数据
    for (let i = 0; i < selectedFiles.length; i++) {
      const fileInfo = selectedFiles[i]
      
      if (abortControllerRef.current?.signal.aborted) {
        throw new Error('Operation cancelled')
      }

      setProgress(prev => ({
        ...prev,
        current: i + 1,
        currentFileName: fileInfo.name,
        message: `Reading ${fileInfo.name}...`
      }))

      const data = await fileInfo.file.arrayBuffer()
      const workbook = XLSX.read(data, { type: 'array' })
      const sheetName = fileInfo.sheetToMerge || workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      allData.push(jsonData)
      maxRows = Math.max(maxRows, jsonData.length)

      await new Promise(resolve => setTimeout(resolve, 10))
    }

    // 横向拼接
    const mergedData: any[][] = []
    for (let row = 0; row < maxRows; row++) {
      const mergedRow: any[] = []
      for (const data of allData) {
        const rowData = data[row] || []
        mergedRow.push(...rowData)
      }
      mergedData.push(mergedRow)
    }

    addLog(`Horizontal merge completed, ${mergedData.length} rows, ${mergedData[0]?.length || 0} columns`, 'success')

    const newWorkbook = XLSX.utils.book_new()
    const newWorksheet = XLSX.utils.aoa_to_sheet(mergedData)
    XLSX.utils.book_append_sheet(newWorkbook, newWorksheet, 'Merged')

    return newWorkbook
  }

  // 多Sheet合并到一个Sheet
  const mergeSheetsToOne = async (selectedFiles: FileInfo[]): Promise<XLSX.WorkBook> => {
    return mergeVertical(selectedFiles) // 与纵向合并逻辑相同
  }

  // 保留各自Sheet（多文件→多Sheet）
  const mergePreserveSheets = async (selectedFiles: FileInfo[]): Promise<XLSX.WorkBook> => {
    const newWorkbook = XLSX.utils.book_new()

    for (let i = 0; i < selectedFiles.length; i++) {
      const fileInfo = selectedFiles[i]
      
      if (abortControllerRef.current?.signal.aborted) {
        throw new Error('Operation cancelled')
      }

      setProgress(prev => ({
        ...prev,
        current: i + 1,
        currentFileName: fileInfo.name,
        message: t('ui.common.processingFileWithName').replace('{name}', fileInfo.name)
      }))

      const data = await fileInfo.file.arrayBuffer()
      const workbook = XLSX.read(data, {
        type: 'array',
        cellStyles: true,
        cellDates: true,
      })

      const sheetName = fileInfo.sheetToMerge || workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      
      // 生成唯一的Sheet名称
      const uniqueSheetName = `${fileInfo.name.replace(/\.[^.]+$/, '')}_${sheetName}`.substring(0, 31)
      
      XLSX.utils.book_append_sheet(newWorkbook, worksheet, uniqueSheetName)
      addLog(`Added sheet: ${uniqueSheetName}`, 'info')

      await new Promise(resolve => setTimeout(resolve, 10))
    }

    addLog(`Preserve sheets merge completed, ${newWorkbook.SheetNames.length} sheets`, 'success')

    return newWorkbook
  }

  // 取消操作
  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      addLog('Cancelling operation...', 'warning')
    }
  }

  // 获取模式标签
  const getModeLabel = (mode: MergeMode): string => {
    const labels = {
      vertical: 'Vertical Merge (Append Rows)',
      horizontal: 'Horizontal Merge (Append Columns)',
      sheets: 'Merge Multiple Sheets into One',
      preserve: 'Preserve Individual Sheets'
    }
    return labels[mode]
  }

  const selectedCount = files.filter(f => f.selected).length

  return (
    <div className="space-y-8">
      {/* 上传区域 */}
      <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-black transition-colors">
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          multiple
          onChange={handleFileUpload}
          className="hidden"
          id="file-upload"
        />
        <label htmlFor="file-upload" className="cursor-pointer">
          <Upload className="mx-auto mb-4 text-gray-400" size={48} strokeWidth={1.5} />
          <p className="text-lg font-medium mb-2">{t('ui.common.clickToUpload')} Excel files</p>
          <p className="text-sm text-gray-500">Support .xlsx and .xls formats, can upload multiple files</p>
        </label>
      </div>

      {/* 文件列表 */}
      {files.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Uploaded Files ({files.length})</h3>
            <button
              onClick={() => {
                setFiles([])
                setLogMessages([])
              }}
              className="text-sm text-gray-500 hover:text-black transition-colors flex items-center space-x-1"
            >
              <Trash2 size={14} />
              <span>Clear All</span>
            </button>
          </div>

          <div className="space-y-2">
            {files.map((fileInfo, index) => (
              <div
                key={index}
                className={`border rounded-lg p-4 ${
                  fileInfo.selected ? 'border-black bg-gray-50' : 'border-gray-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start space-x-3 flex-1">
                    <input
                      type="checkbox"
                      checked={fileInfo.selected}
                      onChange={() => toggleFileSelection(index)}
                      className="mt-1"
                    />
                    <div className="flex-1">
                      <p className="font-medium">{fileInfo.name}</p>
                      <p className="text-sm text-gray-600 mt-1">
                        {fileInfo.rowCount} rows × {fileInfo.colCount} cols | {fileInfo.sheets.length} sheets
                      </p>
                      {fileInfo.sheets.length > 1 && (
                        <div className="mt-2">
                          <label className="text-xs text-gray-600 block mb-1">Select Sheet:</label>
                          <select
                            value={fileInfo.sheetToMerge}
                            onChange={(e) => updateSelectedSheet(index, e.target.value)}
                            className="text-sm border border-gray-300 rounded px-2 py-1"
                          >
                            {fileInfo.sheets.map(sheet => (
                              <option key={sheet} value={sheet}>{sheet}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => removeFile(index)}
                    className="text-gray-400 hover:text-red-600 transition-colors"
                  >
                    <XCircle size={20} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 合并配置 */}
      {files.length >= 2 && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <h3 className="text-lg font-bold">Merge Settings</h3>

          {/* 合并模式 */}
          <div>
            <label className="block text-sm font-medium mb-2">Merge Mode</label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {(['vertical', 'horizontal', 'sheets', 'preserve'] as MergeMode[]).map(mode => (
                <label
                  key={mode}
                  className={`border rounded-lg p-3 cursor-pointer transition-all ${
                    mergeMode === mode
                      ? 'border-black bg-black text-white'
                      : 'border-gray-200 hover:border-gray-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="mergeMode"
                    value={mode}
                    checked={mergeMode === mode}
                    onChange={(e) => setMergeMode(e.target.value as MergeMode)}
                    className="hidden"
                  />
                  <div className="font-medium text-sm">{getModeLabel(mode)}</div>
                </label>
              ))}
            </div>
          </div>

          {/* 保留标题行 */}
          {(mergeMode === 'vertical' || mergeMode === 'sheets') && (
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="keepHeader"
                checked={keepHeader}
                onChange={(e) => setKeepHeader(e.target.checked)}
                className="rounded"
              />
              <label htmlFor="keepHeader" className="text-sm">
                Keep Header Row (only keep first file's header row)
              </label>
            </div>
          )}

          {/* 输出文件名 */}
          <div>
            <label htmlFor="outputFileName" className="block text-sm font-medium mb-2">
              {t('ui.common.outputFileName')}
            </label>
            <input
              type="text"
              id="outputFileName"
              value={outputFileName}
              onChange={(e) => setOutputFileName(e.target.value)}
              placeholder="merged"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-black focus:border-transparent"
            />
            <p className="text-xs text-gray-500 mt-1">{t('ui.common.noNeedExtension')}</p>
          </div>

          {/* 操作按钮 */}
          <div className="flex space-x-3 pt-2">
            <button
              onClick={handleMerge}
              disabled={selectedCount < 2 || progress.status === 'processing'}
              className="flex-1 flex items-center justify-center space-x-2 bg-black text-white px-6 py-3 rounded-lg hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Download size={20} strokeWidth={1.5} />
              <span>{t('ui.common.startMerge')} ({selectedCount}{t('ui.common.files')})</span>
            </button>

            {progress.status === 'processing' && (
              <button
                onClick={handleCancel}
                className="px-6 py-3 border border-gray-300 rounded-lg hover:border-red-600 hover:text-red-600 transition-colors"
              >
                {t('ui.common.cancel')}
              </button>
            )}
          </div>
        </div>
      )}

      {/* 进度显示 */}
      {progress.status !== 'idle' && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold">Processing Progress</h3>
            <div className="flex items-center space-x-2">
              {progress.status === 'processing' && (
                <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
              )}
              {progress.status === 'completed' && <CheckCircle size={20} className="text-green-600" />}
              {progress.status === 'error' && <AlertCircle size={20} className="text-red-600" />}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span>{progress.message}</span>
              <span>{progress.current} / {progress.total}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
              <div
                className="bg-black h-full transition-all duration-300"
                style={{ width: `${(progress.current / progress.total) * 100}%` }}
              />
            </div>
            {progress.currentFileName && (
              <p className="text-xs text-gray-600">Processing: {progress.currentFileName}</p>
            )}
          </div>
        </div>
      )}

      {/* 处理日志 */}
      {logMessages.length > 0 && (
        <div className="border border-gray-200 rounded-lg p-6 space-y-3">
          <h3 className="text-lg font-bold">Processing Log</h3>
          <div className="bg-gray-50 rounded-lg p-4 max-h-64 overflow-y-auto font-mono text-xs space-y-1">
            {logMessages.map((msg, index) => (
              <div key={index} className="text-gray-700">{msg}</div>
            ))}
          </div>
        </div>
      )}

      {/* 使用说明 */}
      <div className="border border-gray-200 rounded-lg p-6 space-y-3">
        <h3 className="text-lg font-bold">{t('ui.common.instructionsTitle')}</h3>
        <div className="text-sm text-gray-700 space-y-2">
          <p><strong>Vertical Merge:</strong> Append rows from multiple files sequentially to generate one file with all rows</p>
          <p><strong>Horizontal Merge:</strong> Concatenate columns from multiple files sequentially to generate one file with all columns</p>
          <p><strong>Merge Multiple Sheets:</strong> Merge selected multiple sheets into one sheet</p>
          <p><strong>Preserve Sheets:</strong> Keep all sheets from multiple files in one file</p>
          <p className="text-xs text-gray-500 mt-3">
            ⚠️ {t('ui.common.allProcessingDoneLocally')}
          </p>
        </div>
      </div>
    </div>
  )
}


