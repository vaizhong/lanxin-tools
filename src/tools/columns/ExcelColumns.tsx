import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { 
  Upload, 
  Trash2, 
  Edit2,
  Copy,
  MoveLeft,
  MoveRight,
  ChevronLeft,
  ChevronRight,
  Download,
  RotateCcw,
  Eye,
  EyeOff,
  Split as SplitIcon,
  Merge
} from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { ColumnConfig, SplitConfig, MergeConfig, OperationHistory } from './types'
import { useTranslation } from '../../i18n'

export default function ExcelColumns() {
  const { error } = useNotification()
  const { t } = useTranslation()
  const [file, setFile] = useState<File | null>(null)
  const [originalHeaders, setOriginalHeaders] = useState<string[]>([])
  const [originalData, setOriginalData] = useState<any[][]>([])
  const [columns, setColumns] = useState<ColumnConfig[]>([])
  const [currentData, setCurrentData] = useState<any[][]>([])
  const [previewData, setPreviewData] = useState<any[][]>([])
  const [history, setHistory] = useState<OperationHistory[]>([])
  
  // 对话框状态
  const [renameDialog, setRenameDialog] = useState<{ index: number; name: string } | null>(null)
  const [splitDialog, setSplitDialog] = useState<SplitConfig | null>(null)
  const [mergeDialog, setMergeDialog] = useState<MergeConfig | null>(null)
  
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
      const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][]

      if (data.length === 0) {
        error(t('ui.common.fileError'), t('ui.common.fileIsEmpty'))
        return
      }

      const headers = data[0].map(h => String(h || ''))
      const dataRows = data.slice(1)

      setFile(uploadedFile)
      setOriginalHeaders(headers)
      setOriginalData(dataRows)
      setCurrentData(dataRows)
      
      const cols: ColumnConfig[] = headers.map((name, index) => ({
        name,
        originalName: name,
        index,
        selected: false,
        visible: true
      }))
      
      setColumns(cols)
      updatePreview(dataRows, cols)
      
      addHistory('upload', t('ui.common.uploadFileLog').replace('{name}', uploadedFile.name))
    } catch (err) {
      error(t('ui.common.fileReadFailed'), String(err))
    }
  }

  /**
   * 更新预览数据
   */
  const updatePreview = (data: any[][], cols: ColumnConfig[]) => {
    const visibleIndices = cols.filter(c => c.visible).map(c => c.index)
    const preview = data.slice(0, 10).map(row => 
      visibleIndices.map(idx => row[idx])
    )
    setPreviewData(preview)
  }

  /**
   * 添加历史记录
   */
  const addHistory = (type: string, description: string) => {
    const record: OperationHistory = {
      id: Date.now().toString(),
      type: type as any,
      description,
      timestamp: Date.now(),
      canUndo: true
    }
    setHistory(prev => [...prev, record])
  }

  /**
   * 删除选中的列
   */
  const deleteSelectedColumns = () => {
    const selectedIndices = columns.filter(c => c.selected).map(c => c.index)
    if (selectedIndices.length === 0) {
      error('Operation error', 'Please select columns to delete first')
      return
    }

    const newData = currentData.map(row => 
      row.filter((_, idx) => !selectedIndices.includes(idx))
    )
    
    const newCols = columns.filter(c => !c.selected).map((col, newIndex) => ({
      ...col,
      index: newIndex,
      selected: false
    }))

    setCurrentData(newData)
    setColumns(newCols)
    updatePreview(newData, newCols)
    addHistory('delete', `Deleted ${selectedIndices.length} columns`)
  }

  /**
   * 列重命名
   */
  const renameColumn = (index: number, newName: string) => {
    if (!newName.trim()) {
      error('Input error', 'Column name cannot be empty')
      return
    }

    const newCols = columns.map(col => 
      col.index === index ? { ...col, name: newName } : col
    )
    
    setColumns(newCols)
    setRenameDialog(null)
    addHistory('rename', `Renamed column: ${columns[index].name} → ${newName}`)
  }

  /**
   * 移动列
   */
  const moveColumn = (index: number, direction: 'left' | 'right' | 'first' | 'last') => {
    const newCols = [...columns]
    const col = newCols[index]
    
    let targetIndex = index
    if (direction === 'left' && index > 0) {
      targetIndex = index - 1
    } else if (direction === 'right' && index < newCols.length - 1) {
      targetIndex = index + 1
    } else if (direction === 'first') {
      targetIndex = 0
    } else if (direction === 'last') {
      targetIndex = newCols.length - 1
    }

    if (targetIndex === index) return

    newCols.splice(index, 1)
    newCols.splice(targetIndex, 0, col)
    
    // 更新索引
    newCols.forEach((c, i) => c.index = i)
    
    // 重新排列数据
    const newData = currentData.map(row => {
      const newRow = [...row]
      const temp = newRow[index]
      newRow.splice(index, 1)
      newRow.splice(targetIndex, 0, temp)
      return newRow
    })

    setColumns(newCols)
    setCurrentData(newData)
    updatePreview(newData, newCols)
    addHistory('reorder', `Moved column: ${col.name}`)
  }

  /**
   * 复制列
   */
  const copyColumn = (index: number) => {
    const sourceCol = columns[index]
    const newName = `${sourceCol.name}_copy`
    
    const newData = currentData.map(row => [...row, row[index]])
    const newCol: ColumnConfig = {
      name: newName,
      originalName: newName,
      index: columns.length,
      selected: false,
      visible: true
    }

    setCurrentData(newData)
    setColumns([...columns, newCol])
    updatePreview(newData, [...columns, newCol])
    addHistory('copy', `Copied column: ${sourceCol.name} → ${newName}`)
  }

  /**
   * 拆分列
   */
  const splitColumn = () => {
    if (!splitDialog) return

    const { columnIndex, delimiter, newNames } = splitDialog
    
    // 拆分数据
    const maxParts = Math.max(...currentData.map(row => 
      String(row[columnIndex] || '').split(delimiter).length
    ))

    const names = newNames.length > 0 
      ? newNames 
      : Array.from({ length: maxParts }, (_, i) => `${columns[columnIndex].name}_${i + 1}`)

    const newData = currentData.map(row => {
      const value = String(row[columnIndex] || '')
      const parts = value.split(delimiter)
      const paddedParts = [...parts, ...Array(maxParts - parts.length).fill('')]
      
      const newRow = [...row]
      newRow.splice(columnIndex, 1, ...paddedParts)
      return newRow
    })

    // 更新列配置
    const newCols = [...columns]
    const oldCol = newCols[columnIndex]
    newCols.splice(columnIndex, 1, ...names.map((name, i) => ({
      name,
      originalName: name,
      index: columnIndex + i,
      selected: false,
      visible: true
    })))
    
    // 重新索引后续列
    newCols.forEach((col, i) => col.index = i)

    setCurrentData(newData)
    setColumns(newCols)
    updatePreview(newData, newCols)
    setSplitDialog(null)
    addHistory('split', t('ui.common.splitColumnLog').replace('{name}', oldCol.name).replace('{count}', String(names.length)))
  }

  /**
   * 合并列
   */
  const mergeColumns = () => {
    if (!mergeDialog) return

    const { columnIndices, newName, delimiter } = mergeDialog
    
      if (columnIndices.length < 2) {
      error(t('ui.common.operationError'), t('ui.common.atLeastTwoColumns'))
      return
    }

    const newData = currentData.map(row => {
      const values = columnIndices.map(idx => row[idx])
      const merged = values.join(delimiter)
      
      // 移除原列，添加新列
      const newRow = row.filter((_, idx) => !columnIndices.includes(idx))
      newRow.push(merged)
      return newRow
    })

    const newCols = [
      ...columns.filter(c => !columnIndices.includes(c.index)),
      {
        name: newName,
        originalName: newName,
        index: columns.length - columnIndices.length,
        selected: false,
        visible: true
      }
    ]
    
    // 重新索引
    newCols.forEach((col, i) => col.index = i)

    setCurrentData(newData)
    setColumns(newCols)
    updatePreview(newData, newCols)
    setMergeDialog(null)
    addHistory('merge', t('ui.common.mergeColumnsWithCount').replace('{count}', String(columnIndices.length)).replace('{name}', newName))
  }

  /**
   * 切换列可见性
   */
  const toggleColumnVisibility = (index: number) => {
    const newCols = columns.map(col => 
      col.index === index ? { ...col, visible: !col.visible } : col
    )
    setColumns(newCols)
    updatePreview(currentData, newCols)
  }

  /**
   * 下载结果
   */
  const downloadResult = () => {
    if (!file) return

    const visibleCols = columns.filter(c => c.visible)
    const headers = visibleCols.map(c => c.name)
    const data = currentData.map(row => 
      visibleCols.map(col => row[col.index])
    )

    const workbook = XLSX.utils.book_new()
    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data])
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${file.name.replace(/\.\w+$/, '')}_edited.xlsx`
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
              <p className="text-lg font-medium text-gray-900">Upload Excel File</p>
              <p className="text-sm text-gray-500 mt-2">Support .xlsx and .xls formats</p>
            </div>
          </button>
        </div>
      )}

      {/* 列列表和操作 */}
      {file && columns.length > 0 && (
        <>
          {/* 工具栏 */}
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <div className="flex items-center space-x-2">
              <button
                onClick={deleteSelectedColumns}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors flex items-center space-x-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Selected</span>
              </button>
              <button
                onClick={() => {
                  const selectedIndices = columns.filter(c => c.selected).map(c => c.index)
                  if (selectedIndices.length >= 2) {
                    setMergeDialog({
                      columnIndices: selectedIndices,
                      columnNames: columns.filter(c => c.selected).map(c => c.name),
                      newName: 'Merged Column',
                      delimiter: ' '
                    })
                  } else {
                    error('Operation error', 'Please select at least 2 columns to merge')
                  }
                }}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50 transition-colors flex items-center space-x-2"
              >
                <Merge className="w-4 h-4" />
                <span>Merge Selected</span>
              </button>
            </div>
            <div className="text-sm text-gray-500">
              Total {columns.length} columns, {columns.filter(c => c.selected).length} selected
            </div>
          </div>

          {/* 列列表 */}
          <div className="border border-gray-200 rounded divide-y divide-gray-200">
            {columns.map((col, idx) => (
              <div key={col.index} className="p-4 hover:bg-gray-50 transition-colors">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <input
                      type="checkbox"
                      checked={col.selected}
                      onChange={(e) => {
                        const newCols = columns.map(c => 
                          c.index === col.index ? { ...c, selected: e.target.checked } : c
                        )
                        setColumns(newCols)
                      }}
                      className="w-4 h-4"
                    />
                    <span className="text-sm text-gray-500 w-8">{idx + 1}</span>
                    <span className="font-medium text-gray-900">{col.name}</span>
                    {col.name !== col.originalName && (
                      <span className="text-xs text-gray-400">← {col.originalName}</span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => toggleColumnVisibility(col.index)}
                      className="p-2 hover:bg-gray-100 rounded transition-colors"
                      title={col.visible ? t('ui.common.hide') : t('ui.common.show')}
                    >
                      {col.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4 text-gray-400" />}
                    </button>
                    <button
                      onClick={() => setRenameDialog({ index: col.index, name: col.name })}
                      className="p-2 hover:bg-gray-100 rounded transition-colors"
                      title="Rename"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setSplitDialog({
                        columnIndex: col.index,
                        columnName: col.name,
                        delimiter: ',',
                        newNames: []
                      })}
                      className="p-2 hover:bg-gray-100 rounded transition-colors"
                      title="Split"
                    >
                      <SplitIcon className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => copyColumn(col.index)}
                      className="p-2 hover:bg-gray-100 rounded transition-colors"
                      title="Copy"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    <div className="border-l border-gray-200 h-6 mx-2"></div>
                    <button
                      onClick={() => moveColumn(col.index, 'first')}
                      disabled={idx === 0}
                      className="p-2 hover:bg-gray-100 rounded transition-colors disabled:opacity-30"
                      title="Move to First"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveColumn(col.index, 'left')}
                      disabled={idx === 0}
                      className="p-2 hover:bg-gray-100 rounded transition-colors disabled:opacity-30"
                      title={t('ui.common.moveLeft')}
                    >
                      <MoveLeft className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveColumn(col.index, 'right')}
                      disabled={idx === columns.length - 1}
                      className="p-2 hover:bg-gray-100 rounded transition-colors disabled:opacity-30"
                      title="Move Right"
                    >
                      <MoveRight className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => moveColumn(col.index, 'last')}
                      disabled={idx === columns.length - 1}
                      className="p-2 hover:bg-gray-100 rounded transition-colors disabled:opacity-30"
                      title="Move to Last"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <div className="border-l border-gray-200 h-6 mx-2"></div>
                    <button
                      onClick={() => {
                        if (confirm(t('ui.common.confirmDeleteColumn').replace('{name}', col.name))) {
                          const newCols = [...columns]
                          newCols[idx].selected = true
                          setColumns(newCols)
                          deleteSelectedColumns()
                        }
                      }}
                      className="p-2 hover:bg-red-50 text-red-600 rounded transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* 预览 */}
          <div className="border border-gray-200 rounded">
            <div className="p-4 border-b border-gray-200 bg-gray-50">
              <h3 className="font-medium text-gray-900">Data Preview (First 10 Rows)</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50">
                    {columns.filter(c => c.visible).map(col => (
                      <th key={col.index} className="px-4 py-2 text-left font-medium text-gray-900">
                        {col.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewData.map((row, idx) => (
                    <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                      {row.map((cell, cellIdx) => (
                        <td key={cellIdx} className="px-4 py-2 text-gray-700">
                          {String(cell || '')}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 操作历史 */}
          {history.length > 0 && (
            <div className="border border-gray-200 rounded">
              <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
                <h3 className="font-medium text-gray-900">Operation History</h3>
                <button
                  onClick={() => {
                    if (confirm('Are you sure you want to reset all operations?')) {
                      setColumns(originalHeaders.map((name, index) => ({
                        name,
                        originalName: name,
                        index,
                        selected: false,
                        visible: true
                      })))
                      setCurrentData(originalData)
                      updatePreview(originalData, columns)
                      setHistory([])
                    }
                  }}
                  className="text-sm text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset</span>
                </button>
              </div>
              <div className="p-4 space-y-2 max-h-48 overflow-y-auto">
                {history.map((record) => (
                  <div key={record.id} className="text-sm text-gray-700 flex items-center space-x-2">
                    <span className="text-gray-400">{new Date(record.timestamp).toLocaleTimeString()}</span>
                    <span>{record.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 下载按钮 */}
          <button
            onClick={downloadResult}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors flex items-center justify-center space-x-2"
          >
            <Download className="w-5 h-5" />
            <span>{t('ui.common.download')} Processed File</span>
          </button>
        </>
      )}

      {/* 重命名对话框 */}
      {renameDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Rename Column</h3>
            <input
              type="text"
              value={renameDialog.name}
              onChange={(e) => setRenameDialog({ ...renameDialog, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
              autoFocus
            />
            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setRenameDialog(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={() => renameColumn(renameDialog.index, renameDialog.name)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 拆分对话框 */}
      {splitDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Split Column: {splitDialog.columnName}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.delimiter')}</label>
                <input
                  type="text"
                  value={splitDialog.delimiter}
                  onChange={(e) => setSplitDialog({ ...splitDialog, delimiter: e.target.value })}
                  placeholder={t('ui.common.delimiterExample')}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setSplitDialog(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={splitColumn}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                {t('ui.common.split')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 合并对话框 */}
      {mergeDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="text-lg font-medium text-gray-900 mb-4">{t('ui.common.mergeColumns')}</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.newColumnName')}</label>
                <input
                  type="text"
                  value={mergeDialog.newName}
                  onChange={(e) => setMergeDialog({ ...mergeDialog, newName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.delimiter')}</label>
                <input
                  type="text"
                  value={mergeDialog.delimiter}
                  onChange={(e) => setMergeDialog({ ...mergeDialog, delimiter: e.target.value })}
                  placeholder={t('ui.common.delimiterExample')}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>
              <div className="text-sm text-gray-500">
                {t('ui.common.willMerge')}: {mergeDialog.columnNames.join(', ')}
              </div>
            </div>
            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setMergeDialog(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={mergeColumns}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                {t('ui.common.merge')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

