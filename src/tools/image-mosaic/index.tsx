/**
 * 图片马赛克/模糊工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ImageMosaic from './ImageMosaic'

export default function ImageMosaicPage() {
  return (
    <ToolLayout
      toolId="image-mosaic"
    >
      <ImageMosaic />
    </ToolLayout>
  )
}


