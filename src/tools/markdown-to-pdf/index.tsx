/**
 * Markdown转PDF工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MarkdownToPdf from './MarkdownToPdf'

export default function MarkdownToPdfPage() {
  return (
    <ToolLayout
      title="Markdown转PDF"
      description="将Markdown文档转换为PDF或HTML，支持代码高亮、表格、目录、自定义主题"
    >
      <MarkdownToPdf />
    </ToolLayout>
  )
}


