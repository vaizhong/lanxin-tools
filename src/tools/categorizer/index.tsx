import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCategorizer from './ExcelCategorizer'

export default function CategorizerPage() {
  return (
    <ToolLayout
      toolId="classify"
    >
      <ExcelCategorizer />
    </ToolLayout>
  )
}


