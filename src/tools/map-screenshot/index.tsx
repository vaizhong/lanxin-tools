/**
 * 地图截图/导出工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MapScreenshot from './MapScreenshot'

export default function MapScreenshotPage() {
  return (
    <ToolLayout
      title="地图截图/导出"
      description="自定义地图截图区域，导出为PNG/JPG/PDF格式，支持水印和标题"
    >
      <MapScreenshot />
    </ToolLayout>
  )
}


