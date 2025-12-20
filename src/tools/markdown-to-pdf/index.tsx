/**
 * Markdown转PDF工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MarkdownToPdf from './MarkdownToPdf'

export default function MarkdownToPdfPage() {
  return (
    <ToolLayout
      toolId="markdown-to-pdf"
    >
      <MarkdownToPdf />
    </ToolLayout>
  )
}


