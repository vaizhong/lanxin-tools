import ToolLayout from '../../components/layout/ToolLayout'
import PdfAnnotations from './PdfAnnotations'

export default function PdfAnnotationsPage() {
  return (
    <ToolLayout
      title="PDF 注释工具"
      description="为PDF添加文字、形状、高亮等注释"
    >
      <PdfAnnotations />
    </ToolLayout>
  )
}


