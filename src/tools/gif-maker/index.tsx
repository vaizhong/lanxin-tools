/**
 * GIF动图制作工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import GifMaker from './GifMaker'

export default function GifMakerPage() {
  return (
    <ToolLayout
      toolId="gif-maker"
    >
      <GifMaker />
    </ToolLayout>
  )
}


