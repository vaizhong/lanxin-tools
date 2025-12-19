import ToolLayout from '../../components/layout/ToolLayout'
import CsvViewer from './CsvViewer'

export default function CsvViewerPage() {
  return (
    <ToolLayout
      title="CSV查看器/编辑器"
      description="上传CSV文件，在线查看、编辑、排序、筛选，支持大文件分页显示，可导出为Excel、JSON格式。"
      toolId="csv-viewer"
      keywords="CSV查看器,CSV编辑器,CSV在线编辑,CSV转Excel,CSV转JSON,CSV表格查看"
    >
      <CsvViewer />
    </ToolLayout>
  )
}

