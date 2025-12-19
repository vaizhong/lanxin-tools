import ToolLayout from '../../components/layout/ToolLayout'
import PdfWatermark from './PdfWatermark'

export default function PdfWatermarkPage() {
  return (
    <ToolLayout
      title="PDF添加水印"
      description="为PDF文件添加文字或图片水印，保护文档版权"
    >
      <PdfWatermark />
    </ToolLayout>
  )
}


