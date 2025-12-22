import { useState } from 'react'
import * as XLSX from 'xlsx'
import { Plus, Trash2, Play, Settings2, Download } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import type { ColumnConfig, DataType } from './types'
import { useTranslation } from '../../i18n'

// 中文姓氏
const SURNAMES = ['王', '李', '张', '刘', '陈', '杨', '黄', '赵', '吴', '周', '徐', '孙', '马', '朱', '胡', '郭', '何', '高', '林', '罗', '郑', '梁', '谢', '宋', '唐', '许', '韩', '冯', '邓', '曹', '彭', '曾', '肖', '田', '董', '袁', '潘', '于', '蒋', '蔡', '余', '杜', '叶', '程', '魏', '苏', '吕', '丁', '任']

const GIVEN_NAMES = ['伟', '芳', '娜', '敏', '静', '丽', '强', '磊', '军', '洋', '勇', '艳', '杰', '涛', '明', '超', '秀英', '桂英', '海燕', '玉兰', '建华', '文华', '志强', '金凤', '玉梅', '秀兰', '丽娟', '雪梅', '春梅', '桂兰']

// 英文名
const FIRST_NAMES = ['James', 'John', 'Robert', 'Michael', 'William', 'David', 'Richard', 'Joseph', 'Thomas', 'Mary', 'Patricia', 'Jennifer', 'Linda', 'Elizabeth', 'Barbara', 'Susan', 'Jessica', 'Sarah', 'Karen', 'Nancy']

const LAST_NAMES = ['Smith', 'Johnson', 'Williams', 'Brown', 'Jones', 'Garcia', 'Miller', 'Davis', 'Rodriguez', 'Martinez', 'Hernandez', 'Lopez', 'Gonzalez', 'Wilson', 'Anderson', 'Thomas', 'Taylor', 'Moore', 'Jackson', 'Martin']

// 公司后缀
const COMPANY_SUFFIXES = ['科技有限公司', '网络科技有限公司', '信息技术有限公司', '电子商务有限公司', '贸易有限公司', '实业有限公司', '投资有限公司', '咨询有限公司', '文化传播有限公司', '教育科技有限公司']

const COMPANY_PREFIXES = ['腾讯', '阿里', '百度', '京东', '美团', '字节跳动', '华为', '小米', '网易', '新浪', '搜狐', '360', '滴滴', '拼多多', '快手']

// 省市
const PROVINCES = ['北京市', '上海市', '广东省', '浙江省', '江苏省', '山东省', '四川省', '湖北省', '河南省', '湖南省', '福建省', '安徽省', '河北省', '陕西省', '黑龙江省', '辽宁省', '江西省', '重庆市', '天津市', '云南省']

const CITIES = ['海淀区', '朝阳区', '浦东新区', '黄浦区', '天河区', '越秀区', '西湖区', '滨江区', '鼓楼区', '玄武区', '历下区', '市中区', '武侯区', '锦江区']

const STREETS = ['中山路', '人民路', '建设路', '解放路', '和平路', '新华路', '胜利路', '光明路', '幸福路', '文化路']

