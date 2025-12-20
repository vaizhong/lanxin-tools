import ToolLayout from '../../components/layout/ToolLayout'
import ExcelValidator from './ExcelValidator'

export default function ValidatorPage() {
  return (
    <ToolLayout 
      toolId="validator"
    >
      <ExcelValidator />
    </ToolLayout>
  )
}


