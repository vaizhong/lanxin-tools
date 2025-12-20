import { useState } from 'react'
import { FileText, Code, Settings, GitCompare, Copy, Check } from 'lucide-react'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'
import { computeDiff, exportToHTML, exportToText, downloadFile } from './utils'
import type { DiffConfig, DiffResult, ExportFormat } from './types'

export default function TextDiff() {
  const { success, error } = useNotification()
  const { t } = useTranslation()
  
  // 文本输入
  const [oldText, setOldText] = useState('')
  const [newText, setNewText] = useState('')
  
  // 对比配置
  const [config, setConfig] = useState<DiffConfig>({
    mode: 'side-by-side',
    ignoreWhitespace: false,
    ignoreCase: false,
    ignoreLineEndings: false,
    contextLines: 3,
    showLineNumbers: true,
    wordWrap: true,
  })
  
  // 对比结果
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  
  // 复制状态
  const [copied, setCopied] = useState<string | null>(null)
  
  // 执行对比
  const handleCompare = () => {
    if (!oldText && !newText) {
      error(t('ui.common.pleaseEnterText'))
      return
    }
    
    try {
      const result = computeDiff(oldText, newText, config)
      setDiffResult(result)
      success(t('ui.common.compareComplete'), [
        { label: t('ui.common.totalLines'), value: result.statistics.totalLines.toString() },
        { label: t('ui.common.addedLines'), value: `${result.statistics.addedLines} ${t('ui.common.lines')}` },
        { label: t('ui.common.deletedLines'), value: `${result.statistics.deletedLines} ${t('ui.common.lines')}` },
        { label: t('ui.common.modifiedLines'), value: `${result.statistics.modifiedLines} ${t('ui.common.lines')}` },
      ])
    } catch (err) {
      error(t('ui.common.compareFailed'), err instanceof Error ? err.message : t('ui.common.unknownError'))
    }
  }
  
  // 复制文本
  const handleCopy = (text: string, type: 'old' | 'new') => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(type)
      setTimeout(() => setCopied(null), 2000)
      success(t('ui.common.copiedToClipboard'))
    }).catch(() => {
      error(t('ui.common.copyFailed'))
    })
  }
  
  // 导出结果
  const handleExport = (format: ExportFormat) => {
    if (!diffResult) return
    
    try {
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, -5)
      
      switch (format) {
        case 'html':
          const html = exportToHTML(diffResult, config)
          downloadFile(html, `diff-${timestamp}.html`, 'text/html')
          break
        case 'txt':
          const txt = exportToText(diffResult, config)
          downloadFile(txt, `diff-${timestamp}.txt`, 'text/plain')
          break
        case 'json':
          const json = JSON.stringify(diffResult, null, 2)
          downloadFile(json, `diff-${timestamp}.json`, 'application/json')
          break
      }
      
      success('Export successful', [
        { label: 'Format', value: format.toUpperCase() },
      ])
    } catch (err) {
      error('Export failed', err instanceof Error ? err.message : t('ui.common.unknownError'))
    }
  }
  
  // 渲染差异块
  const renderDiffBlock = (text: string, type: 'equal' | 'delete' | 'insert') => {
    if (type === 'equal') {
      return <span className="text-gray-900">{text}</span>
    } else if (type === 'delete') {
      return <span className="bg-red-100 text-red-800 line-through">{text}</span>
    } else {
      return <span className="bg-green-100 text-green-800">{text}</span>
    }
  }
  
  // 渲染行内差异
  const renderInlineDiff = (changes: Array<{ type: 'equal' | 'delete' | 'insert'; text: string }>) => {
    return changes.map((change, index) => (
      <span key={index}>
        {renderDiffBlock(change.text, change.type)}
      </span>
    ))
  }
  
  return (
    <div className="space-y-6">
      {/* 配置区域 */}
      <div className="border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold">Diff Configuration</h3>
          <Settings size={16} className="text-gray-400" />
        </div>
        
        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block mb-1 text-gray-600">Diff Mode</label>
            <select
              value={config.mode}
              onChange={(e) => setConfig(prev => ({ ...prev, mode: e.target.value as any }))}
              className="w-full px-2 py-1 border border-gray-300"
            >
              <option value="side-by-side">Side by Side</option>
              <option value="unified">Unified View</option>
              <option value="inline">Inline</option>
            </select>
          </div>
          
          <div className="space-y-2">
            <label className="block text-gray-600">Options</label>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ignoreWhitespace"
                checked={config.ignoreWhitespace}
                onChange={(e) => setConfig(prev => ({ ...prev, ignoreWhitespace: e.target.checked }))}
                className="w-4 h-4"
              />
              <label htmlFor="ignoreWhitespace" className="text-gray-600">Ignore Whitespace</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="ignoreCase"
                checked={config.ignoreCase}
                onChange={(e) => setConfig(prev => ({ ...prev, ignoreCase: e.target.checked }))}
                className="w-4 h-4"
              />
              <label htmlFor="ignoreCase" className="text-gray-600">Ignore Case</label>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="showLineNumbers"
                checked={config.showLineNumbers}
                onChange={(e) => setConfig(prev => ({ ...prev, showLineNumbers: e.target.checked }))}
                className="w-4 h-4"
              />
              <label htmlFor="showLineNumbers" className="text-gray-600">显示行号</label>
            </div>
          </div>
        </div>
        
        <div className="mt-4">
          <button
            onClick={handleCompare}
            className="flex items-center gap-2 px-4 py-2 bg-black text-white text-sm hover:bg-gray-800 transition-colors"
          >
            <GitCompare size={16} />
            <span>Start Compare</span>
          </button>
        </div>
      </div>
      
      {/* 文本输入区域 */}
      <div className="grid grid-cols-2 gap-4">
        {/* 旧文本 */}
        <div className="border border-gray-200">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <FileText size={14} />
              <span className="text-xs font-medium">Original Text</span>
            </div>
            <button
              onClick={() => handleCopy(oldText, 'old')}
              className="p-1 text-gray-400 hover:text-black"
              title={t('ui.common.copy')}
            >
              {copied === 'old' ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>
          <textarea
            value={oldText}
            onChange={(e) => {
              setOldText(e.target.value)
              setDiffResult(null)
            }}
            placeholder="Enter or paste original text..."
            className="w-full h-96 p-4 text-xs font-mono border-0 resize-none focus:outline-none"
            style={{ fontFamily: 'monospace' }}
          />
          <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 text-xs text-gray-500">
            Lines: {oldText.split('\n').length} | Characters: {oldText.length}
          </div>
        </div>
        
        {/* 新文本 */}
        <div className="border border-gray-200">
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-2">
              <FileText size={14} />
              <span className="text-xs font-medium">New Text</span>
            </div>
            <button
              onClick={() => handleCopy(newText, 'new')}
              className="p-1 text-gray-400 hover:text-black"
              title={t('ui.common.copy')}
            >
              {copied === 'new' ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>
          <textarea
            value={newText}
            onChange={(e) => {
              setNewText(e.target.value)
              setDiffResult(null)
            }}
            placeholder="Enter or paste new text..."
            className="w-full h-96 p-4 text-xs font-mono border-0 resize-none focus:outline-none"
            style={{ fontFamily: 'monospace' }}
          />
          <div className="px-4 py-2 border-t border-gray-200 bg-gray-50 text-xs text-gray-500">
            Lines: {newText.split('\n').length} | Characters: {newText.length}
          </div>
        </div>
      </div>
      
      {/* 对比结果 */}
      {diffResult && (
        <div className="space-y-4">
          {/* 统计信息 */}
          <div className="border border-gray-200 p-4 bg-gray-50">
            <div className="grid grid-cols-5 gap-4 text-xs">
              <div>
                <div className="text-gray-600">{t('ui.common.totalLines')}</div>
                <div className="text-lg font-bold text-black">{diffResult.statistics.totalLines}</div>
              </div>
              <div>
                <div className="text-gray-600">{t('ui.common.addedLines')}</div>
                <div className="text-lg font-bold text-green-600">{diffResult.statistics.addedLines}</div>
              </div>
              <div>
                <div className="text-gray-600">{t('ui.common.deletedLines')}</div>
                <div className="text-lg font-bold text-red-600">{diffResult.statistics.deletedLines}</div>
              </div>
              <div>
                <div className="text-gray-600">{t('ui.common.modifiedLines')}</div>
                <div className="text-lg font-bold text-yellow-600">{diffResult.statistics.modifiedLines}</div>
              </div>
              <div>
                <div className="text-gray-600">Unchanged</div>
                <div className="text-lg font-bold text-gray-600">{diffResult.statistics.unchangedLines}</div>
              </div>
            </div>
          </div>
          
          {/* 导出按钮 */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleExport('html')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
            >
              <FileText size={14} />
              <span>Export HTML</span>
            </button>
            <button
              onClick={() => handleExport('txt')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
            >
              <FileText size={14} />
              <span>Export TXT</span>
            </button>
            <button
              onClick={() => handleExport('json')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-gray-300 hover:border-black transition-colors"
            >
              <Code size={14} />
              <span>导出JSON</span>
            </button>
          </div>
          
          {/* 差异显示 */}
          <div className="border border-gray-200 overflow-auto max-h-[600px]">
            {config.mode === 'side-by-side' ? (
              <table className="w-full text-xs font-mono">
                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-left border-r border-gray-200 w-16">旧文本</th>
                    <th className="px-3 py-2 text-left border-r border-gray-200 w-16">新文本</th>
                    <th className="px-3 py-2 text-left">内容</th>
                  </tr>
                </thead>
                <tbody>
                  {diffResult.lineDiffs.map((lineDiff, index) => (
                    <tr
                      key={index}
                      className={`border-b border-gray-100 ${
                        lineDiff.type === 'delete' ? 'bg-red-50' :
                        lineDiff.type === 'insert' ? 'bg-green-50' :
                        lineDiff.type === 'modify' ? 'bg-yellow-50' :
                        'bg-white'
                      }`}
                    >
                      <td className="px-3 py-1 border-r border-gray-200 text-gray-500 text-right">
                        {config.showLineNumbers && lineDiff.oldLineNumber}
                      </td>
                      <td className="px-3 py-1 border-r border-gray-200 text-gray-500 text-right">
                        {config.showLineNumbers && lineDiff.newLineNumber}
                      </td>
                      <td className="px-3 py-1">
                        <div className="flex gap-2">
                          <div className={`flex-1 ${lineDiff.type === 'delete' || lineDiff.type === 'modify' ? '' : 'opacity-50'}`}>
                            {lineDiff.changes.length > 0 ? renderInlineDiff(lineDiff.changes) : lineDiff.oldText}
                          </div>
                          <div className={`flex-1 ${lineDiff.type === 'insert' || lineDiff.type === 'modify' ? '' : 'opacity-50'}`}>
                            {lineDiff.changes.length > 0 && lineDiff.type === 'modify' ? (
                              renderInlineDiff(lineDiff.changes.filter(c => c.type !== 'delete'))
                            ) : (
                              lineDiff.newText
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="p-4 space-y-1">
                {diffResult.lineDiffs.map((lineDiff, index) => (
                  <div
                    key={index}
                    className={`flex items-start gap-2 py-1 px-2 ${
                      lineDiff.type === 'delete' ? 'bg-red-50' :
                      lineDiff.type === 'insert' ? 'bg-green-50' :
                      lineDiff.type === 'modify' ? 'bg-yellow-50' :
                      'bg-white'
                    }`}
                  >
                    {config.showLineNumbers && (
                      <div className="text-gray-500 text-right w-20 flex-shrink-0">
                        {lineDiff.oldLineNumber || ''} / {lineDiff.newLineNumber || ''}
                      </div>
                    )}
                    <div className="flex-1">
                      <span className="mr-2">
                        {lineDiff.type === 'delete' ? '-' : lineDiff.type === 'insert' ? '+' : ' '}
                      </span>
                      {lineDiff.changes.length > 0 ? (
                        renderInlineDiff(lineDiff.changes)
                      ) : (
                        <span>{lineDiff.type === 'delete' ? lineDiff.oldText : lineDiff.type === 'insert' ? lineDiff.newText : lineDiff.oldText}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

