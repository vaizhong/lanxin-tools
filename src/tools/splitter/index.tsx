import ToolLayout from '../../components/layout/ToolLayout'
import ExcelSplitter from './ExcelSplitter'

export default function SplitterPage() {
  return (
    <ToolLayout 
      title="Excel 拆分工具" 
      description="按固定行数拆分大型Excel文件"
      toolId="splitter"
    >
      <ExcelSplitter />
    </ToolLayout>
  )
}


