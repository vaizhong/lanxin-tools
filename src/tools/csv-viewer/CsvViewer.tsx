import { useState, useRef, useMemo } from 'react'
import { Upload, FileSpreadsheet, FileText, Code, ArrowUpDown, Filter, Eye, EyeOff, Save, X } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { parseCSV, exportToCSV, exportToExcel, exportToJSON, downloadFile } from './utils'
import type { CSVParseConfig, CSVData, SortConfig, FilterConfig, ColumnConfig, ExportFormat, ExportConfig } from './types'

export default function CsvViewer() {
  const { success, error } = useNotification()
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  // 文件状态
  const [file, setFile] = useState<File | null>(null)
  const [csvData, setCsvData] = useState<CSVData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  
  // 解析配置
  const [parseConfig, setParseConfig] = useState<CSVParseConfig>({
    delimiter: 'auto',
    encoding: 'auto',
    hasHeader: true,
    skipEmptyLines: true,
  })
  
  // 列配置
  const [columns, setColumns] = useState<ColumnConfig[]>([])
  
  // 排序配置
  const [sortConfig, setSortConfig] = useState<SortConfig | null>(null)
  
  // 筛选配置
  const [filters, setFilters] = useState<FilterConfig[]>([])
  
  // 编辑状态
  const [editingCell, setEditingCell] = useState<{ row: number; col: number } | null>(null)
  const [editValue, setEditValue] = useState('')
  
  // 显示配置
  const [pageSize, setPageSize] = useState(100)
  const [currentPage, setCurrentPage] = useState(0)
  
  // 处理文件上传
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0]
    if (!uploadedFile) return
    
    setFile(uploadedFile)
    setIsLoading(true)
    setCsvData(null)
    setColumns([])
    setSortConfig(null)
    setFilters([])
    setEditingCell(null)
    setCurrentPage(0)
    
    try {
      const data = await parseCSV(uploadedFile, parseConfig)
      setCsvData(data)
      
      // 初始化列配置
      const cols: ColumnConfig[] = data.headers.map((header, index) => ({
        index,
        name: header,
        type: 'text',
        visible: true,
        sortable: true,
        filterable: true,
      }))
      setColumns(cols)
      
      success('CSV文件加载成功', [
        { label: '文件名', value: uploadedFile.name },
        { label: '总行数', value: data.totalRows.toLocaleString() },
        { label: '总列数', value: data.totalColumns.toString() },
      ])
    } catch (err) {
      error('CSV文件解析失败', err instanceof Error ? err.message : '未知错误')
    } finally {
      setIsLoading(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    }
  }
  
  // 应用排序和筛选后的数据
  const processedData = useMemo(() => {
    if (!csvData) return null
    
    let rows = [...csvData.rows]
    
    // 应用筛选
    if (filters.length > 0) {
      rows = rows.filter(row => {
        return filters.every(filter => {
          const column = columns.find(c => c.index === filter.columnIndex)
          if (!column || !column.filterable) return true
          
          const cellValue = String(row[filter.columnIndex] || '')
          const filterValue = String(filter.value || '')
          
          const normalize = (val: string) => filter.caseSensitive ? val : val.toLowerCase()
          const normalizedCell = normalize(cellValue)
          const normalizedFilter = normalize(filterValue)
          
          switch (filter.operator) {
            case 'equals':
              return normalizedCell === normalizedFilter
            case 'contains':
              return normalizedCell.includes(normalizedFilter)
            case 'startsWith':
              return normalizedCell.startsWith(normalizedFilter)
            case 'endsWith':
              return normalizedCell.endsWith(normalizedFilter)
            case 'greaterThan':
              return Number(cellValue) > Number(filterValue)
            case 'lessThan':
              return Number(cellValue) < Number(filterValue)
            default:
              return true
          }
        })
      })
    }
    
    // 应用排序
    if (sortConfig) {
      const column = columns.find(c => c.index === sortConfig.columnIndex)
      if (column && column.sortable) {
        rows.sort((a, b) => {
          const aVal = String(a[sortConfig.columnIndex] || '')
          const bVal = String(b[sortConfig.columnIndex] || '')
          
          // 尝试数字比较
          const aNum = Number(aVal)
          const bNum = Number(bVal)
          if (!isNaN(aNum) && !isNaN(bNum)) {
            return sortConfig.direction === 'asc' ? aNum - bNum : bNum - aNum
          }
          
          // 字符串比较
          return sortConfig.direction === 'asc'
            ? aVal.localeCompare(bVal)
            : bVal.localeCompare(aVal)
        })
      }
    }
    
    return {
      ...csvData,
      rows,
      totalRows: rows.length,
    }
  }, [csvData, filters, sortConfig, columns])
  
  // 分页数据
  const paginatedData = useMemo(() => {
    if (!processedData) return null
    
    const start = currentPage * pageSize
    const end = start + pageSize
    return {
      ...processedData,
      rows: processedData.rows.slice(start, end),
      startIndex: start,
      endIndex: Math.min(end, processedData.rows.length),
    }
  }, [processedData, currentPage, pageSize])
  
  // 可见列
  const visibleColumns = useMemo(() => {
    return columns.filter(col => col.visible)
  }, [columns])
  
  // 切换列可见性
  const toggleColumnVisibility = (columnIndex: number) => {
    setColumns(prev => prev.map(col => 
      col.index === columnIndex ? { ...col, visible: !col.visible } : col
    ))
  }
  
  // 切换排序
  const handleSort = (columnIndex: number) => {
    if (sortConfig?.columnIndex === columnIndex) {
      if (sortConfig.direction === 'asc') {
        setSortConfig({ columnIndex, direction: 'desc' })
      } else {
        setSortConfig(null)
      }
    } else {
      setSortConfig({ columnIndex, direction: 'asc' })
    }
  }
  
  // 添加筛选
  const addFilter = (columnIndex: number) => {
    const newFilter: FilterConfig = {
      columnIndex,
      operator: 'contains',
      value: '',
      caseSensitive: false,
    }
    setFilters(prev => [...prev, newFilter])
  }
  
  // 更新筛选
  const updateFilter = (index: number, updates: Partial<FilterConfig>) => {
    setFilters(prev => prev.map((f, i) => i === index ? { ...f, ...updates } : f))
  }
  
  // 删除筛选
  const removeFilter = (index: number) => {
    setFilters(prev => prev.filter((_, i) => i !== index))
  }
  
  // 开始编辑单元格
  const startEdit = (row: number, col: number) => {
    if (!processedData) return
    setEditingCell({ row, col })
    setEditValue(String(processedData.rows[row][col] || ''))
  }
  
  // 保存编辑
  const saveEdit = () => {
    if (!editingCell || !csvData) return
    
    const newRows = [...csvData.rows]
    newRows[editingCell.row][editingCell.col] = editValue
    
    setCsvData({
      ...csvData,
      rows: newRows,
    })
    
    setEditingCell(null)
    setEditValue('')
    success('单元格已更新')
  }
  
  // 取消编辑
  const cancelEdit = () => {
    setEditingCell(null)
    setEditValue('')
  }
  
  // 导出文件
  const handleExport = (format: ExportFormat) => {
    if (!processedData) return
    
    try {
      const config: ExportConfig = {
        format,
        includeHeaders: true,
        delimiter: parseConfig.delimiter === 'auto' ? ',' : (parseConfig.delimiter as ',' | ';' | '\t'),
        encoding: parseConfig.encoding === 'auto' ? 'UTF-8' : parseConfig.encoding,
        jsonFormat: 'records',
        jsonPretty: false,
      }
      
      let blob: Blob
      let fileName: string
      const baseName = file?.name.replace(/\.[^.]+$/, '') || 'export'
      
      switch (format) {
        case 'csv':
          blob = exportToCSV(processedData, config)
          fileName = `${baseName}.csv`
          break
        case 'excel':
          blob = exportToExcel(processedData)
          fileName = `${baseName}.xlsx`
          break
        case 'json':
          blob = exportToJSON(processedData, config)
          fileName = `${baseName}.json`
          break
      }
      
      downloadFile(blob, fileName)
      success('文件导出成功', [
        { label: '格式', value: format.toUpperCase() },
        { label: '文件名', value: fileName },
      ])
    } catch (err) {
      error('文件导出失败', err instanceof Error ? err.message : '未知错误')
    }
  }
  
  return (
    <div className="space-y-6">
      {/* 文件上传区域 */}
      <div className="border border-gray-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold">上传CSV文件</h3>
          {file && (
            <button
              onClick={() => {
                setFile(null)
                setCsvData(null)
                setColumns([])
                setSortConfig(null)
                setFilters([])
              }}
              className="text-xs text-gray-500 hover:text-black"
            >
              清除
            </button>
          )}
        </div>
        
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 hover:border-black transition-colors cursor-pointer">
            <Upload size={16} />
            <span className="text-sm">选择文件</span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
          
          {file && (
            <div className="text-xs text-gray-600">
              <span className="font-medium">{file.name}</span>
              <span className="ml-2">({(file.size / 1024).toFixed(2)} KB)</span>
            </div>
          )}
        </div>
        
        {/* 解析配置 */}
        {!csvData && (
          <div className="mt-4 grid grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block mb-1 text-gray-600">分隔符</label>
              <select
                value={parseConfig.delimiter}
                onChange={(e) => setParseConfig(prev => ({ ...prev, delimiter: e.target.value as any }))}
                className="w-full px-2 py-1 border border-gray-300"
              >
                <option value="auto">自动检测</option>
                <option value=",">逗号 (,)</option>
                <option value=";">分号 (;)</option>
                <option value="\t">制表符</option>
                <option value="|">竖线 (|)</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 text-gray-600">编码</label>
              <select
                value={parseConfig.encoding}
                onChange={(e) => setParseConfig(prev => ({ ...prev, encoding: e.target.value as any }))}
                className="w-full px-2 py-1 border border-gray-300"
              >
                <option value="auto">自动检测</option>
                <option value="UTF-8">UTF-8</option>
                <option value="GBK">GBK</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="hasHeader"
                checked={parseConfig.hasHeader}
                onChange={(e) => setParseConfig(prev => ({ ...prev, hasHeader: e.target.checked }))}
                className="w-4 h-4"
              />
              <label htmlFor="hasHeader" className="text-gray-600">第一行为表头</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="skipEmptyLines"
                checked={parseConfig.skipEmptyLines}
                onChange={(e) => setParseConfig(prev => ({ ...prev, skipEmptyLines: e.target.checked }))}
                className="w-4 h-4"
              />
              <label htmlFor="skipEmptyLines" className="text-gray-600">跳过空行</label>
            </div>
          </div>
        )}
      </div>
      
      {/* 加载状态 */}
      {isLoading && (
        <div className="text-center py-12 text-gray-500">
          <div className="text-sm">正在解析CSV文件...</div>
        </div>
      )}
      
      {/* 数据表格 */}
      {csvData && processedData && paginatedData && (
        <div className="space-y-4">
          {/* 工具栏 */}
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <div className="flex items-center gap-4 text-xs">
              <span className="text-gray-600">
                总行数: <span className="font-medium text-black">{processedData.totalRows.toLocaleString()}</span>
              </span>
              <span className="text-gray-600">
                显示: <span className="font-medium text-black">{paginatedData.startIndex + 1}-{paginatedData.endIndex}</span>
              </span>
              <span className="text-gray-600">
                列数: <span className="font-medium text-black">{visibleColumns.length}</span>
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              {/* 导出按钮 */}
              <button
                onClick={() => handleExport('csv')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
              >
                <FileText size={14} />
                <span>导出CSV</span>
              </button>
              <button
                onClick={() => handleExport('excel')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
              >
                <FileSpreadsheet size={14} />
                <span>导出Excel</span>
              </button>
              <button
                onClick={() => handleExport('json')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
              >
                <Code size={14} />
                <span>导出JSON</span>
              </button>
            </div>
          </div>
          
          {/* 筛选区域 */}
          {filters.length > 0 && (
            <div className="border border-gray-200 p-4 space-y-2">
              <div className="text-xs font-medium mb-2">筛选条件</div>
              {filters.map((filter, index) => {
                const column = columns.find(c => c.index === filter.columnIndex)
                return (
                  <div key={index} className="flex items-center gap-2 text-xs">
                    <span className="text-gray-600">{column?.name}:</span>
                    <select
                      value={filter.operator}
                      onChange={(e) => updateFilter(index, { operator: e.target.value as any })}
                      className="px-2 py-1 border border-gray-300"
                    >
                      <option value="equals">等于</option>
                      <option value="contains">包含</option>
                      <option value="startsWith">开头是</option>
                      <option value="endsWith">结尾是</option>
                      <option value="greaterThan">大于</option>
                      <option value="lessThan">小于</option>
                    </select>
                    <input
                      type="text"
                      value={String(filter.value || '')}
                      onChange={(e) => updateFilter(index, { value: e.target.value })}
                      placeholder="筛选值"
                      className="flex-1 px-2 py-1 border border-gray-300"
                    />
                    <button
                      onClick={() => removeFilter(index)}
                      className="text-gray-400 hover:text-black"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
          
          {/* 表格 */}
          <div className="border border-gray-200 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  {visibleColumns.map((col) => (
                    <th
                      key={col.index}
                      className="px-3 py-2 text-left font-medium border-r border-gray-200 last:border-r-0"
                    >
                      <div className="flex items-center gap-2">
                        <span>{col.name}</span>
                        <div className="flex items-center gap-1">
                          {col.sortable && (
                            <button
                              onClick={() => handleSort(col.index)}
                              className={`p-0.5 hover:bg-gray-200 ${
                                sortConfig?.columnIndex === col.index ? 'text-black' : 'text-gray-400'
                              }`}
                              title="排序"
                            >
                              <ArrowUpDown size={12} />
                            </button>
                          )}
                          <button
                            onClick={() => addFilter(col.index)}
                            className="p-0.5 text-gray-400 hover:text-black"
                            title="筛选"
                          >
                            <Filter size={12} />
                          </button>
                          <button
                            onClick={() => toggleColumnVisibility(col.index)}
                            className="p-0.5 text-gray-400 hover:text-black"
                            title={col.visible ? '隐藏列' : '显示列'}
                          >
                            {col.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                          </button>
                        </div>
                        {sortConfig?.columnIndex === col.index && (
                          <span className="text-xs">
                            {sortConfig.direction === 'asc' ? '↑' : '↓'}
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {paginatedData.rows.map((row, rowIndex) => (
                  <tr
                    key={rowIndex}
                    className="border-b border-gray-100 hover:bg-gray-50"
                  >
                    {visibleColumns.map((col) => {
                      const cellValue = row[col.index] || ''
                      const isEditing = editingCell?.row === paginatedData.startIndex + rowIndex && editingCell?.col === col.index
                      
                      return (
                        <td
                          key={col.index}
                          className="px-3 py-2 border-r border-gray-100 last:border-r-0"
                          onDoubleClick={() => startEdit(paginatedData.startIndex + rowIndex, col.index)}
                        >
                          {isEditing ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editValue}
                                onChange={(e) => setEditValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') saveEdit()
                                  if (e.key === 'Escape') cancelEdit()
                                }}
                                className="flex-1 px-1 py-0.5 border border-blue-500"
                                autoFocus
                              />
                              <button
                                onClick={saveEdit}
                                className="p-0.5 text-green-600 hover:text-green-700"
                              >
                                <Save size={12} />
                              </button>
                              <button
                                onClick={cancelEdit}
                                className="p-0.5 text-red-600 hover:text-red-700"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <span className="block truncate max-w-xs" title={String(cellValue)}>
                              {String(cellValue)}
                            </span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          
          {/* 分页 */}
          {processedData.totalRows > pageSize && (
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span>每页显示:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value))
                    setCurrentPage(0)
                  }}
                  className="px-2 py-1 border border-gray-300"
                >
                  <option value="50">50</option>
                  <option value="100">100</option>
                  <option value="200">200</option>
                  <option value="500">500</option>
                </select>
                <span>行</span>
              </div>
              
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage(0)}
                  disabled={currentPage === 0}
                  className="px-2 py-1 border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  首页
                </button>
                <button
                  onClick={() => setCurrentPage(prev => Math.max(0, prev - 1))}
                  disabled={currentPage === 0}
                  className="px-2 py-1 border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  上一页
                </button>
                <span>
                  第 {currentPage + 1} / {Math.ceil(processedData.totalRows / pageSize)} 页
                </span>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(Math.ceil(processedData.totalRows / pageSize) - 1, prev + 1))}
                  disabled={currentPage >= Math.ceil(processedData.totalRows / pageSize) - 1}
                  className="px-2 py-1 border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  下一页
                </button>
                <button
                  onClick={() => setCurrentPage(Math.ceil(processedData.totalRows / pageSize) - 1)}
                  disabled={currentPage >= Math.ceil(processedData.totalRows / pageSize) - 1}
                  className="px-2 py-1 border border-gray-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  末页
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

