/**
 * 文本差异对比工具 - 工具函数
 */

import DiffMatchPatch from 'diff-match-patch'
import type { LineDiff, DiffResult, DiffConfig } from './types'

/**
 * 标准化文本（根据配置）
 */
function normalizeText(text: string, config: DiffConfig): string {
  let normalized = text
  
  if (config.ignoreCase) {
    normalized = normalized.toLowerCase()
  }
  
  if (config.ignoreWhitespace) {
    normalized = normalized.replace(/\s+/g, ' ')
  }
  
  if (config.ignoreLineEndings) {
    normalized = normalized.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  }
  
  return normalized
}

/**
 * 计算文本差异
 */
export function computeDiff(
  oldText: string,
  newText: string,
  config: DiffConfig
): DiffResult {
  const dmp = new DiffMatchPatch()
  
  // 转换为行级差异
  const oldLines = oldText.split(/\r?\n/)
  const newLines = newText.split(/\r?\n/)
  
  // 使用diff_linesToChars计算行级差异
  const lineDiffsRaw = dmp.diff_linesToChars_(oldText, newText)
  const lineDiffsComputed = dmp.diff_main(lineDiffsRaw.chars1, lineDiffsRaw.chars2, false)
  dmp.diff_charsToLines_(lineDiffsComputed, lineDiffsRaw.lineArray)
  
  // 转换为LineDiff格式
  const lineDiffs: LineDiff[] = []
  let oldLineIndex = 0
  let newLineIndex = 0
  
  lineDiffsComputed.forEach((diff: [number, string]) => {
    const operation = diff[0] // -1: delete, 0: equal, 1: insert
    const text = diff[1]
    const lines = text.split('\n')
    // 移除最后一个空行（split会产生的）
    if (lines[lines.length - 1] === '') {
      lines.pop()
    }
    
    if (operation === 0) {
      // 相等
      lines.forEach(() => {
        if (oldLineIndex < oldLines.length && newLineIndex < newLines.length) {
          const oldLine = oldLines[oldLineIndex] || ''
          const newLine = newLines[newLineIndex] || ''
          
          // 检查是否真的相等（考虑配置）
          const normalizedOld = normalizeText(oldLine, config)
          const normalizedNew = normalizeText(newLine, config)
          const isEqual = normalizedOld === normalizedNew
          
          lineDiffs.push({
            oldLineNumber: oldLineIndex + 1,
            newLineNumber: newLineIndex + 1,
            oldText: oldLine,
            newText: newLine,
            type: isEqual ? 'equal' : 'modify',
            changes: [],
          })
        }
        oldLineIndex++
        newLineIndex++
      })
    } else if (operation === -1) {
      // 删除
      lines.forEach(() => {
        if (oldLineIndex < oldLines.length) {
          lineDiffs.push({
            oldLineNumber: oldLineIndex + 1,
            newLineNumber: null,
            oldText: oldLines[oldLineIndex] || '',
            newText: '',
            type: 'delete',
            changes: [],
          })
        }
        oldLineIndex++
      })
    } else if (operation === 1) {
      // 插入
      lines.forEach(() => {
        if (newLineIndex < newLines.length) {
          lineDiffs.push({
            oldLineNumber: null,
            newLineNumber: newLineIndex + 1,
            oldText: '',
            newText: newLines[newLineIndex] || '',
            type: 'insert',
            changes: [],
          })
        }
        newLineIndex++
      })
    }
  })
  
  // 计算行内差异（对于修改的行）
  lineDiffs.forEach((lineDiff) => {
    if (lineDiff.type === 'modify' || lineDiff.type === 'delete' || lineDiff.type === 'insert') {
      // 计算行内字符级差异
      const charDiffs = dmp.diff_main(lineDiff.oldText, lineDiff.newText)
      dmp.diff_cleanupSemantic(charDiffs)
      
      lineDiff.changes = charDiffs.map((diff: [number, string]) => {
        const op = diff[0]
        return {
          type: op === 0 ? 'equal' : op === -1 ? 'delete' : 'insert',
          text: diff[1],
        }
      })
    } else {
      lineDiff.changes = [{
        type: 'equal',
        text: lineDiff.oldText,
      }]
    }
  })
  
  // 计算统计信息
  const statistics = {
    totalLines: Math.max(oldLines.length, newLines.length),
    addedLines: lineDiffs.filter(d => d.type === 'insert').length,
    deletedLines: lineDiffs.filter(d => d.type === 'delete').length,
    modifiedLines: lineDiffs.filter(d => d.type === 'modify').length,
    unchangedLines: lineDiffs.filter(d => d.type === 'equal').length,
  }
  
  return {
    oldText,
    newText,
    lineDiffs,
    statistics,
  }
}

