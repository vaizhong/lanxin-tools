/**
 * 照片拼图工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageCollage from './ImageCollage'

export default function ImageCollagePage() {
  return (
    <ToolLayout
      toolId="image-collage"
    >
      <ImageCollage />
    </ToolLayout>
  )
}


