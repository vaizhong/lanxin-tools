/**
 * 图片滤镜工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageFilter from './ImageFilter'

export default function ImageFilterPage() {
  return (
    <ToolLayout
      title="图片滤镜"
      description="15种预设滤镜效果，支持亮度、对比度、饱和度、色相、模糊等自定义参数调节"
    >
      <ImageFilter />
    </ToolLayout>
  )
}


