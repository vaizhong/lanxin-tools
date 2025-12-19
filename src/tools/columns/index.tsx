import ToolLayout from '../../components/layout/ToolLayout'
import ExcelColumns from './ExcelColumns'

export default function ColumnsPage() {
  return (
    <ToolLayout 
      title="列操作工具" 
      description="删除、重命名、拆分、合并、排序列，快速重组Excel表格结构"
    >
      <ExcelColumns />
    </ToolLayout>
  )
}


