/**
 * 坐标转地点工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import ReverseGeocoding from './ReverseGeocoding'

export default function ReverseGeocodingPage() {
  return (
    <ToolLayout
      title="坐标转地点"
      description="输入地理坐标，转换为详细地址信息，支持单个查询、批量查询和文件上传"
    >
      <ReverseGeocoding />
    </ToolLayout>
  )
}


