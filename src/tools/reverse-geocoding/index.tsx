/**
 * 坐标转地点工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ReverseGeocoding from './ReverseGeocoding'

export default function ReverseGeocodingPage() {
  return (
    <ToolLayout
      toolId="reverse-geocoding"
    >
      <ReverseGeocoding />
    </ToolLayout>
  )
}


