import ToolLayout from '../../components/layout/ToolLayout'
import PdfPages from './PdfPages'

export default function PdfPagesPage() {
  return (
    <ToolLayout
      title="PDF 页面管理"
      description="删除、旋转、重排PDF页面"
    >
      <PdfPages />
    </ToolLayout>
  )
}


