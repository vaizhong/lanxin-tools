import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCleaner from './ExcelCleaner'

export default function CleanerPage() {
  return (
    <ToolLayout
      title="数据清洗工具"
      description="批量清理和规范Excel数据，支持去空格、统一格式、删除特殊字符等10+种操作。"
    >
      <ExcelCleaner />
    </ToolLayout>
  )
}


