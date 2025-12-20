import ToolLayout from '../../components/layout/ToolLayout'
import ExcelQRCode from './ExcelQRCode'

export default function QRCodePage() {
  return (
    <ToolLayout 
      toolId="qrcode"
    >
      <ExcelQRCode />
    </ToolLayout>
  )
}