export default function ExcelGenerator() {
  const { success, error } = useNotification()
  const { t } = useTranslation()
  const [columns, setColumns] = useState<ColumnConfig[]>([])
  const [rowCount, setRowCount] = useState(100)
  const [processing, setProcessing] = useState(false)
  const [editingColumn, setEditingColumn] = useState<ColumnConfig | null>(null)
  const [generatedData, setGeneratedData] = useState<{ workbook: XLSX.WorkBook; fileName: string; stats: { rows: number; columns: number; time: number } } | null>(null)

  /**
   * 添加列
   */
  const addColumn = () => {
    const newColumn: ColumnConfig = {
      id: Date.now().toString(),
      name: `Column ${columns.length + 1}`,
      type: 'name_cn',
      config: {}
    }
    setColumns([...columns, newColumn])
    // 配置变化，清空旧结果
    setGeneratedData(null)
  }

  /**
   * 删除列
   */
  const deleteColumn = (id: string) => {
    setColumns(columns.filter(c => c.id !== id))
    // 配置变化，清空旧结果
    setGeneratedData(null)
  }

  /**
   * 更新列
   */
  const updateColumn = (updated: ColumnConfig) => {
    setColumns(columns.map(c => c.id === updated.id ? updated : c))
    setEditingColumn(null)
    // 配置变化，清空旧结果
    setGeneratedData(null)
  }

  /**
   * 生成随机数
   */
  const randomInt = (min: number, max: number) => {
    return Math.floor(Math.random() * (max - min + 1)) + min
  }

  /**
   * 生成随机日期
   */
  const randomDate = (start: Date, end: Date) => {
    return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()))
  }

  /**
   * 生成数据
   */
  const generateValue = (column: ColumnConfig): any => {
    switch (column.type) {
      case 'name_cn':
        return SURNAMES[randomInt(0, SURNAMES.length - 1)] + 
               GIVEN_NAMES[randomInt(0, GIVEN_NAMES.length - 1)]
      
      case 'name_en':
        return `${FIRST_NAMES[randomInt(0, FIRST_NAMES.length - 1)]} ${LAST_NAMES[randomInt(0, LAST_NAMES.length - 1)]}`
      
      case 'phone':
        return `1${randomInt(3, 9)}${randomInt(0, 9)}${String(randomInt(0, 99999999)).padStart(8, '0')}`
      
      case 'email': {
        const name = `user${randomInt(1000, 9999)}`
        const domains = ['gmail.com', 'qq.com', '163.com', 'outlook.com', 'sina.com']
        return `${name}@${domains[randomInt(0, domains.length - 1)]}`
      }
      
      case 'idcard': {
        const areaCode = `${randomInt(110000, 659000)}`
        const birth = `${randomInt(1960, 2005)}${String(randomInt(1, 12)).padStart(2, '0')}${String(randomInt(1, 28)).padStart(2, '0')}`
        const seq = String(randomInt(0, 999)).padStart(3, '0')
        return areaCode + birth + seq + randomInt(0, 9)
      }
      
      case 'address':
        return `${PROVINCES[randomInt(0, PROVINCES.length - 1)]}${CITIES[randomInt(0, CITIES.length - 1)]}${STREETS[randomInt(0, STREETS.length - 1)]}${randomInt(1, 999)}号`
      
      case 'company':
        return `${COMPANY_PREFIXES[randomInt(0, COMPANY_PREFIXES.length - 1)]}${COMPANY_SUFFIXES[randomInt(0, COMPANY_SUFFIXES.length - 1)]}`
      
      case 'number': {
        const min = column.config.min ?? 0
        const max = column.config.max ?? 100
        const decimals = column.config.decimals ?? 0
        const value = Math.random() * (max - min) + min
        return decimals > 0 ? Number(value.toFixed(decimals)) : Math.floor(value)
      }
      
      case 'date': {
        const start = column.config.startDate ? new Date(column.config.startDate) : new Date(2020, 0, 1)
        const end = column.config.endDate ? new Date(column.config.endDate) : new Date()
        const date = randomDate(start, end)
        const format = column.config.format || 'YYYY-MM-DD'
        
        if (format === 'YYYY-MM-DD') {
          return date.toISOString().split('T')[0]
        } else if (format === 'YYYY/MM/DD') {
          return date.toISOString().split('T')[0].replace(/-/g, '/')
        } else {
          return date.toISOString()
        }
      }
      
      case 'text': {
        const minLen = column.config.minLength ?? 5
        const maxLen = column.config.maxLength ?? 20
        const len = randomInt(minLen, maxLen)
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
        return Array.from({ length: len }, () => chars[randomInt(0, chars.length - 1)]).join('')
      }
      
      case 'boolean':
        return Math.random() > 0.5
      
      case 'uuid':
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
          const r = Math.random() * 16 | 0
          const v = c === 'x' ? r : (r & 0x3 | 0x8)
          return v.toString(16)
        })
      
      case 'custom': {
        const list = column.config.customList || []
        return list.length > 0 ? list[randomInt(0, list.length - 1)] : ''
      }
      
      default:
        return ''
    }
  }

  /**
   * 批量生成
   */
  const handleGenerate = () => {
    if (columns.length === 0) {
      error('Configuration error', 'Please add at least one column')
      return
    }

    setProcessing(true)

    try {
      const startTime = Date.now()
      const headers = columns.map(c => c.name)
      const data: any[][] = []

      for (let i = 0; i < rowCount; i++) {
        const row = columns.map(col => generateValue(col))
        data.push(row)
      }

      const timeElapsed = Date.now() - startTime

      // 准备Excel数据
      const workbook = XLSX.utils.book_new()
      const worksheet = XLSX.utils.aoa_to_sheet([headers, ...data])
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Generated Data')

      const fileName = t('ui.common.testDataFileName').replace('{rows}', String(rowCount)).replace('{timestamp}', String(Date.now()))

      // 保存数据供下载
      setGeneratedData({
        workbook,
        fileName,
        stats: { rows: rowCount, columns: columns.length, time: timeElapsed }
      })

      success('Generation successful', [
        { label: 'Rows', value: rowCount, important: true },
        { label: 'Columns', value: columns.length },
        { label: 'Time', value: `${timeElapsed}ms` }
      ])
    } catch (err) {
      error('Generation failed', String(err))
    } finally {
      setProcessing(false)
    }
  }

  /**
   * 下载生成的数据
   */
  const handleDownload = () => {
    if (!generatedData) return

    const buffer = XLSX.write(generatedData.workbook, { type: 'array', bookType: 'xlsx' })
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = generatedData.fileName
    a.click()
    URL.revokeObjectURL(url)
  }

  /**
   * 获取类型名称
   */
  const getTypeName = (type: DataType): string => {
    const names: Record<DataType, string> = {
      name_cn: 'Chinese Name',
      name_en: 'English Name',
      phone: 'Phone Number',
      email: 'Email',
      idcard: 'ID Card',
      address: 'Address',
      company: 'Company Name',
      number: 'Random Number',
      date: 'Date',
      text: 'Random Text',
      boolean: 'Boolean',
      uuid: 'UUID',
      custom: 'Custom List'
    }
    return names[type]
  }

  return (
    <div className="space-y-6">
      {/* 行数配置 */}
      <div className="border border-gray-200 rounded p-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Rows to Generate
        </label>
        <div className="flex items-center space-x-4">
          <input
            type="range"
            min="10"
            max="10000"
            step="10"
            value={rowCount}
            onChange={(e) => {
              setRowCount(Number(e.target.value))
              // 行数变化，清空旧结果
              setGeneratedData(null)
            }}
            className="flex-1"
          />
          <input
            type="number"
            value={rowCount}
            onChange={(e) => {
              setRowCount(Number(e.target.value) || 10)
              // 行数变化，清空旧结果
              setGeneratedData(null)
            }}
            min="1"
            max="100000"
            className="w-32 px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      {/* 列配置 */}
      <div className="border border-gray-200 rounded">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
          <h3 className="font-medium text-gray-900">Column Configuration</h3>
          <button
            onClick={addColumn}
            className="flex items-center space-x-1 text-sm text-blue-600 hover:text-blue-700"
          >
            <Plus className="w-4 h-4" />
            <span>Add Column</span>
          </button>
        </div>

        {columns.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No column configuration yet, click "Add Column" to start
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {columns.map((column, idx) => (
              <div key={column.id} className="p-4 hover:bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4 flex-1">
                    <span className="text-sm text-gray-500 w-8">{idx + 1}</span>
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{column.name}</p>
                      <p className="text-sm text-gray-500">{getTypeName(column.type)}</p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setEditingColumn(column)}
                      className="p-2 hover:bg-gray-100 rounded"
                    >
                      <Settings2 className="w-4 h-4 text-gray-600" />
                    </button>
                    <button
                      onClick={() => deleteColumn(column.id)}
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

      {/* 生成按钮 */}
      {columns.length > 0 && !generatedData && (
        <button
          onClick={handleGenerate}
          disabled={processing}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded font-medium transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
        >
          <Play className="w-5 h-5" />
          <span>{processing ? t('ui.common.processing') : `Generate ${rowCount} rows of test data`}</span>
        </button>
      )}

      {/* 结果展示和下载 */}
      {generatedData && (
        <div className="border border-gray-200 rounded p-6 bg-green-50">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-green-900 mb-2">✓ Data Generation Complete</h3>
              <div className="space-y-1 text-sm text-gray-700">
                <p><span className="font-medium">Rows:</span> {generatedData.stats.rows}</p>
                <p><span className="font-medium">Columns:</span> {generatedData.stats.columns}</p>
                <p><span className="font-medium">Time:</span> {generatedData.stats.time}ms</p>
              </div>
            </div>
            <button
              onClick={() => setGeneratedData(null)}
              className="text-sm text-gray-500 hover:text-gray-700"
            >
              Regenerate
            </button>
          </div>
          
          <button
            onClick={handleDownload}
            className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded font-medium transition-colors flex items-center justify-center space-x-2"
          >
            <Download className="w-5 h-5" />
            <span>{t('ui.common.download')} Excel File</span>
          </button>
        </div>
      )}

      {/* 编辑列对话框 */}
      {editingColumn && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-[500px] max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Edit Column Configuration</h3>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Column Name</label>
                <input
                  type="text"
                  value={editingColumn.name}
                  onChange={(e) => setEditingColumn({ ...editingColumn, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Data Type</label>
                <select
                  value={editingColumn.type}
                  onChange={(e) => setEditingColumn({ ...editingColumn, type: e.target.value as DataType, config: {} })}
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                >
                  <option value="name_cn">Chinese Name</option>
                  <option value="name_en">English Name</option>
                  <option value="phone">Phone Number</option>
                  <option value="email">{t('ui.common.email')}</option>
                  <option value="idcard">{t('ui.common.idCard')}</option>
                  <option value="address">{t('ui.common.address')}</option>
                  <option value="company">{t('ui.common.company')}</option>
                  <option value="number">{t('ui.common.randomNumber')}</option>
                  <option value="date">{t('ui.common.date')}</option>
                  <option value="text">{t('ui.common.randomText')}</option>
                  <option value="boolean">{t('ui.common.boolean')}</option>
                  <option value="uuid">UUID</option>
                  <option value="custom">{t('ui.common.customList')}</option>
                </select>
              </div>

              {/* 数字配置 */}
              {editingColumn.type === 'number' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.minValue')}</label>
                      <input
                        type="number"
                        value={editingColumn.config.min ?? 0}
                        onChange={(e) => setEditingColumn({
                          ...editingColumn,
                          config: { ...editingColumn.config, min: Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.maxValue')}</label>
                      <input
                        type="number"
                        value={editingColumn.config.max ?? 100}
                        onChange={(e) => setEditingColumn({
                          ...editingColumn,
                          config: { ...editingColumn.config, max: Number(e.target.value) }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.decimalPlaces')}</label>
                    <input
                      type="number"
                      value={editingColumn.config.decimals ?? 0}
                      onChange={(e) => setEditingColumn({
                        ...editingColumn,
                        config: { ...editingColumn.config, decimals: Number(e.target.value) }
                      })}
                      min="0"
                      max="10"
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </>
              )}

              {/* 日期配置 */}
              {editingColumn.type === 'date' && (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.startDate')}</label>
                      <input
                        type="date"
                        value={editingColumn.config.startDate || '2020-01-01'}
                        onChange={(e) => setEditingColumn({
                          ...editingColumn,
                          config: { ...editingColumn.config, startDate: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.endDate')}</label>
                      <input
                        type="date"
                        value={editingColumn.config.endDate || new Date().toISOString().split('T')[0]}
                        onChange={(e) => setEditingColumn({
                          ...editingColumn,
                          config: { ...editingColumn.config, endDate: e.target.value }
                        })}
                        className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.dateFormat')}</label>
                    <select
                      value={editingColumn.config.format || 'YYYY-MM-DD'}
                      onChange={(e) => setEditingColumn({
                        ...editingColumn,
                        config: { ...editingColumn.config, format: e.target.value }
                      })}
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    >
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                      <option value="YYYY/MM/DD">YYYY/MM/DD</option>
                      <option value="ISO">ISO 8601</option>
                    </select>
                  </div>
                </>
              )}

              {/* 文本配置 */}
              {editingColumn.type === 'text' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.minLength')}</label>
                    <input
                      type="number"
                      value={editingColumn.config.minLength ?? 5}
                      onChange={(e) => setEditingColumn({
                        ...editingColumn,
                        config: { ...editingColumn.config, minLength: Number(e.target.value) }
                      })}
                      min="1"
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">{t('ui.common.maxLength')}</label>
                    <input
                      type="number"
                      value={editingColumn.config.maxLength ?? 20}
                      onChange={(e) => setEditingColumn({
                        ...editingColumn,
                        config: { ...editingColumn.config, maxLength: Number(e.target.value) }
                      })}
                      min="1"
                      className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}

              {/* 自定义列表 */}
              {editingColumn.type === 'custom' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {t('ui.common.optionList')}
                  </label>
                  <textarea
                    value={(editingColumn.config.customList || []).join('\n')}
                    onChange={(e) => setEditingColumn({
                      ...editingColumn,
                      config: { ...editingColumn.config, customList: e.target.value.split('\n').filter(s => s.trim()) }
                    })}
                    rows={5}
                    placeholder={t('ui.common.optionsExample')}
                    className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end space-x-3">
              <button
                onClick={() => setEditingColumn(null)}
                className="px-4 py-2 border border-gray-300 rounded hover:bg-gray-50"
              >
                {t('ui.common.cancel')}
              </button>
              <button
                onClick={() => updateColumn(editingColumn)}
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

