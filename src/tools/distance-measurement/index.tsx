/**
 * 距离测量工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import DistanceMeasurement from './DistanceMeasurement'

export default function DistanceMeasurementPage() {
  return (
    <ToolLayout
      title="距离测量工具"
      description="点击地图测量距离和面积，支持多点路径测量和多边形面积计算"
    >
      <DistanceMeasurement />
    </ToolLayout>
  )
}


