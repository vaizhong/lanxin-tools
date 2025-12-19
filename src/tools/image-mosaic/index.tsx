/**
 * 图片马赛克/模糊工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageMosaic from './ImageMosaic'

export default function ImageMosaicPage() {
  return (
    <ToolLayout
      title="图片马赛克/模糊"
      description="选择区域添加马赛克、高斯模糊、像素化、涂抹效果，保护隐私信息"
    >
      <ImageMosaic />
    </ToolLayout>
  )
}


