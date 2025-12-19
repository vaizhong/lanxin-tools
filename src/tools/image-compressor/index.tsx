import ToolLayout from '../../components/layout/ToolLayout'
import ImageCompressor from './ImageCompressor'

export default function ImageCompressorPage() {
  return (
    <ToolLayout
      title="图片压缩工具"
      description="批量压缩图片，减小文件大小，保持画质"
    >
      <ImageCompressor />
    </ToolLayout>
  )
}


