import ToolLayout from '../../components/layout/ToolLayout'
import ExcelDedup from './ExcelDedup'

export default function DedupPage() {
  return (
    <ToolLayout
      title="Excel 去重工具"
      description="智能去除Excel中的重复数据，支持完全重复、关键列去重，可导出重复数据和去重报告。"
    >
      <ExcelDedup />
    </ToolLayout>
  )
}


