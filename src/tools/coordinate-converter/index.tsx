/**
 * 坐标转换工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import CoordinateConverter from './CoordinateConverter'

export default function CoordinateConverterPage() {
  return (
    <ToolLayout
      toolId="coordinate-converter"
    >
      <CoordinateConverter />
    </ToolLayout>
  )
}


