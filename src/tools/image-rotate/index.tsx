/**
 * 图片旋转/翻转工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageRotate from './ImageRotate'

export default function ImageRotatePage() {
  return (
    <ToolLayout
      toolId="image-rotate"
    >
      <ImageRotate />
    </ToolLayout>
  )
}


