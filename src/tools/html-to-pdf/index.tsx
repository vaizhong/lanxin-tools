/**
 * HTML转PDF工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import HtmlToPdf from './HtmlToPdf'

export default function HtmlToPdfPage() {
  return (
    <ToolLayout
      toolId="html-to-pdf"
    >
      <HtmlToPdf />
    </ToolLayout>
  )
}


