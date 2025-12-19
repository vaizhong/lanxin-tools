/**
 * 地点转坐标工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import Geocoding from './Geocoding'

export default function GeocodingPage() {
  return (
    <ToolLayout
      title="地点转坐标"
      description="输入地址或地点名称，转换为地理坐标，支持单个查询、批量查询和文件上传"
    >
      <Geocoding />
    </ToolLayout>
  )
}