/**
 * 导出为HTML
 */
export function exportToHTML(result: DiffResult, config: DiffConfig): string {
  const mode = config.mode === 'side-by-side' ? 'side-by-side' : 'unified'
  
  let html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>文本差异对比</title>
  <style>
    body { font-family: monospace; font-size: 12px; margin: 0; padding: 20px; }
    .diff-container { border: 1px solid #ddd; }
    .diff-line { display: flex; }
    .diff-line-number { padding: 2px 8px; background: #f5f5f5; border-right: 1px solid #ddd; min-width: 60px; text-align: right; }
    .diff-content { flex: 1; padding: 2px 8px; }
    .diff-equal { background: white; }
    .diff-delete { background: #ffeef0; color: #d1242f; }
    .diff-insert { background: #e6ffed; color: #1a7f37; }
    .diff-modify { background: #fff4e6; }
    .statistics { margin: 20px 0; padding: 10px; background: #f5f5f5; }
  </style>
</head>
<body>
  <div class="statistics">
    <h3>统计信息</h3>
    <p>总行数: ${result.statistics.totalLines}</p>
    <p>新增: ${result.statistics.addedLines} 行</p>
    <p>删除: ${result.statistics.deletedLines} 行</p>
    <p>修改: ${result.statistics.modifiedLines} 行</p>
    <p>未变更: ${result.statistics.unchangedLines} 行</p>
  </div>
  <div class="diff-container">
`
  
  result.lineDiffs.forEach((lineDiff) => {
    if (mode === 'side-by-side') {
      html += `<div class="diff-line">
        <div class="diff-line-number">${lineDiff.oldLineNumber || ''}</div>
        <div class="diff-content diff-${lineDiff.type === 'delete' || lineDiff.type === 'modify' ? 'delete' : 'equal'}">${escapeHtml(lineDiff.oldText)}</div>
        <div class="diff-line-number">${lineDiff.newLineNumber || ''}</div>
        <div class="diff-content diff-${lineDiff.type === 'insert' || lineDiff.type === 'modify' ? 'insert' : 'equal'}">${escapeHtml(lineDiff.newText)}</div>
      </div>`
    } else {
      html += `<div class="diff-line diff-${lineDiff.type}">
        <div class="diff-line-number">${lineDiff.oldLineNumber || ''} / ${lineDiff.newLineNumber || ''}</div>
        <div class="diff-content">${escapeHtml(lineDiff.type === 'delete' ? '-' + lineDiff.oldText : lineDiff.type === 'insert' ? '+' + lineDiff.newText : ' ' + lineDiff.oldText)}</div>
      </div>`
    }
  })
  
  html += `  </div>
</body>
</html>`
  
  return html
}

/**
 * 导出为文本
 */
export function exportToText(result: DiffResult, config: DiffConfig): string {
  const mode = config.mode === 'side-by-side' ? 'side-by-side' : 'unified'
  let text = `文本差异对比报告\n`
  text += `总行数: ${result.statistics.totalLines}\n`
  text += `新增: ${result.statistics.addedLines} 行\n`
  text += `删除: ${result.statistics.deletedLines} 行\n`
  text += `修改: ${result.statistics.modifiedLines} 行\n`
  text += `未变更: ${result.statistics.unchangedLines} 行\n\n`
  text += `差异详情:\n${'='.repeat(80)}\n\n`
  
  result.lineDiffs.forEach((lineDiff) => {
    if (mode === 'side-by-side') {
      text += `${String(lineDiff.oldLineNumber || '').padStart(6)} | ${lineDiff.oldText}\n`
      text += `${String(lineDiff.newLineNumber || '').padStart(6)} | ${lineDiff.newText}\n`
    } else {
      const prefix = lineDiff.type === 'delete' ? '-' : lineDiff.type === 'insert' ? '+' : ' '
      text += `${prefix} ${String(lineDiff.oldLineNumber || '').padStart(4)}:${String(lineDiff.newLineNumber || '').padStart(4)} | ${lineDiff.type === 'delete' ? lineDiff.oldText : lineDiff.type === 'insert' ? lineDiff.newText : lineDiff.oldText}\n`
    }
  })
  
  return text
}

/**
 * HTML转义
 */
function escapeHtml(text: string): string {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

/**
 * 下载文件
 */
export function downloadFile(content: string, fileName: string, mimeType: string = 'text/plain'): void {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

