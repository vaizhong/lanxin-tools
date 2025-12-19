/**
 * 路径规划可视化工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import RoutePlanner from './RoutePlanner'

export default function RoutePlannerPage() {
  return (
    <ToolLayout
      title="路径规划可视化"
      description="添加起点、终点和途经点，可视化路径，计算距离和预计时间"
    >
      <RoutePlanner />
    </ToolLayout>
  )
}


