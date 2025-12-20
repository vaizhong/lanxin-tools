/**
 * 图片取色器工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageColorPicker from './ImageColorPicker'

export default function ImageColorPickerPage() {
  return (
    <ToolLayout
      toolId="image-color-picker"
    >
      <ImageColorPicker />
    </ToolLayout>
  )
}


