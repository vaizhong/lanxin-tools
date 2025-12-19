import ToolLayout from '../../components/layout/ToolLayout'
import ImageConverter from './ImageConverter'

export default function ImageConverterPage() {
  return (
    <ToolLayout
      title="图片格式转换"
      description="批量转换图片格式，支持 JPG、PNG、WebP、BMP"
    >
      <ImageConverter />
    </ToolLayout>
  )
}


