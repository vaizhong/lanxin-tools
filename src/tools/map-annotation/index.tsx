/**
 * 地图标注工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MapAnnotation from './MapAnnotation'

export default function MapAnnotationPage() {
  return (
    <ToolLayout
      toolId="map-annotation"
    >
      <MapAnnotation />
    </ToolLayout>
  )
}


