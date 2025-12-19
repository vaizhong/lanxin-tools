import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCalculator from './ExcelCalculator'

export default function CalculatorPage() {
  return (
    <ToolLayout 
      title="公式计算器" 
      description="批量执行公式计算，支持四则运算、百分比、增长率等"
    >
      <ExcelCalculator />
    </ToolLayout>
  )
}


