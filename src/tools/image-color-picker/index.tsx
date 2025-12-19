/**
 * 图片取色器工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageColorPicker from './ImageColorPicker'

export default function ImageColorPickerPage() {
  return (
    <ToolLayout
      title="图片取色器"
      description="点击图片提取颜色，显示RGB/HEX/HSL值，自动生成主色调调色板"
    >
      <ImageColorPicker />
    </ToolLayout>
  )
}


