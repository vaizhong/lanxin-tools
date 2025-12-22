import { useState, useRef } from 'react'
import * as XLSX from 'xlsx'
import { 
  Upload,
  Plus,
  Play,
  Trash2,
  Edit2
} from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { 
  ValidationRule, 
  ValidationResult, 
  ValidationError,
  ValidationType,
  DataType
} from './types'
import { useTranslation } from '../../i18n'

// 预设规则模板 - 这些消息会在组件中通过翻译函数替换
const RULE_TEMPLATES: Record<ValidationType, Partial<ValidationRule>> = {
  required: {
    type: 'required',
    message: 'This field is required',
    config: {}
  },
  type: {
    type: 'type',
    message: 'Invalid data type',
    config: { dataType: 'email' }
  },
  range: {
    type: 'range',
    message: 'Value out of range',
    config: { min: 0, max: 100 }
  },
  length: {
    type: 'length',
    message: 'Length does not meet requirements',
    config: { minLength: 1, maxLength: 100 }
  },
  pattern: {
    type: 'pattern',
    message: 'Invalid format',
    config: { pattern: '' }
  },
  unique: {
    type: 'unique',
    message: 'Duplicate value exists',
    config: {}
  },
  custom: {
    type: 'custom',
      message: 'Custom validation failed',
    config: { customFn: 'return value > 0' }
  }
}

