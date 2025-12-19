import ToolLayout from '../../components/layout/ToolLayout'
import ExcelFilter from './ExcelFilter'

export default function FilterPage() {
  return (
    <ToolLayout
      title="数据筛选工具"
      description="按条件筛选并提取数据，支持13种筛选类型、多条件组合、正则表达式等高级功能。"
    >
      <ExcelFilter />
    </ToolLayout>
  )
}


