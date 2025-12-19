import ToolLayout from '../../components/layout/ToolLayout'
import ImageResizer from './ImageResizer'

export default function ImageResizerPage() {
  return (
    <ToolLayout
      title="图片尺寸调整"
      description="批量调整图片尺寸，支持多种模式"
    >
      <ImageResizer />
    </ToolLayout>
  )
}


