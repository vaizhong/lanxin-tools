import ToolLayout from '../../components/layout/ToolLayout'
import ExcelConverter from './ExcelConverter'

export default function ConverterPage() {
  return (
    <ToolLayout
      title="格式转换工具"
      description="Excel、CSV、JSON、HTML、TXT 多格式互转，灵活配置，数据不上传服务器。"
    >
      <ExcelConverter />
    </ToolLayout>
  )
}


