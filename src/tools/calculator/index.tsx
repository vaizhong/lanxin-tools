import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCalculator from './ExcelCalculator'

export default function CalculatorPage() {
  return (
    <ToolLayout 
      toolId="calculator"
    >
      <ExcelCalculator />
    </ToolLayout>
  )
}


