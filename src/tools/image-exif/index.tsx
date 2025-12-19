/**
 * 图片EXIF信息工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageExif from './ImageExif'

export default function ImageExifPage() {
  return (
    <ToolLayout
      title="图片EXIF信息"
      description="查看、编辑、清除图片EXIF元数据，保护隐私信息"
    >
      <ImageExif />
    </ToolLayout>
  )
}


