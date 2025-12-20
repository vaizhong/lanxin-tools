/**
 * 地理围栏工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Geofence from './Geofence'

export default function GeofencePage() {
  return (
    <ToolLayout
      toolId="geofence"
    >
      <Geofence />
    </ToolLayout>
  )
}


