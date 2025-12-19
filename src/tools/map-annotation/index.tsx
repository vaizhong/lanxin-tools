/**
 * 地图标注工具 - 页面入口
 */

import ToolLayout from '../../components/layout/ToolLayout'
import MapAnnotation from './MapAnnotation'

export default function MapAnnotationPage() {
  return (
    <ToolLayout
      title="地图标注工具"
      description="在地图上添加和管理标记点，支持分组、搜索、导入导出，数据本地存储"
    >
      <MapAnnotation />
    </ToolLayout>
  )
}


