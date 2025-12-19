/**
 * 图片对比工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageCompare from './ImageCompare'

export default function ImageComparePage() {
  return (
    <ToolLayout
      title="图片对比"
      description="并排对比、滑动对比、叠加对比、差异高亮，支持同步缩放和滚动"
    >
      <ImageCompare />
    </ToolLayout>
  )
}


