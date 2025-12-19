import ToolLayout from '../../components/layout/ToolLayout'
import ExcelQRCode from './ExcelQRCode'

export default function QRCodePage() {
  return (
    <ToolLayout 
      title="二维码生成器" 
      description="批量生成二维码，支持自定义样式和批量导出"
    >
      <ExcelQRCode />
    </ToolLayout>
  )
}


