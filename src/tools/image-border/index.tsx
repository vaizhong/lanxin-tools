/**
 * 图片边框/圆角工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageBorder from './ImageBorder'

export default function ImageBorderPage() {
  return (
    <ToolLayout
      title="图片边框/圆角"
      description="添加边框、圆角、内边距、阴影效果，支持自定义样式和批量处理"
    >
      <ImageBorder />
    </ToolLayout>
  )
}


