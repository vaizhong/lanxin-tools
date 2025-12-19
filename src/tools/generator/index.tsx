import ToolLayout from '../../components/layout/ToolLayout'
import ExcelGenerator from './ExcelGenerator'

export default function GeneratorPage() {
  return (
    <ToolLayout 
      title="数据生成器" 
      description="生成测试数据，支持姓名、手机号、邮箱、地址等多种数据类型"
    >
      <ExcelGenerator />
    </ToolLayout>
  )
}


