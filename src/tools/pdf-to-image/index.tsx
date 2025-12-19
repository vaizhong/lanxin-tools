import ToolLayout from '../../components/layout/ToolLayout'
import PdfToImage from './PdfToImage'

export default function PdfToImagePage() {
  return (
    <ToolLayout
      title="PDF转图片"
      description="将PDF文件的每一页转换为图片，支持PNG、JPEG、WebP等格式"
    >
      <PdfToImage />
    </ToolLayout>
  )
}


