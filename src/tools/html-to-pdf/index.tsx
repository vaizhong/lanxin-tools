/**
 * HTML转PDF工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import HtmlToPdf from './HtmlToPdf'

export default function HtmlToPdfPage() {
  return (
    <ToolLayout
      title="HTML转PDF"
      description="将HTML代码、网页URL或页面元素转换为PDF文档，支持自定义页面尺寸、边距、质量"
    >
      <HtmlToPdf />
    </ToolLayout>
  )
}


