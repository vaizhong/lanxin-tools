/**
 * 图片滤镜工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageFilter from './ImageFilter'

export default function ImageFilterPage() {
  return (
    <ToolLayout
      toolId="image-filter"
    >
      <ImageFilter />
    </ToolLayout>
  )
}


