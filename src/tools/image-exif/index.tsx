/**
 * 图片EXIF信息工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageExif from './ImageExif'

export default function ImageExifPage() {
  return (
    <ToolLayout
      toolId="image-exif"
    >
      <ImageExif />
    </ToolLayout>
  )
}


