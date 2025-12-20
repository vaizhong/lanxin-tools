import ToolLayout from '../../components/layout/ToolLayout'
import ExcelVlookup from './ExcelVlookup'

export default function VlookupPage() {
  return (
    <ToolLayout 
      toolId="vlookup"
    >
      <ExcelVlookup />
    </ToolLayout>
  )
}

