/**
 * GIF动图制作工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import GifMaker from './GifMaker'

export default function GifMakerPage() {
  return (
    <ToolLayout
      title="GIF动图制作"
      description="多张图片合成GIF动画，支持自定义帧速率、循环次数、尺寸调整"
    >
      <GifMaker />
    </ToolLayout>
  )
}


