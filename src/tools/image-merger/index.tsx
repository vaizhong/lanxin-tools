import ToolLayout from '../../components/layout/ToolLayout'
import ImageMerger from './ImageMerger'

export default function ImageMergerPage() {
  return (
    <ToolLayout
      title="图片拼接/合并"
      description="横向、纵向、网格拼接多张图片"
    >
      <ImageMerger />
    </ToolLayout>
  )
}


