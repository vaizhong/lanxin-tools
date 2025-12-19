import ToolLayout from '../../components/layout/ToolLayout'
import PdfMerger from './PdfMerger'

export default function PdfMergerPage() {
  return (
    <ToolLayout
      title="PDF合并工具"
      description="将多个PDF文件合并为一个文件，支持拖拽排序"
      toolId="pdf-merger"
    >
      <PdfMerger />
    </ToolLayout>
  )
}


