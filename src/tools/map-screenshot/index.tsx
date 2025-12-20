/**
 * 地图截图/导出工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MapScreenshot from './MapScreenshot'

export default function MapScreenshotPage() {
  return (
    <ToolLayout
      toolId="map-screenshot"
    >
      <MapScreenshot />
    </ToolLayout>
  )
}


