import ToolLayout from '../../components/layout/ToolLayout'
import ExcelMerger from './ExcelMerger'

export default function MergerPage() {
  return (
    <ToolLayout
      title="Excel 合并工具"
      description="将多个Excel文件合并成一个文件，支持纵向/横向合并、多Sheet处理，数据不上传服务器。"
    >
      <ExcelMerger />
    </ToolLayout>
  )
}


