import ToolLayout from '../../components/layout/ToolLayout'
import PdfMetadata from './PdfMetadata'

export default function PdfMetadataPage() {
  return (
    <ToolLayout
      title="PDF 元数据编辑"
      description="编辑PDF文档的标题、作者、主题等元数据"
    >
      <PdfMetadata />
    </ToolLayout>
  )
}


