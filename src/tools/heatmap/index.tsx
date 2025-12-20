/**
 * 热力图生成工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Heatmap from './Heatmap'

export default function HeatmapPage() {
  return (
    <ToolLayout
      toolId="heatmap"
    >
      <Heatmap />
    </ToolLayout>
  )
}


