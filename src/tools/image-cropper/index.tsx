import ToolLayout from '../../components/layout/ToolLayout'
import ImageCropper from './ImageCropper'

export default function ImageCropperPage() {
  return (
    <ToolLayout
      title="图片裁剪工具"
      description="批量裁剪图片，支持多种比例和尺寸预设"
    >
      <ImageCropper />
    </ToolLayout>
  )
}


