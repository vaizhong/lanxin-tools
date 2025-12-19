import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCategorizer from './ExcelCategorizer'

export default function CategorizerPage() {
  return (
    <ToolLayout
      title="数据分类工具"
      description="按列值自动分类数据，支持单列、多列组合、数值区间分类，可生成多Sheet或多文件。"
    >
      <ExcelCategorizer />
    </ToolLayout>
  )
}


