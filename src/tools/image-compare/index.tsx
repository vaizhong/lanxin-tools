/**
 * 图片对比工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageCompare from './ImageCompare'

export default function ImageComparePage() {
  return (
    <ToolLayout
      toolId="image-compare"
    >
      <ImageCompare />
    </ToolLayout>
  )
}


