import ToolLayout from '../../components/layout/ToolLayout'
import ExcelGenerator from './ExcelGenerator'

export default function GeneratorPage() {
  return (
    <ToolLayout 
      toolId="generator"
    >
      <ExcelGenerator />
    </ToolLayout>
  )
}


