import ToolLayout from '../../components/layout/ToolLayout'
import ExcelCompare from './ExcelCompare'

export default function ComparePage() {
  return (
    <ToolLayout
      title="数据对比工具"
      description="对比两个Excel文件的差异，支持按行/按位置对比，自动生成详细对比报告。"
    >
      <ExcelCompare />
    </ToolLayout>
  )
}

