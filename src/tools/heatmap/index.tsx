/**
 * 热力图生成工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Heatmap from './Heatmap'

export default function HeatmapPage() {
  return (
    <ToolLayout
      title="热力图生成"
      description="根据坐标点数据生成热力图，可视化数据密度分布"
    >
      <Heatmap />
    </ToolLayout>
  )
}


