import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Plus, Play, Trash2, Calculator as CalcIcon, Download } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { CalculationConfig, FormulaType, CalculationResult } from './types'

// 预设公式模板
const FORMULA_TEMPLATES: Record<FormulaType, { label: string; example: string; description: string }> = {
  arithmetic: {
    label: '四则运算',
    example: '{A} + {B}',
    description: '基础算术运算：加减乘除'
  },
  percentage: {
    label: '百分比',
    example: '{A} / {B} * 100',
    description: '计算百分比'
  },
  growth: {
    label: '增长率',
    example: '({新值} - {旧值}) / {旧值} * 100',
    description: '计算增长率（%）'
  },
  ratio: {
    label: '占比',
    example: '{部分} / {总计} * 100',
    description: '计算占比（%）'
  },
  custom: {
    label: '自定义',
    example: '{A} * 2 + {B} / 3',
    description: '自定义公式'
  }
}

export default function ExcelCalculator() {
  const { success, error } = useNotification()
  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [data, setData] = useState<any[][]>([])
  const [calculations, setCalculations] = useState<CalculationConfig[]>([])
  const [processing, setProcessing] = useState(false)
  const [result, setResult] = useState<CalculationResult | null>(null)
  const [showAddCalc, setShowAddCalc] = useState(false)
  const [editingCalc, setEditingCalc] = useState<CalculationConfig | null>(null)
  const [calculatedData, setCalculatedData] = useState<{ workbook: XLSX.WorkBook; fileName: string } | null>(null)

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
      setResult(null)
    } catch (err) {
      error('文件读取失败', String(err))
    }
  }

  /**
   * 添加计算
   */
  const addCalculation = (type: FormulaType) => {
    const template = FORMULA_TEMPLATES[type]
    const newCalc: CalculationConfig = {
      id: Date.now().toString(),
      name: `计算${calculations.length + 1}`,
      type,
      formula: template.example,
      outputColumn: '计算结果',
      outputMode: 'new'
    }
    setCalculations([...calculations, newCalc])
    setShowAddCalc(false)
    // 配置变化，清空旧结果
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * 删除计算
   */
  const deleteCalculation = (id: string) => {
    setCalculations(calculations.filter(c => c.id !== id))
    // 配置变化，清空旧结果
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * 更新计算
   */
  const updateCalculation = (updated: CalculationConfig) => {
    setCalculations(calculations.map(c => c.id === updated.id ? updated : c))
    setEditingCalc(null)
    // 配置变化，清空旧结果
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * 解析公式
   */
  const parseFormula = (formula: string, row: any[], headers: string[]): number => {
    let expression = formula

    // 替换列引用 {列名} 为实际值
    const regex = /\{([^}]+)\}/g
    const matches = formula.match(regex)

    if (matches) {
      matches.forEach(match => {
        const columnName = match.slice(1, -1)
        const colIndex = headers.indexOf(columnName)
        if (colIndex !== -1) {
          const value = Number(row[colIndex]) || 0
          expression = expression.replace(match, String(value))
        } else {
          throw new Error(`列 "${columnName}" 不存在`)
        }
      })
    }

    // 计算表达式
    try {
      // 使用Function构造函数安全地计算表达式
      const result = new Function(`return ${expression}`)()
      return Number(result)
    } catch (error) {
      throw new Error(`公式计算错误: ${error}`)
    }
  }

  /**
   * 执行计算
   */
  const handleCalculate = () => {
    if (!file || headers.length === 0 || data.length === 0) {
      error('操作错误', '请先上传文件')
      return
    }

    if (calculations.length === 0) {
      error('配置错误', '请至少添加一个计算')
      return
    }

    setProcessing(true)
    const startTime = Date.now()

    try {
      const errors: CalculationResult['errors'] = []
      let newHeaders = [...headers]
      let newData = data.map(row => [...row])

      calculations.forEach((calc) => {
        if (calc.outputMode === 'new') {
          // 新增列
          newHeaders.push(calc.outputColumn)
          newData = newData.map((row, rowIndex) => {
            try {
              const result = parseFormula(calc.formula, row, headers)
              return [...row, result]
            } catch (error) {
              errors.push({
                row: rowIndex + 2,
                formula: calc.formula,
                value: row,
                error: String(error)
              })
              return [...row, 'ERROR']
            }
          })
        } else if (calc.outputMode === 'replace' && calc.replaceColumn) {
          // 替换列
          const replaceIndex = newHeaders.indexOf(calc.replaceColumn)
          if (replaceIndex !== -1) {
            newData = newData.map((row, rowIndex) => {
              try {
                const result = parseFormula(calc.formula, row, headers)
                const newRow = [...row]
                newRow[replaceIndex] = result
                return newRow
              } catch (error) {
                errors.push({
                  row: rowIndex + 2,
                  formula: calc.formula,
                  value: row,
                  error: String(error)
                })
                return row
              }
            })
          }
        }
      })

      const timeElapsed = Date.now() - startTime
      const successRows = data.length - errors.length

      const calcResult: CalculationResult = {
        totalRows: data.length,
        successRows,
        errorRows: errors.length,
        errors,
        timeElapsed
      }

      setResult(calcResult)

      // 准备Excel数据
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.aoa_to_sheet([newHeaders, ...newData])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

      const fileName = `${file.name.replace(/\.\w+$/, '')}_calculated.xlsx`

      // 保存数据供下载
      setCalculatedData({ workbook, fileName })

      success('计算完成', [
        { label: '总行数', value: calcResult.totalRows },
        { label: '成功', value: calcResult.successRows, important: true },
        { label: '错误', value: calcResult.errorRows },
        { label: '耗时', value: `${calcResult.timeElapsed}ms` }
      ])
    } catch (err) {
      error('计算失败', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * 下载计算结果
   */
  const handleDownload = () => {
    if (!calculatedData) return

    const buffer = XLSX.write(calculatedData.workbook, { type: 'array', bookType: 'xlsx' })
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = calculatedData.fileName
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

      {/* 文件信息 */}
      {file && (
        <div className="border border-gray-200 rounded p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {data.length} 行 × {headers.length} 列
              </p>
              <p className="text-xs text-gray-400 mt-1">
                列: {headers.join(', ')}
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null)
                setHeaders([])
                setData([])
                setCalculations([])
                setResult(null)
              }}
              className="text-sm text-red-600 hover:text-red-700"
            >
              重新上传
            </button>
          </div>
        </div>
      )}

      {/* 计算列表 */}
      {file && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <h3 className="font-medium text-gray-900">计算列表</h3>
            <button
              onClick={() => setShowAddCalc(true)}
              className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-4 h-4" />
              <span>添加计算</span>
            </button>
          </div>

          {calculations.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              暂无计算，点击"添加计算"开始
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {calculations.map((calc, idx) => (
                <div key={calc.id} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">#{idx + 1}</span>
                        <span className="font-medium text-gray-900">{calc.name}</span>
                        <span className="text-sm px-2 py-0.5 bg-blue-100 text-blue-700 rounded">
                          {FORMULA_TEMPLATES[calc.type].label}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 mt-2 font-mono bg-gray-50 px-2 py-1 rounded">
                        {calc.formula}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        输出: {calc.outputMode === 'new' ? `新列 "${calc.outputColumn}"` : `替换列 "${calc.replaceColumn}"`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setEditingCalc(calc)}
                        className="p-2 hover:bg-gray-100 rounded text-sm text-gray-600"
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => deleteCalculation(calc.id)}
                        className="p-2 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 开始计算 */}
      {file && calculations.length > 0 && !result && (
        <button
          onClick={handleCalculate}
          disabled={processing}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
        >
          <Play className="w-5 h-5" />
          <span>{processing ? '计算中...' : '开始计算'}</span>
        </button>
      )}

      {/* 计算结果 */}
      {result && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <h3 className="font-medium text-gray-900">计算结果</h3>
            <button
              onClick={() => {
                setResult(null)
                setCalculatedData(null)
              }}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              重新计算
            </button>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="text-center">
                <p className="text-2xl font-light text-gray-900">{result.totalRows}</p>
                <p className="text-sm text-gray-500 mt-1">总行数</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-green-600">{result.successRows}</p>
                <p className="text-sm text-gray-500 mt-1">成功</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-red-600">{result.errorRows}</p>
                <p className="text-sm text-gray-500 mt-1">错误</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-blue-600">{result.timeElapsed}ms</p>
                <p className="text-sm text-gray-500 mt-1">耗时</p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="mb-6 p-4 bg-red-50 rounded">
                <p className="text-sm font-medium text-red-900 mb-2">错误详情：</p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {result.errors.slice(0, 10).map((err, idx) => (
                    <p key={idx} className="text-xs text-red-700">
                      行 {err.row}: {err.error}
                    </p>
                  ))}
                  {result.errors.length > 10 && (
                    <p className="text-xs text-red-600">还有 {result.errors.length - 10} 个错误...</p>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleDownload}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded font-medium transition-colors flex items-center justify-center space-x-2"
            >
              <Download className="w-5 h-5" />
              <span>下载计算结果</span>
            </button>
          </div>
        </div>
      )}

      {/* 添加计算对话框 */}
      {showAddCalc && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px]">
            <h3 className="text-lg font-medium text-gray-900 mb-4">选择计算类型</h3>
            <div className="space-y-3">
              {Object.entries(FORMULA_TEMPLATES).map(([type, template]) => (
                <button
                  key={type}
                  onClick={() => addCalculation(type as FormulaType)}
                  className="w-full p-4 border-2 border-gray-200 rounded hover:border-blue-500 transition-colors text-left"
                >
                  <div className="flex items-start space-x-3">
                    <CalcIcon className="w-5 h-5 text-gray-600 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{template.label}</p>
                      <p className="text-sm text-gray-500 mt-1">{template.description}</p>
                      <p className="text-xs text-gray-400 font-mono mt-1">{template.example}</p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowAddCalc(false)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑计算对话框 */}
      {editingCalc && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px]">
            <h3 className="text-lg font-medium text-gray-900 mb-4">编辑计算</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">名称</label>
                <input
                  type="text"
                  value={editingCalc.name}
                  onChange={(e) => setEditingCalc({ ...editingCalc, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  公式（使用 {'{列名}'} 引用列）
                </label>
                <textarea
                  value={editingCalc.formula}
                  onChange={(e) => setEditingCalc({ ...editingCalc, formula: e.target.value })}
                  rows={3}
                  placeholder="例如: {销售额} * {数量}"
                  className="w-full px-3 py-2 border border-gray-300 rounded font-mono text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">输出方式</label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={editingCalc.outputMode === 'new'}
                      onChange={() => setEditingCalc({ ...editingCalc, outputMode: 'new' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">新增列</span>
                  </label>
                  {editingCalc.outputMode === 'new' && (
                    <input
                      type="text"
                      value={editingCalc.outputColumn}
                      onChange={(e) => setEditingCalc({ ...editingCalc, outputColumn: e.target.value })}
                      placeholder="新列名"
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  )}

                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={editingCalc.outputMode === 'replace'}
                      onChange={() => setEditingCalc({ ...editingCalc, outputMode: 'replace' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">替换现有列</span>
                  </label>
                  {editingCalc.outputMode === 'replace' && (
                    <select
                      value={editingCalc.replaceColumn || ''}
                      onChange={(e) => setEditingCalc({ ...editingCalc, replaceColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">选择要替换的列</option>
                      {headers.map((header, idx) => (
                        <option key={idx} value={header}>{header}</option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setEditingCalc(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={() => updateCalculation(editingCalc)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

