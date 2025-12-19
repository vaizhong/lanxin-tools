/**
 * 地理围栏工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Geofence from './Geofence'

export default function GeofencePage() {
  return (
    <ToolLayout
      title="地理围栏"
      description="绘制圆形或多边形围栏，检测坐标点是否在围栏内，支持批量检测和文件上传"
    >
      <Geofence />
    </ToolLayout>
  )
}


