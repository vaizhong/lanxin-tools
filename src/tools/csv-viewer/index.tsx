import ToolLayout from '../../components/layout/ToolLayout'
import CsvViewer from './CsvViewer'

export default function CsvViewerPage() {
  return (
    <ToolLayout
      toolId="csv-viewer"
    >
      <CsvViewer />
    </ToolLayout>
  )
}

