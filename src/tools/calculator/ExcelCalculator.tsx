import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { Upload, Plus, Play, Trash2, Calculator as CalcIcon, Download } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { CalculationConfig, FormulaType, CalculationResult } from './types'
import { useTranslation } from '../../i18n'

// Preset formula templates
const FORMULA_TEMPLATES: Record<FormulaType, { label: string; example: string; description: string }> = {
  arithmetic: {
    label: 'Arithmetic',
    example: '{A} + {B}',
    description: 'Basic arithmetic operations: add, subtract, multiply, divide'
  },
  percentage: {
    label: 'Percentage',
    example: '{A} / {B} * 100',
    description: 'Calculate percentage'
  },
  growth: {
    label: 'Growth Rate',
    example: '({New} - {Old}) / {Old} * 100',
    description: 'Calculate growth rate (%)'
  },
  ratio: {
    label: 'Ratio',
    example: '{Part} / {Total} * 100',
    description: 'Calculate ratio (%)'
  },
  custom: {
    label: 'Custom',
    example: '{A} * 2 + {B} / 3',
    description: 'Custom formula'
  }
}

export default function ExcelCalculator() {
  const { success, error } = useNotification()
  const { t } = useTranslation()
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
      setResult(null)
    } catch (err) {
      error(t('ui.common.fileReadFailed'), String(err))
    }
  }

  /**
   * Add calculation
   */
  const addCalculation = (type: FormulaType) => {
    const template = FORMULA_TEMPLATES[type]
    const newCalc: CalculationConfig = {
      id: Date.now().toString(),
      name: `Calculation ${calculations.length + 1}`,
      type,
      formula: template.example,
      outputColumn: 'Calculation Result',
      outputMode: 'new'
    }
    setCalculations([...calculations, newCalc])
    setShowAddCalc(false)
    // Configuration changed, clear old results
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * Delete calculation
   */
  const deleteCalculation = (id: string) => {
    setCalculations(calculations.filter(c => c.id !== id))
    // Configuration changed, clear old results
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * Update calculation
   */
  const updateCalculation = (updated: CalculationConfig) => {
    setCalculations(calculations.map(c => c.id === updated.id ? updated : c))
    setEditingCalc(null)
    // Configuration changed, clear old results
    setResult(null)
    setCalculatedData(null)
  }

  /**
   * Parse formula
   */
  const parseFormula = (formula: string, row: any[], headers: string[]): number => {
    let expression = formula

    // Replace column references {columnName} with actual values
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
          throw new Error(`Column "${columnName}" does not exist`)
        }
      })
    }

    // Calculate expression
    try {
      // Use Function constructor to safely evaluate expression
      const result = new Function(`return ${expression}`)()
      return Number(result)
    } catch (error) {
      throw new Error(`Formula calculation error: ${error}`)
    }
  }

  /**
   * Execute calculations
   */
  const handleCalculate = () => {
    if (!file || headers.length === 0 || data.length === 0) {
      error('Operation error', 'Please upload file first')
      return
    }

    if (calculations.length === 0) {
      error('Configuration error', 'Please add at least one calculation')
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
          // Add new column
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
          // Replace column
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

      // Prepare Excel data
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.aoa_to_sheet([newHeaders, ...newData])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1')

      const fileName = `${file.name.replace(/\.\w+$/, '')}_calculated.xlsx`

      // Save data for download
      setCalculatedData({ workbook, fileName })

      success('Calculation completed', [
        { label: 'Total Rows', value: calcResult.totalRows },
        { label: t('ui.common.success'), value: calcResult.successRows, important: true },
        { label: t('ui.common.error'), value: calcResult.errorRows },
        { label: 'Time', value: `${calcResult.timeElapsed}ms` }
      ])
    } catch (err) {
      error('Calculation failed', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * Download calculation results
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

      {/* File info */}
      {file && (
        <div className="border border-gray-200 rounded p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {data.length} rows × {headers.length} columns
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Columns: {headers.join(', ')}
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
              {t('ui.common.reset')}
            </button>
          </div>
        </div>
      )}

      {/* Calculation list */}
      {file && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <h3 className="font-medium text-gray-900">Calculation List</h3>
            <button
              onClick={() => setShowAddCalc(true)}
              className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-4 h-4" />
              <span>Add Calculation</span>
            </button>
          </div>

          {calculations.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No calculations yet, click "Add Calculation" to start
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
                        Output: {calc.outputMode === 'new' ? `New Column "${calc.outputColumn}"` : `Replace Column "${calc.replaceColumn}"`}
                      </p>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setEditingCalc(calc)}
                        className="p-2 hover:bg-gray-100 rounded text-sm text-gray-600"
                      >
                        Edit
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

      {/* Start calculation */}
      {file && calculations.length > 0 && !result && (
        <button
          onClick={handleCalculate}
          disabled={processing}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
        >
          <Play className="w-5 h-5" />
          <span>{processing ? t('ui.common.processing') : 'Start Calculation'}</span>
        </button>
      )}

      {/* Calculation results */}
      {result && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <h3 className="font-medium text-gray-900">Calculation Results</h3>
            <button
              onClick={() => {
                setResult(null)
                setCalculatedData(null)
              }}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Recalculate
            </button>
          </div>
          <div className="p-6">
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div className="text-center">
                <p className="text-2xl font-light text-gray-900">{result.totalRows}</p>
                <p className="text-sm text-gray-500 mt-1">Total Rows</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-green-600">{result.successRows}</p>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.success')}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-red-600">{result.errorRows}</p>
                <p className="text-sm text-gray-500 mt-1">{t('ui.common.error')}</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-light text-blue-600">{result.timeElapsed}ms</p>
                <p className="text-sm text-gray-500 mt-1">Time</p>
              </div>
            </div>

            {result.errors.length > 0 && (
              <div className="mb-6 p-4 bg-red-50 rounded">
                <p className="text-sm font-medium text-red-900 mb-2">Error Details:</p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {result.errors.slice(0, 10).map((err, idx) => (
                    <p key={idx} className="text-xs text-red-700">
                      Row {err.row}: {err.error}
                    </p>
                  ))}
                  {result.errors.length > 10 && (
                    <p className="text-xs text-red-600">And {result.errors.length - 10} more errors...</p>
                  )}
                </div>
              </div>
            )}

            <button
              onClick={handleDownload}
              className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded font-medium transition-colors flex items-center justify-center space-x-2"
            >
              <Download className="w-5 h-5" />
              <span>{t('ui.common.download')} Calculation Results</span>
            </button>
          </div>
        </div>
      )}

      {/* Add calculation dialog */}
      {showAddCalc && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px]">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Select Calculation Type</h3>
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
                {t('ui.common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit calculation dialog */}
      {editingCalc && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px]">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Calculation</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Name</label>
                <input
                  type="text"
                  value={editingCalc.name}
                  onChange={(e) => setEditingCalc({ ...editingCalc, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Formula (use {'{Column Name}'} to reference columns)
                </label>
                <textarea
                  value={editingCalc.formula}
                  onChange={(e) => setEditingCalc({ ...editingCalc, formula: e.target.value })}
                  rows={3}
                  placeholder={t('ui.common.formulaExample')}
                  className="w-full px-3 py-2 border border-gray-300 rounded font-mono text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.outputMode')}</label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="radio"
                      checked={editingCalc.outputMode === 'new'}
                      onChange={() => setEditingCalc({ ...editingCalc, outputMode: 'new' })}
                      className="w-4 h-4"
                    />
                    <span className="text-gray-700">{t('ui.common.newColumn')}</span>
                  </label>
                  {editingCalc.outputMode === 'new' && (
                    <input
                      type="text"
                      value={editingCalc.outputColumn}
                      onChange={(e) => setEditingCalc({ ...editingCalc, outputColumn: e.target.value })}
                      placeholder={t('ui.common.newColumnName')}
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
                    <span className="text-gray-700">{t('ui.common.replaceColumn')}</span>
                  </label>
                  {editingCalc.outputMode === 'replace' && (
                    <select
                      value={editingCalc.replaceColumn || ''}
                      onChange={(e) => setEditingCalc({ ...editingCalc, replaceColumn: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="">{t('ui.common.selectColumnToReplace')}</option>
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
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={() => updateCalculation(editingCalc)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                {t('ui.common.save')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

