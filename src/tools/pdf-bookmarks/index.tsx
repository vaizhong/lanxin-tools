import ToolLayout from '../../components/layout/ToolLayout'
import PdfBookmarks from './PdfBookmarks'

export default function PdfBookmarksPage() {
  return (
    <ToolLayout
      title="PDF 书签管理"
      description="为PDF添加目录书签，方便文档导航"
    >
      <PdfBookmarks />
    </ToolLayout>
  )
}


