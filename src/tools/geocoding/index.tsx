/**
 * 地点转坐标工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Geocoding from './Geocoding'

export default function GeocodingPage() {
  return (
    <ToolLayout
      toolId="geocoding"
    >
      <Geocoding />
    </ToolLayout>
  )
}


