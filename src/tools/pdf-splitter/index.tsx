import ToolLayout from '../../components/layout/ToolLayout'
import PdfSplitter from './PdfSplitter'

export default function PdfSplitterPage() {
  return (
    <ToolLayout
      title="PDF拆分工具"
      description="将PDF文件拆分成多个文件，支持按页数、范围、提取页面等方式"
    >
      <PdfSplitter />
    </ToolLayout>
  )
}


