import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import JSZip from 'jszip'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

interface SplitConfig {
  rowsPerFile: number
  keepHeader: boolean
  downloadAsZip: boolean
  skipEmptyRows: boolean
  validateData: boolean
}

const ExcelSplitter = () => {
  const { success, error, warning } = useNotification()
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [config, setConfig] = useState<SplitConfig>({
    rowsPerFile: 100,
    keepHeader: true,
    downloadAsZip: true,
    skipEmptyRows: false,
    validateData: true,
  })
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState<{
    current: number
    total: number
    message: string
  } | null>(null)
  const [result, setResult] = useState<{
    totalRows: number
    filesGenerated: number
  } | null>(null)
  const [fileInfo, setFileInfo] = useState<{
    totalRows: number
    fileSizeMB: number
    sheetNames: string[]
  } | null>(null)
  const [selectedSheet, setSelectedSheet] = useState<string>('')
  const [isCancelling, setIsCancelling] = useState(false)
  const [splitLog, setSplitLog] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const processingRef = useRef<boolean>(false)

  // 计算预计生成的文件数
  const calculateEstimatedFiles = (): number => {
    if (!fileInfo || config.rowsPerFile <= 0) return 0
    // 根据是否保留标题重新计算数据行数
    const dataRows = config.keepHeader && fileInfo.totalRows > 0 
      ? fileInfo.totalRows - 1 
      : fileInfo.totalRows
    return Math.ceil(dataRows / config.rowsPerFile)
  }

  // 获取当前数据行数（用于显示）
  const getDataRows = (): number => {
    if (!fileInfo) return 0
    return config.keepHeader && fileInfo.totalRows > 0 
      ? fileInfo.totalRows - 1 
      : fileInfo.totalRows
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (selectedFile) {
      // 验证文件类型
      const validTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'text/csv'
      ]
      
      if (!validTypes.includes(selectedFile.type) && 
          !selectedFile.name.match(/\.(xlsx|xls|csv)$/i)) {
        error(t('ui.common.fileTypeError'), 'Please select a valid Excel file (.xlsx, .xls or .csv)')
        return
      }
      
      setFile(selectedFile)
      setResult(null)
      
      // 预读取文件信息
      try {
        const fileSizeMB = selectedFile.size / 1024 / 1024
        
        // 大文件警告
        if (fileSizeMB > 50) {
          const confirm = window.confirm(
            t('ui.common.fileSizeWarning').replace('{size}', fileSizeMB.toFixed(2))
          )
          if (!confirm) {
            setFile(null)
            return
          }
        }
        
        const arrayBuffer = await selectedFile.arrayBuffer()
        const workbook = XLSX.read(arrayBuffer, { type: 'array' })
        const sheetNames = workbook.SheetNames
        const firstSheetName = sheetNames[0]
        setSelectedSheet(firstSheetName)
        
        const worksheet = workbook.Sheets[firstSheetName]
        const data: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { 
          header: 1,
          defval: '' 
        })
        
        const totalRows = data.length
        
        setFileInfo({ totalRows, fileSizeMB, sheetNames })
      } catch (err) {
        console.error(t('ui.common.readingFileInfoFailed'), err)
        error(t('ui.common.fileReadFailed'), 'Please ensure the file format is correct and not corrupted')
        setFile(null)
        setFileInfo(null)
      }
    }
  }

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) {
      setFile(droppedFile)
      setResult(null)
      
      // 预读取文件信息
      try {
        const fileSizeMB = droppedFile.size / 1024 / 1024
        
        if (fileSizeMB > 50) {
          const confirm = window.confirm(
            t('ui.common.fileSizeWarning').replace('{size}', fileSizeMB.toFixed(2))
          )
          if (!confirm) {
            setFile(null)
            return
          }
        }
        
        const arrayBuffer = await droppedFile.arrayBuffer()
        const workbook = XLSX.read(arrayBuffer, { type: 'array' })
        const sheetNames = workbook.SheetNames
        const firstSheetName = sheetNames[0]
        setSelectedSheet(firstSheetName)
        
        const worksheet = workbook.Sheets[firstSheetName]
        const data: unknown[][] = XLSX.utils.sheet_to_json(worksheet, { 
          header: 1,
          defval: '' 
        })
        
        const totalRows = data.length
        
        setFileInfo({ totalRows, fileSizeMB, sheetNames })
      } catch (err) {
        console.error(t('ui.common.readingFileInfoFailed'), err)
        error(t('ui.common.fileReadFailed'), 'Please ensure the file format is correct and not corrupted')
        setFile(null)
        setFileInfo(null)
      }
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  // 检查行是否为空
  const isEmptyRow = (row: unknown[]): boolean => {
    return row.every(cell => {
      if (cell === null || cell === undefined || cell === '') return true
      const str = String(cell).trim()
      return str === '' || str === '\u0000'
    })
  }

  // 数据验证
  const validateRowData = (row: unknown[], rowIndex: number): string[] => {
    const warnings: string[] = []
    
    row.forEach((cell, colIndex) => {
      if (cell === null || cell === undefined) return
      
      const cellStr = String(cell)
      
      // 检测可疑的科学计数法
      if (cellStr.includes('E+') || cellStr.includes('e+')) {
        warnings.push(`Row ${rowIndex + 1} Column ${colIndex + 1}: Scientific notation detected "${cellStr}"`)
      }
      
      // 检测超长数字（可能是手机号但未处理）
      if (/^\d{11,}$/.test(cellStr) && !cellStr.startsWith("'")) {
        warnings.push(`Row ${rowIndex + 1} Column ${colIndex + 1}: Long number detected "${cellStr}", may need text format`)
      }
    })
    
    return warnings
  }

  // 取消操作
  const cancelSplit = () => {
    setIsCancelling(true)
    processingRef.current = false
  }

  const splitExcel = async () => {
    if (!file) {
      error(t('ui.common.operationError'), t('ui.common.pleaseSelectFile'))
      return
    }

    if (config.rowsPerFile <= 0) {
      error(t('ui.common.configError'), 'Rows per file must be greater than 0')
      return
    }

    setProcessing(true)
    processingRef.current = true
    setIsCancelling(false)
    setResult(null)
    setSplitLog([])
    setProgress({ current: 0, total: 100, message: t('ui.common.readingFile') })
    
    const logMessages: string[] = []
    const addLog = (msg: string) => {
      logMessages.push(`[${new Date().toLocaleTimeString()}] ${msg}`)
      setSplitLog([...logMessages])
    }
    
    addLog(t('ui.common.processing'))

    try {
      // 读取文件（保留更多原始信息）
      const arrayBuffer = await file.arrayBuffer()
      setProgress({ current: 10, total: 100, message: t('ui.common.parsingExcel') })
      const workbook = XLSX.read(arrayBuffer, { 
        type: 'array',
        cellStyles: true,    // 尝试读取样式信息
        cellDates: true,     // 保留日期格式
        cellFormula: true,   // 保留公式
        cellNF: true,        // 保留数字格式
        cellText: false,     // 不使用格式化文本
        raw: true,           // 保留原始数据
        dense: false,        // 使用稀疏结构
      })
      
      // 获取选中的工作表
      const sheetName = selectedSheet || workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]
      
      if (!worksheet) {
        throw new Error(`Worksheet "${sheetName}" does not exist`)
      }
      
      setProgress({ current: 20, total: 100, message: t('ui.common.extractingData') })
      
      // 保存原始工作表的属性
      const originalColWidths = worksheet['!cols'] || []
      const originalRowHeights = worksheet['!rows'] || []
      const originalMerges = worksheet['!merges'] || []
      
      // 获取工作表范围
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
      
      // 手动提取数据，保留原始单元格信息
      const data: unknown[][] = []
      for (let R = range.s.r; R <= range.e.r; ++R) {
        const row: unknown[] = []
        for (let C = range.s.c; C <= range.e.c; ++C) {
          const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
          const cell = worksheet[cellAddress]
          
          if (!cell) {
            row.push('')
            continue
          }
          
          // 保留原始值和格式信息
          let cellValue: any
          let cellFormat: any = {}
          
          if (cell.t === 'n') {
            // 数字类型：检查格式
            const numStr = cell.w || String(cell.v)
            
            // 手机号、身份证等长数字
            if (cell.v > 1e15 || (numStr.length > 10 && numStr[0] === '1')) {
              cellValue = "'" + numStr
              cellFormat.numFmt = '@' // 文本格式
            }
            // 带前导零的数字（邮编、工号等）
            else if (numStr.match(/^0+\d/)) {
              cellValue = "'" + numStr
              cellFormat.numFmt = '@'
            }
            // 货币格式
            else if (cell.z && (cell.z.includes('¥') || cell.z.includes('$') || cell.z.includes('€'))) {
              cellValue = cell.v
              cellFormat.numFmt = cell.z
            }
            // 百分比格式
            else if (cell.z && cell.z.includes('%')) {
              cellValue = cell.v
              cellFormat.numFmt = cell.z
            }
            // 普通数字
            else {
              cellValue = cell.v
              if (cell.z) cellFormat.numFmt = cell.z
            }
          } else if (cell.t === 's') {
            // 文本类型：保留原始文本和超链接
            cellValue = cell.v
            // 保留超链接
            if (cell.l) {
              cellFormat.hyperlink = cell.l.Target || cell.l
            }
          } else if (cell.t === 'd') {
            // 日期类型
            cellValue = cell.w || cell.v
            if (cell.z) cellFormat.numFmt = cell.z
          } else if (cell.t === 'b') {
            // 布尔类型
            cellValue = cell.v
          } else if (cell.t === 'e') {
            // 错误类型：保留错误值
            cellValue = cell.w || cell.v || '#ERROR'
          } else if (cell.f) {
            // 公式：保留计算结果
            cellValue = cell.v !== undefined ? cell.v : cell.w || ''
          } else {
            // 其他类型
            cellValue = cell.v || ''
          }
          
          row.push(cellValue)
        }
        data.push(row)
      }

      if (data.length === 0) {
        error(t('ui.common.error'), 'Excel file contains no data')
        setProcessing(false)
        return
      }
      
      addLog(t('ui.common.originalData').replace('{rows}', String(data.length)))

      // 提取标题行（如果需要）
      let headerRow: unknown[] = []
      let dataRows: unknown[][] = []
      
      if (config.keepHeader && data.length > 0) {
        headerRow = data[0]
        dataRows = data.slice(1)
        addLog(t('ui.common.headerRowExtracted').replace('{cols}', String(headerRow.length)))
      } else {
        dataRows = data
      }
      
      // 处理空行
      const originalDataRowsCount = dataRows.length
      if (config.skipEmptyRows) {
        dataRows = dataRows.filter((row, index) => {
          const isEmpty = isEmptyRow(row)
          if (isEmpty) {
            addLog(t('ui.common.skipEmptyRow').replace('{row}', String(index + (config.keepHeader ? 2 : 1))))
          }
          return !isEmpty
        })
        addLog(t('ui.common.emptyRowFiltered')
          .replace('{original}', String(originalDataRowsCount))
          .replace('{filtered}', String(dataRows.length))
          .replace('{removed}', String(originalDataRowsCount - dataRows.length)))
      }
      
      // 数据验证
      if (config.validateData && dataRows.length > 0) {
        addLog(t('ui.common.startDataValidation'))
        const allWarnings: string[] = []
        const sampleSize = Math.min(100, dataRows.length) // 只验证前100行避免太慢
        
        for (let i = 0; i < sampleSize; i++) {
          const warnings = validateRowData(dataRows[i], i)
          allWarnings.push(...warnings)
          
          if (allWarnings.length > 10) break // 最多显示10个警告
        }
        
        if (allWarnings.length > 0) {
          addLog(t('ui.common.dataValidationWarnings').replace('{count}', String(allWarnings.length)))
          allWarnings.slice(0, 5).forEach(w => addLog(`  - ${w}`))
          
          const issuesText = allWarnings.slice(0, 3).join('\n') +
            (allWarnings.length > 3 ? '\n' + t('ui.common.andMore').replace('{count}', String(allWarnings.length - 3)) : '')
          const confirmContinue = window.confirm(
            t('ui.common.dataValidationIssues')
              .replace('{count}', String(allWarnings.length))
              .replace('{issues}', issuesText)
          )
          
          if (!confirmContinue) {
            setProcessing(false)
            setProgress(null)
            addLog(t('ui.common.userCancelled'))
            return
          }
          addLog(t('ui.common.userContinued'))
        } else {
          addLog(t('ui.common.dataValidationPassed'))
        }
      }

      const totalDataRows = dataRows.length
      const filesCount = Math.ceil(totalDataRows / config.rowsPerFile)
      
      // 警告：拆分文件过多
      if (filesCount > 100) {
        const confirm = window.confirm(
          t('ui.common.tooManyFilesWarning').replace('{count}', String(filesCount))
        )
        if (!confirm) {
          setProcessing(false)
          setProgress(null)
          return
        }
      }

      // 如果选择打包下载，创建ZIP对象
      const zip = config.downloadAsZip ? new JSZip() : null
      
      console.log(t('ui.common.downloadMode'), config.downloadAsZip ? t('ui.common.zipPackageDownload') : t('ui.common.separateDownload'))
      console.log(t('ui.common.fileCount'), filesCount)
      
      setProgress({ current: 30, total: 100, message: t('ui.common.splittingData').replace('{current}', '0').replace('{total}', String(filesCount)) })

      addLog(t('ui.common.preparingToGenerate').replace('{count}', String(filesCount)))

      // 分割并生成多个文件
      for (let i = 0; i < filesCount; i++) {
        // 检查是否取消
        if (isCancelling || !processingRef.current) {
          addLog(`⚠️ ${t('ui.common.operationCancelled')}`)
          warning(t('ui.common.operationCancelled'), t('ui.common.operationCancelledByUser'))
          return
        }
        
        // 更新进度
        const progressPercent = 30 + Math.floor((i / filesCount) * 60)
        setProgress({ 
          current: progressPercent, 
          total: 100, 
          message: t('ui.common.processingFileNumber').replace('{current}', String(i + 1)).replace('{total}', String(filesCount)) 
        })
        
        addLog(t('ui.common.processingFile')
          .replace('{current}', String(i + 1))
          .replace('{total}', String(filesCount)))
        const startIdx = i * config.rowsPerFile
        const endIdx = Math.min((i + 1) * config.rowsPerFile, totalDataRows)
        const chunkData = dataRows.slice(startIdx, endIdx)

        // 创建新的工作簿
        const newWorkbook = XLSX.utils.book_new()
        
        // 如果需要保留标题，将标题行添加到数据前面
        const sheetData = config.keepHeader 
          ? [headerRow, ...chunkData]
          : chunkData

        // 创建工作表，使用选项保留数据格式
        const newWorksheet = XLSX.utils.aoa_to_sheet(sheetData, {
          cellDates: true,
          dateNF: 'yyyy-mm-dd'
        })
        
        // 遍历单元格，处理特殊格式
        const newRange = XLSX.utils.decode_range(newWorksheet['!ref'] || 'A1')
        for (let R = newRange.s.r; R <= newRange.e.r; ++R) {
          for (let C = newRange.s.c; C <= newRange.e.c; ++C) {
            const cellAddress = XLSX.utils.encode_cell({ r: R, c: C })
            const cell = newWorksheet[cellAddress]
            
            if (cell && cell.v != null) {
              const val = String(cell.v)
              
              // 处理以单引号开头的文本（手机号等）
              if (val.startsWith("'")) {
                cell.t = 's' // 强制为文本类型
                cell.v = val.substring(1) // 移除前导单引号
                cell.w = val.substring(1)
              }
              // 处理长数字（可能是手机号、身份证等）
              else if (cell.t === 'n' && val.length > 10) {
                cell.t = 's' // 转换为文本类型
                cell.v = val
                cell.w = val
              }
            }
          }
        }
        
        // 尽可能保留原始格式
        try {
          // 保留列宽
          if (originalColWidths.length > 0) {
            newWorksheet['!cols'] = originalColWidths
          }
          
          // 保留行高（需要调整索引）
          if (originalRowHeights.length > 0) {
            const startRow = config.keepHeader ? startIdx : startIdx + 1
            const relevantRowHeights = originalRowHeights.slice(startRow, startRow + sheetData.length)
            if (relevantRowHeights.length > 0) {
              newWorksheet['!rows'] = relevantRowHeights
            }
          }
          
          // 保留合并单元格信息（需要调整行号）
          if (originalMerges.length > 0) {
            const offset = config.keepHeader ? startIdx - 1 : startIdx
            const relevantMerges = originalMerges
              .filter((merge: any) => {
                return merge.s.r >= (config.keepHeader ? 1 : 0) + startIdx && 
                       merge.e.r < (config.keepHeader ? 1 : 0) + endIdx
              })
              .map((merge: any) => ({
                s: { r: merge.s.r - offset, c: merge.s.c },
                e: { r: merge.e.r - offset, c: merge.e.c }
              }))
            
            if (relevantMerges.length > 0) {
              newWorksheet['!merges'] = relevantMerges
            }
          }
        } catch (e) {
          console.warn(t('ui.common.someFormatInfoCannotBePreserved'), e)
        }
        
        // 添加工作表到工作簿
        XLSX.utils.book_append_sheet(newWorkbook, newWorksheet, sheetName)

        // 生成文件名
        const originalName = file.name.replace(/\.[^/.]+$/, '')
        const fileName = `${originalName}_part${i + 1}_of_${filesCount}.xlsx`

        if (config.downloadAsZip && zip) {
          // 打包模式：将文件添加到ZIP
          const excelBuffer = XLSX.write(newWorkbook, { 
            bookType: 'xlsx', 
            type: 'array',
            cellDates: true,
            bookSST: true,  // 使用共享字符串表，更好地处理文本
            compression: true
          })
          zip.file(fileName, excelBuffer)
        } else {
          // 单独下载模式：直接下载文件
          XLSX.writeFile(newWorkbook, fileName)
          
          // 添加小延迟以避免浏览器阻止多个下载
          if (i < filesCount - 1) {
            await new Promise(resolve => setTimeout(resolve, 300))
          }
        }
      }

      // 如果是打包模式，生成并下载ZIP文件
      if (config.downloadAsZip && zip) {
        console.log('开始生成ZIP文件...')
        setProgress({ current: 90, total: 100, message: t('ui.common.generatingZip') })
        
        const zipBlob = await zip.generateAsync({ 
          type: 'blob',
          compression: 'DEFLATE',
          compressionOptions: { level: 6 }
        }, (metadata) => {
          // ZIP生成进度回调
          const percent = 90 + Math.floor(metadata.percent / 10)
          setProgress({ 
            current: percent, 
            total: 100, 
            message: `正在压缩... ${metadata.percent.toFixed(0)}%` 
          })
        })
        
        console.log('ZIP文件大小:', (zipBlob.size / 1024 / 1024).toFixed(2), 'MB')
        
        setProgress({ current: 95, total: 100, message: '正在下载文件...' })
        
        // 创建下载链接
        const url = URL.createObjectURL(zipBlob)
        const link = document.createElement('a')
        link.href = url
        const originalName = file.name.replace(/\.[^/.]+$/, '')
        const zipFileName = `${originalName}_拆分文件_${filesCount}个.zip`
        link.download = zipFileName
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        
        console.log('ZIP文件已下载:', zipFileName)
      }
      
      setProgress({ current: 100, total: 100, message: '完成！' })
      
      addLog(`✓ 拆分完成！`)
      addLog(`  - 原始数据: ${totalDataRows} 行`)
      addLog(`  - 生成文件: ${filesCount} 个`)
      addLog(`  - 每文件行数: ${config.rowsPerFile}`)
      if (config.skipEmptyRows) {
        addLog(`  - 已跳过空行`)
      }
      if (config.downloadAsZip) {
        addLog(`  - 已打包为ZIP`)
      }

      setResult({
        totalRows: totalDataRows,
        filesGenerated: filesCount,
      })
    } catch (err) {
      console.error('处理文件时出错:', err)
      const errorMsg = err instanceof Error ? err.message : '未知错误'
      addLog(`❌ 错误: ${errorMsg}`)
      error('处理文件时出错', `${errorMsg}\n\n请确保：\n1. 文件格式正确\n2. 文件未损坏\n3. 文件未被密码保护`)
    } finally {
      setProcessing(false)
      processingRef.current = false
      setIsCancelling(false)
      // 延迟清除进度，让用户看到完成状态
      setTimeout(() => setProgress(null), 2000)
    }
  }

  const resetForm = () => {
    setFile(null)
    setResult(null)
    setFileInfo(null)
    setProgress(null)
    setSelectedSheet('')
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8">
        {/* 文件上传区域 */}
        <div className="mb-8">
          <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-4">
            📁 {t('ui.common.selectFile')}
          </label>
          
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            className="border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl p-8 text-center hover:border-primary-500 dark:hover:border-primary-400 transition-colors cursor-pointer bg-gray-50 dark:bg-gray-700/50"
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            
            {file ? (
              <div className="space-y-2">
                <div className="text-5xl">✅</div>
                <p className="text-lg font-medium text-gray-700 dark:text-gray-200">
                  {file.name}
                </p>
                <div className="text-sm space-y-1">
                  <p className="text-gray-600 dark:text-gray-400">
                    {t('ui.common.fileSize')}: <span className="font-medium">{(file.size / 1024).toFixed(2)} KB</span>
                  </p>
                  {fileInfo && (
                    <>
                      <p className="text-gray-600 dark:text-gray-400">
                        {t('ui.common.totalRows')}: <span className="font-medium text-primary-600 dark:text-primary-400">{fileInfo.totalRows}</span> {t('ui.common.lines')}
                      </p>
                      {fileInfo.sheetNames.length > 1 && (
                        <p className="text-amber-600 dark:text-amber-400">
                          ⚠️ 检测到 {fileInfo.sheetNames.length} 个工作表
                        </p>
                      )}
                    </>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    resetForm()
                  }}
                  className="mt-2 text-sm text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300"
                >
                  {t('ui.common.reset')}
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-5xl">📤</div>
                <p className="text-lg font-medium text-gray-700 dark:text-gray-200">
                  {t('ui.common.clickToUpload')}
                </p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  支持 .xlsx, .xls, .csv 格式
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 多工作表选择 */}
        {fileInfo && fileInfo.sheetNames.length > 1 && (
          <div className="mb-6">
            <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">
              📑 Select Worksheet to Split
            </label>
            <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
              <select
                value={selectedSheet}
                onChange={(e) => setSelectedSheet(e.target.value)}
                className="w-full px-4 py-3 border border-amber-300 dark:border-amber-600 rounded-lg focus:ring-2 focus:ring-amber-500 focus:border-transparent dark:bg-gray-800 dark:text-white transition-all"
              >
                {fileInfo.sheetNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                ℹ️ 当前仅支持拆分单个工作表，多表拆分功能开发中
              </p>
            </div>
          </div>
        )}

        {/* 配置选项 */}
        <div className="mb-8 space-y-6">
          <div>
            <label className="block text-lg font-semibold text-gray-700 dark:text-gray-200 mb-3">
              ⚙️ Split Configuration
            </label>
            
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-6 space-y-4">
              {/* 每个文件的行数 */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  {t('ui.common.rowsPerFile')}
                </label>
                <input
                  type="number"
                  min="1"
                  value={config.rowsPerFile}
                  onChange={(e) =>
                    setConfig({ ...config, rowsPerFile: parseInt(e.target.value) || 1 })
                  }
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-800 dark:text-white transition-all"
                  placeholder={t('ui.common.exampleRows')}
                />
                <div className="mt-2 flex items-start justify-between text-xs">
                  <p className="text-gray-500 dark:text-gray-400">
                    {config.keepHeader ? '（不包含标题行）' : ''}
                  </p>
                  {fileInfo && calculateEstimatedFiles() > 0 && (
                    <div className="flex flex-col sm:flex-row sm:items-center sm:space-x-2 space-y-1 sm:space-y-0">
                      <span className="text-gray-600 dark:text-gray-400 text-xs">
                        总行数: <span className="font-semibold">{fileInfo.totalRows}</span>
                        {config.keepHeader && <> (数据行: <span className="font-semibold">{getDataRows()}</span>)</>}
                      </span>
                      <span className="hidden sm:inline text-gray-400">→</span>
                      <span className="inline-flex items-center px-3 py-1 bg-primary-50 dark:bg-primary-900/20 border border-primary-200 dark:border-primary-800 rounded-full text-primary-700 dark:text-primary-300 font-semibold">
                        📊 预计生成 <span className="text-lg mx-1">{calculateEstimatedFiles()}</span> 个文件
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* 保留标题选项 */}
              <div className="flex items-start space-x-3">
                <input
                  id="keepHeader"
                  type="checkbox"
                  checked={config.keepHeader}
                  onChange={(e) =>
                    setConfig({ ...config, keepHeader: e.target.checked })
                  }
                  className="mt-1 w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <div className="flex-1">
                  <label
                    htmlFor="keepHeader"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                  >
                    {t('ui.common.keepHeader')}
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    如果Excel表中的数据第一行为标题，勾选此选项，工具将会自动给每一个新Excel文件带上标题行
                  </p>
                </div>
              </div>

              {/* 空行处理选项 */}
              <div className="flex items-start space-x-3">
                <input
                  id="skipEmptyRows"
                  type="checkbox"
                  checked={config.skipEmptyRows}
                  onChange={(e) =>
                    setConfig({ ...config, skipEmptyRows: e.target.checked })
                  }
                  className="mt-1 w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <div className="flex-1">
                  <label
                    htmlFor="skipEmptyRows"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                  >
                    {t('ui.common.skipEmptyRows')}
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    自动过滤掉完全为空的数据行（推荐开启）
                  </p>
                </div>
              </div>

              {/* 数据验证选项 */}
              <div className="flex items-start space-x-3">
                <input
                  id="validateData"
                  type="checkbox"
                  checked={config.validateData}
                  onChange={(e) =>
                    setConfig({ ...config, validateData: e.target.checked })
                  }
                  className="mt-1 w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <div className="flex-1">
                  <label
                    htmlFor="validateData"
                    className="text-sm font-medium text-gray-700 dark:text-gray-300 cursor-pointer"
                  >
                    {t('ui.common.validateData')}
                  </label>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    检测手机号、长数字等可能的格式问题（推荐开启）
                  </p>
                </div>
              </div>

              {/* 打包下载选项 */}
              <div className="flex items-start space-x-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                <input
                  id="downloadAsZip"
                  type="checkbox"
                  checked={config.downloadAsZip}
                  onChange={(e) =>
                    setConfig({ ...config, downloadAsZip: e.target.checked })
                  }
                  className="mt-1 w-5 h-5 text-primary-600 border-gray-300 rounded focus:ring-primary-500 dark:border-gray-600 dark:bg-gray-700"
                />
                <div className="flex-1">
                  <label
                    htmlFor="downloadAsZip"
                    className="text-sm font-semibold text-green-800 dark:text-green-300 cursor-pointer flex items-center"
                  >
                    <span className="text-lg mr-2">📦</span>
                    {t('ui.common.downloadAsZip')} (Recommended)
                  </label>
                  <p className="text-xs text-green-700 dark:text-green-400 mt-1">
                    ✅ 将所有拆分后的文件打包成一个ZIP文件下载，避免浏览器多次下载提示
                  </p>
                  <p className="text-xs text-green-600 dark:text-green-500 mt-1">
                    ❌ 取消勾选将依次下载每个文件（文件多时不推荐）
                  </p>
                </div>
              </div>

              {/* 数据兼容性说明 */}
              <div className="mt-4 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg">
                <div className="flex items-start space-x-2">
                  <span className="text-lg">✅</span>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-green-800 dark:text-green-300 mb-1">
                      数据兼容性增强
                    </p>
                    <div className="text-xs text-green-700 dark:text-green-400 space-y-1">
                      <p>📱 手机号、身份证号等长数字 - 完整保留，不会变成科学计数法</p>
                      <p>📝 多行文本和换行符 - 完整保留，不会丢失</p>
                      <p>📊 长文本内容 - 无字数限制，完整保留</p>
                      <p>📅 日期、时间格式 - 保持原格式</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* 格式说明 */}
              <div className="mt-2 p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg">
                <div className="flex items-start space-x-2">
                  <span className="text-lg">ℹ️</span>
                  <div className="flex-1">
                    <p className="text-xs font-medium text-blue-800 dark:text-blue-300 mb-1">
                      格式保留说明
                    </p>
                    <div className="text-xs text-blue-700 dark:text-blue-400 space-y-1">
                      <p>✅ 可保留：数据内容、列宽、行高、合并单元格</p>
                      <p>❌ 不保留：单元格颜色、字体样式、边框、图表、图片</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="space-y-4">
          <div className="flex gap-3">
            <button
              onClick={splitExcel}
              disabled={!file || processing}
              className="flex-1 bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-600 hover:to-primary-700 text-white font-semibold py-4 px-6 rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg hover:shadow-xl transform hover:-translate-y-0.5"
            >
              {processing ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  {t('ui.common.processing')}
                </span>
              ) : (
                `🚀 ${t('ui.common.start')}`
              )}
            </button>
            
            {processing && (
              <button
                onClick={cancelSplit}
                disabled={isCancelling}
                className="px-6 py-4 bg-red-500 hover:bg-red-600 text-white font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg"
              >
                {isCancelling ? t('ui.common.processing') : `⏹ ${t('ui.common.cancel')}`}
              </button>
            )}
          </div>

          {/* 进度条 */}
          {progress && (
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {progress.message}
                </span>
                <span className="text-sm font-semibold text-primary-600 dark:text-primary-400">
                  {progress.current}%
                </span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-600 rounded-full h-3 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary-500 to-primary-600 rounded-full transition-all duration-300 ease-out"
                  style={{ width: `${progress.current}%` }}
                >
                  <div className="w-full h-full bg-white/20 animate-pulse"></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 处理日志 */}
        {splitLog.length > 0 && (
          <div className="mt-6 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 flex items-center">
                <span className="mr-2">📋</span>
                处理日志
              </h4>
              <button
                onClick={() => {
                  const logText = splitLog.join('\n')
                  navigator.clipboard.writeText(logText)
                  success('复制成功', undefined, '日志已复制到剪贴板')
                }}
                className="text-xs text-primary-600 dark:text-primary-400 hover:underline"
              >
                复制日志
              </button>
            </div>
            <div className="bg-white dark:bg-gray-900 rounded-lg p-3 max-h-48 overflow-y-auto font-mono text-xs space-y-1">
              {splitLog.map((log, index) => (
                <div
                  key={index}
                  className={`${
                    log.includes('❌') || log.includes('错误')
                      ? 'text-red-600 dark:text-red-400'
                      : log.includes('⚠️') || log.includes('警告')
                      ? 'text-amber-600 dark:text-amber-400'
                      : log.includes('✓') || log.includes('完成')
                      ? 'text-green-600 dark:text-green-400'
                      : 'text-gray-600 dark:text-gray-400'
                  }`}
                >
                  {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 结果显示 */}
        {result && (
          <div className="mt-8 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-6">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="text-3xl">🎉</div>
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-green-800 dark:text-green-300 mb-2">
                  {t('ui.common.processingComplete')}!
                </h3>
                <div className="space-y-1 text-sm text-green-700 dark:text-green-400">
                  <p>• {t('ui.common.totalRows')}: <span className="font-semibold">{result.totalRows}</span> {t('ui.common.lines')}</p>
                  <p>• {t('ui.common.filesGenerated')}: <span className="font-semibold">{result.filesGenerated}</span></p>
                  <p className="mt-3 text-green-600 dark:text-green-500">
                    {config.downloadAsZip ? (
                      <>✓ ZIP压缩包已下载到浏览器下载目录，解压后即可使用</>
                    ) : (
                      <>✓ 所有文件已自动下载到浏览器下载目录</>
                    )}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 使用说明 */}
        <div className="mt-8 border-t border-gray-200 dark:border-gray-700 pt-6">
          <details className="group">
            <summary className="flex items-center justify-between cursor-pointer list-none text-gray-700 dark:text-gray-300 font-medium hover:text-primary-600 dark:hover:text-primary-400 transition-colors">
              <span>💡 {t('ui.common.instructionsTitle')}</span>
              <span className="transition group-open:rotate-180">
                <svg fill="none" height="24" shapeRendering="geometricPrecision" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="24">
                  <path d="M6 9l6 6 6-6"></path>
                </svg>
              </span>
            </summary>
            <div className="mt-4 text-sm text-gray-600 dark:text-gray-400 space-y-2 pl-4">
              <p>1. <strong>选择文件：</strong>点击上传区域或拖拽Excel文件到指定区域</p>
              <p>2. <strong>设置行数：</strong>输入每个拆分文件需要包含的数据行数</p>
              <p>3. <strong>标题选项：</strong>如果您的Excel第一行是标题，请勾选"保留标题行"</p>
              <p>4. <strong>开始拆分：</strong>点击"开始拆分"按钮，工具将自动生成并下载所有拆分后的文件</p>
              <p className="pt-2 text-primary-600 dark:text-primary-400">
                <strong>提示：</strong>所有数据处理均在您的浏览器本地完成，不会上传到任何服务器
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  )
}

export default ExcelSplitter

