import ToolLayout from '../../components/layout/ToolLayout'
import ExcelTemplate from './ExcelTemplate'

export default function TemplatePage() {
  return (
    <ToolLayout 
      title="模板填充工具" 
      description="批量填充Excel模板，自动替换占位符，生成大量文件"
    >
      <ExcelTemplate />
    </ToolLayout>
  )
}


