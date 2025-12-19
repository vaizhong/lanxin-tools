/**
 * 照片拼图工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageCollage from './ImageCollage'

export default function ImageCollagePage() {
  return (
    <ToolLayout
      title="照片拼图"
      description="多种拼图模板、自由布局、自定义间距、边框、圆角，适合社交分享"
    >
      <ImageCollage />
    </ToolLayout>
  )
}


