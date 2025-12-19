import ToolLayout from '../../components/layout/ToolLayout'
import ImageWatermark from './ImageWatermark'

export default function ImageWatermarkPage() {
  return (
    <ToolLayout
      title="图片水印工具"
      description="添加文字或图片水印，支持多种位置和样式"
    >
      <ImageWatermark />
    </ToolLayout>
  )
}