export default function ExcelValidator() {
  const { t } = useTranslation()
  const { success, error } = useNotification()
  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [data, setData] = useState<any[][]>([])
  const [rules, setRules] = useState<ValidationRule[]>([])
  const [result, setResult] = useState<ValidationResult | null>(null)
  const [processing, setProcessing] = useState(false)
  const [showAddRule, setShowAddRule] = useState(false)
  const [editingRule, setEditingRule] = useState<ValidationRule | null>(null)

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
   * 添加规则
   */
  const addRule = (type: ValidationType, column: string) => {
    const template = RULE_TEMPLATES[type]
    const newRule: ValidationRule = {
      id: Date.now().toString(),
      column,
      type,
      enabled: true,
      config: template.config || {},
      message: template.message || t('ui.common.validationFailed')
    }
    setRules([...rules, newRule])
    setShowAddRule(false)
    // 配置变化，清空旧结果
    setResult(null)
  }

  /**
   * 删除规则
   */
  const deleteRule = (ruleId: string) => {
    setRules(rules.filter(r => r.id !== ruleId))
    // 配置变化，清空旧结果
    setResult(null)
  }

  /**
   * 更新规则
   */
  const updateRule = (updatedRule: ValidationRule) => {
    setRules(rules.map(r => r.id === updatedRule.id ? updatedRule : r))
    setEditingRule(null)
    // 配置变化，清空旧结果
    setResult(null)
  }

  /**
   * 创建验证器
   */
  const createValidator = (rule: ValidationRule) => {
    switch (rule.type) {
      case 'required':
        return (value: any) => {
          return value !== null && value !== undefined && String(value).trim() !== ''
        }
      
      case 'type':
        if (rule.config.dataType === 'email') {
          return (value: any) => {
            const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
            return regex.test(String(value))
          }
        }
        if (rule.config.dataType === 'phone') {
          return (value: any) => {
            const regex = /^1[3-9]\d{9}$/
            return regex.test(String(value).replace(/\D/g, ''))
          }
        }
        if (rule.config.dataType === 'url') {
          return (value: any) => {
            try {
              new URL(String(value))
              return true
            } catch {
              return false
            }
          }
        }
        if (rule.config.dataType === 'idcard') {
          return (value: any) => {
            const regex = /^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/
            return regex.test(String(value))
          }
        }
        if (rule.config.dataType === 'number') {
          return (value: any) => !isNaN(Number(value))
        }
        if (rule.config.dataType === 'date') {
          return (value: any) => !isNaN(Date.parse(String(value)))
        }
        return () => true
      
      case 'range':
        return (value: any) => {
          const num = Number(value)
          if (isNaN(num)) return false
          if (rule.config.min !== undefined && num < rule.config.min) return false
          if (rule.config.max !== undefined && num > rule.config.max) return false
          return true
        }
      
      case 'length':
        return (value: any) => {
          const str = String(value)
          if (rule.config.minLength !== undefined && str.length < rule.config.minLength) return false
          if (rule.config.maxLength !== undefined && str.length > rule.config.maxLength) return false
          return true
        }
      
      case 'pattern':
        return (value: any) => {
          try {
            const regex = new RegExp(rule.config.pattern || '')
            return regex.test(String(value))
          } catch {
            return false
          }
        }
      
      case 'unique':
        return null // 需要特殊处理
      
      case 'custom':
        return (value: any) => {
          try {
            const fn = new Function('value', rule.config.customFn || 'return true')
            return !!fn(value)
          } catch {
            return false
          }
        }
      
      default:
        return () => true
    }
  }

  /**
   * 执行验证
   */
  const handleValidate = () => {
    if (!file || headers.length === 0 || data.length === 0) {
      error('Operation error', 'Please upload file first')
      return
    }

    if (rules.filter(r => r.enabled).length === 0) {
      error('Configuration error', 'Please add at least one validation rule')
      return
    }

    setProcessing(true)
    const startTime = Date.now()

    try {
      const errors: ValidationError[] = []
      const errorRowSet = new Set<number>()
      
      // 为每个规则创建验证器
      const validators = rules
        .filter(r => r.enabled)
        .map(rule => ({
          rule,
          colIndex: headers.indexOf(rule.column),
          validator: createValidator(rule)
        }))

      // 唯一性检查
      const uniqueChecks = new Map<string, Map<any, number[]>>()
      validators.forEach(({ rule }) => {
        if (rule.type === 'unique') {
          uniqueChecks.set(rule.column, new Map())
        }
      })

      // 遍历数据行
      data.forEach((row, rowIndex) => {
        validators.forEach(({ rule, colIndex, validator }) => {
          const value = row[colIndex]

          // 唯一性检查
          if (rule.type === 'unique') {
            const uniqueMap = uniqueChecks.get(rule.column)!
            if (uniqueMap.has(value)) {
              uniqueMap.get(value)!.push(rowIndex)
            } else {
              uniqueMap.set(value, [rowIndex])
            }
          } else if (validator) {
            // 其他验证
            if (!validator(value)) {
              errors.push({
                row: rowIndex + 2, // +2 因为有表头，且从1开始
                column: rule.column,
                columnIndex: colIndex,
                rule,
                value,
                message: rule.message,
                severity: 'error'
              })
              errorRowSet.add(rowIndex)
            }
          }
        })
      })

      // 处理唯一性检查结果
      uniqueChecks.forEach((uniqueMap, column) => {
        const rule = validators.find(v => v.rule.column === column && v.rule.type === 'unique')?.rule
        if (!rule) return

        uniqueMap.forEach((rowIndices, value) => {
          if (rowIndices.length > 1) {
            // 只标记第二个及以后的重复行
            rowIndices.slice(1).forEach(rowIndex => {
              errors.push({
                row: rowIndex + 2,
                column,
                columnIndex: headers.indexOf(column),
                rule,
                value,
                message: `${rule.message} (first appeared at row ${rowIndices[0] + 2})`,
                severity: 'error'
              })
              errorRowSet.add(rowIndex)
            })
          }
        })
      })

      const timeElapsed = Date.now() - startTime

      const validationResult: ValidationResult = {
        totalRows: data.length,
        passedRows: data.length - errorRowSet.size,
        errorRows: errorRowSet.size,
        warningRows: 0,
        errors: errors.sort((a, b) => a.row - b.row),
        timeElapsed
      }

      setResult(validationResult)

      success('Validation completed', [
        { label: 'Total Rows', value: validationResult.totalRows },
        { label: 'Passed Rows', value: validationResult.passedRows, important: true },
        { label: 'Error Rows', value: validationResult.errorRows },
        { label: 'Error Count', value: validationResult.errors.length }
      ])
    } catch (err) {
      error('Validation failed', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * 下载结果
   */
  const downloadResults = () => {
    if (!result || !file) return

    const workbook = XLSX.utils.book_new()

    // 1. 错误详情
    const errorData = [
      ['Row', 'Column', 'Error Type', 'Current Value', 'Error Message'],
      ...result.errors.map(err => [
        err.row,
        err.column,
        getRuleTypeName(err.rule.type),
        String(err.value || ''),
        err.message
      ])
    ]
    const errorSheet = XLSX.utils.aoa_to_sheet(errorData)
    XLSX.utils.book_append_sheet(workbook, errorSheet, 'Error Details')

    // 2. 统计报告
    const statsData = [
      ['Data Validation Report'],
      [''],
      ['File Name', file.name],
      ['Total Rows', result.totalRows],
      ['Passed Rows', result.passedRows],
      ['Error Rows', result.errorRows],
      ['Pass Rate', `${((result.passedRows / result.totalRows) * 100).toFixed(2)}%`],
      ['Validation Time', `${result.timeElapsed}ms`],
      [''],
      ['Validation Rules'],
      ...rules.filter(r => r.enabled).map(r => [
        r.column,
        getRuleTypeName(r.type),
        r.message
      ])
    ]
    const statsSheet = XLSX.utils.aoa_to_sheet(statsData)
    XLSX.utils.book_append_sheet(workbook, statsSheet, 'Statistics Report')

    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' })
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `validation_report_${Date.now()}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  /**
   * 获取规则类型名称
   */
  const getRuleTypeName = (type: ValidationType): string => {
    const names: Record<ValidationType, string> = {
      required: 'Required',
      type: 'Data Type',
      range: 'Number Range',
      length: 'Length Limit',
      pattern: 'Regex Pattern',
      unique: 'Unique',
      custom: 'Custom'
    }
    return names[type]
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

      {/* 文件信息 */}
      {file && (
        <div className="border border-gray-200 rounded p-4 bg-gray-50">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">{file.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {data.length} rows × {headers.length} columns
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null)
                setHeaders([])
                setData([])
                setRules([])
                setResult(null)
              }}
              className="text-sm text-red-600 hover:text-red-700"
            >
              {t('ui.common.reUpload')}
            </button>
          </div>
        </div>
      )}

      {/* 验证规则 */}
      {file && (
        <div className="border border-gray-200 rounded">
          <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
            <h3 className="font-medium text-gray-900">Validation Rules</h3>
            <button
              onClick={() => setShowAddRule(true)}
              className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-700"
            >
              <Plus className="w-4 h-4" />
              <span>Add Rule</span>
            </button>
          </div>
          
          {rules.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              {t('ui.common.noValidationRules')}
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {rules.map((rule) => (
                <div key={rule.id} className="p-4 hover:bg-gray-50">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start space-x-3 flex-1">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => {
                          setRules(rules.map(r => 
                            r.id === rule.id ? { ...r, enabled: e.target.checked } : r
                          ))
                        }}
                        className="mt-1 w-4 h-4"
                      />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium text-gray-900">{rule.column}</span>
                          <span className="text-sm text-gray-500">-</span>
                          <span className="text-sm text-gray-600">{getRuleTypeName(rule.type)}</span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">{rule.message}</p>
                        {rule.type === 'type' && rule.config.dataType && (
                          <p className="text-xs text-gray-400 mt-1">Type: {rule.config.dataType}</p>
                        )}
                        {rule.type === 'range' && (
                          <p className="text-xs text-gray-400 mt-1">
                            {t('ui.common.rangeLabel')}: {rule.config.min ?? '∞'} ~ {rule.config.max ?? '∞'}
                          </p>
                        )}
                        {rule.type === 'length' && (
                          <p className="text-xs text-gray-400 mt-1">
                            Length: {rule.config.minLength ?? 0} ~ {rule.config.maxLength ?? '∞'}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => setEditingRule(rule)}
                        className="p-2 hover:bg-gray-100 rounded"
                      >
                        <Edit2 className="w-4 h-4 text-gray-600" />
                      </button>
                      <button
                        onClick={() => deleteRule(rule.id)}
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

      {/* 开始验证 */}
      {file && rules.filter(r => r.enabled).length > 0 && (
        <button
          onClick={handleValidate}
          disabled={processing}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
        >
          <Play className="w-5 h-5" />
          <span>{processing ? t('ui.common.processing') : 'Start Validation'}</span>
        </button>
      )}

      {/* 验证结果 */}
      {result && (
        <div className="space-y-4">
          {/* 统计卡片 */}
          <div className="grid grid-cols-4 gap-4">
            <div className="border border-gray-200 rounded p-4 text-center">
              <p className="text-2xl font-light text-gray-900">{result.totalRows}</p>
              <p className="text-sm text-gray-500 mt-1">{t('ui.common.totalRowsLabel2')}</p>
            </div>
            <div className="border border-green-200 rounded p-4 text-center bg-green-50">
              <p className="text-2xl font-light text-green-600">{result.passedRows}</p>
              <p className="text-sm text-gray-500 mt-1">Passed</p>
            </div>
            <div className="border border-red-200 rounded p-4 text-center bg-red-50">
              <p className="text-2xl font-light text-red-600">{result.errorRows}</p>
              <p className="text-sm text-gray-500 mt-1">{t('ui.common.errorRows')}</p>
            </div>
            <div className="border border-blue-200 rounded p-4 text-center bg-blue-50">
              <p className="text-2xl font-light text-blue-600">
                {((result.passedRows / result.totalRows) * 100).toFixed(1)}%
              </p>
              <p className="text-sm text-gray-500 mt-1">Pass Rate</p>
            </div>
          </div>

          {/* 错误详情 */}
          {result.errors.length > 0 && (
            <div className="border border-gray-200 rounded">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <h3 className="font-medium text-gray-900">Error Details ({result.errors.length})</h3>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 sticky top-0">
                    <tr className="border-b border-gray-200">
                      <th className="px-4 py-2 text-left font-medium text-gray-900">Row</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-900">Column</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-900">Error Type</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-900">Current Value</th>
                      <th className="px-4 py-2 text-left font-medium text-gray-900">Error Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.errors.map((err, idx) => (
                      <tr key={idx} className="border-b border-gray-100 hover:bg-gray-50">
                        <td className="px-4 py-2 text-gray-700">{err.row}</td>
                        <td className="px-4 py-2 text-gray-700">{err.column}</td>
                        <td className="px-4 py-2 text-gray-700">{getRuleTypeName(err.rule.type)}</td>
                        <td className="px-4 py-2 text-gray-700">{String(err.value || '')}</td>
                        <td className="px-4 py-2 text-gray-700">{err.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 下载按钮 */}
          <button
            onClick={downloadResults}
            className="w-full bg-gray-900 hover:bg-gray-800 text-white py-4 rounded font-medium transition-colors"
          >
            {t('ui.common.download')} Validation Report
          </button>
        </div>
      )}

      {/* 添加规则对话框 */}
      {showAddRule && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px] max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Add Validation Rule</h3>
            
            <div className="space-y-4">
              {headers.map((header) => (
                <div key={header} className="border border-gray-200 rounded p-3">
                  <p className="font-medium text-gray-900 mb-2">{header}</p>
                  <div className="grid grid-cols-2 gap-2">
                    {Object.keys(RULE_TEMPLATES).map((type) => (
                      <button
                        key={type}
                        onClick={() => addRule(type as ValidationType, header)}
                        className="px-3 py-2 text-sm border border-gray-300 rounded hover:bg-gray-50 transition-colors text-left"
                      >
                        {getRuleTypeName(type as ValidationType)}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setShowAddRule(false)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 编辑规则对话框 */}
      {editingRule && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Rule</h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Error Message</label>
                <input
                  type="text"
                  value={editingRule.message}
                  onChange={(e) => setEditingRule({ ...editingRule, message: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>

              {editingRule.type === 'type' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Data Type</label>
                  <select
                    value={editingRule.config.dataType}
                    onChange={(e) => setEditingRule({
                      ...editingRule,
                      config: { ...editingRule.config, dataType: e.target.value as DataType }
                    })}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                  >
                    <option value="email">Email</option>
                    <option value="phone">Phone Number</option>
                    <option value="url">URL</option>
                    <option value="idcard">ID Card</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                  </select>
                </div>
              )}

              {editingRule.type === 'range' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Min Value</label>
                    <input
                      type="number"
                      value={editingRule.config.min ?? ''}
                      onChange={(e) => setEditingRule({
                        ...editingRule,
                        config: { ...editingRule.config, min: e.target.value ? Number(e.target.value) : undefined }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Max Value</label>
                    <input
                      type="number"
                      value={editingRule.config.max ?? ''}
                      onChange={(e) => setEditingRule({
                        ...editingRule,
                        config: { ...editingRule.config, max: e.target.value ? Number(e.target.value) : undefined }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {editingRule.type === 'length' && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Min Length</label>
                    <input
                      type="number"
                      value={editingRule.config.minLength ?? ''}
                      onChange={(e) => setEditingRule({
                        ...editingRule,
                        config: { ...editingRule.config, minLength: e.target.value ? Number(e.target.value) : undefined }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Max Length</label>
                    <input
                      type="number"
                      value={editingRule.config.maxLength ?? ''}
                      onChange={(e) => setEditingRule({
                        ...editingRule,
                        config: { ...editingRule.config, maxLength: e.target.value ? Number(e.target.value) : undefined }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {editingRule.type === 'pattern' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Regular Expression</label>
                  <input
                    type="text"
                    value={editingRule.config.pattern ?? ''}
                    onChange={(e) => setEditingRule({
                      ...editingRule,
                      config: { ...editingRule.config, pattern: e.target.value }
                    })}
                    placeholder={t('ui.common.regexExample')}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {editingRule.type === 'custom' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Custom Function (return true/false)
                  </label>
                  <textarea
                    value={editingRule.config.customFn ?? ''}
                    onChange={(e) => setEditingRule({
                      ...editingRule,
                      config: { ...editingRule.config, customFn: e.target.value }
                    })}
                    placeholder={t('ui.common.functionExample')}
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500 font-mono text-sm"
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setEditingRule(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={() => updateRule(editingRule)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

