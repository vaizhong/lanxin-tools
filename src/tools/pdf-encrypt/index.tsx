import ToolLayout from '../../components/layout/ToolLayout'
import PdfEncrypt from './PdfEncrypt'

export default function PdfEncryptPage() {
  return (
    <ToolLayout
      title="PDF 加密/解密"
      description="为PDF添加密码保护或移除密码限制"
    >
      <PdfEncrypt />
    </ToolLayout>
  )
}


