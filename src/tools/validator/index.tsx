import ToolLayout from '../../components/layout/ToolLayout'
import ExcelValidator from './ExcelValidator'

export default function ValidatorPage() {
  return (
    <ToolLayout 
      title="数据验证工具" 
      description="检查数据有效性，支持必填项、类型、范围、格式等多种验证规则"
    >
      <ExcelValidator />
    </ToolLayout>
  )
}


