/**
 * 图片旋转/翻转工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageRotate from './ImageRotate'

export default function ImageRotatePage() {
  return (
    <ToolLayout
      title="图片旋转/翻转"
      description="支持90°/180°/270°旋转，水平/垂直翻转，自定义角度，批量处理"
    >
      <ImageRotate />
    </ToolLayout>
  )
}


