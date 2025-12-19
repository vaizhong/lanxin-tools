/**
 * 坐标转换工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import CoordinateConverter from './CoordinateConverter'

export default function CoordinateConverterPage() {
  return (
    <ToolLayout
      title="坐标转换工具"
      description="WGS84、GCJ02、BD09坐标系统互转，支持度分秒格式，批量转换"
    >
      <CoordinateConverter />
    </ToolLayout>
  )
}


