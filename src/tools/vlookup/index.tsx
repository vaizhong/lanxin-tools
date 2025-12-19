import ToolLayout from '../../components/layout/ToolLayout'
import ExcelVlookup from './ExcelVlookup'

export default function VlookupPage() {
  return (
    <ToolLayout 
      title="数据关联工具" 
      description="类似Excel VLOOKUP或SQL JOIN功能，支持多种连接方式"
    >
      <ExcelVlookup />
    </ToolLayout>
  )
}

