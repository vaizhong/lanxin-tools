/**
 * 路径规划可视化工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import RoutePlanner from './RoutePlanner'

export default function RoutePlannerPage() {
  return (
    <ToolLayout
      toolId="route-planner"
    >
      <RoutePlanner />
    </ToolLayout>
  )
}


