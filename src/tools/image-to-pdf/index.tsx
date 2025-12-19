import ToolLayout from '../../components/layout/ToolLayout'
import ImageToPdf from './ImageToPdf'

export default function ImageToPdfPage() {
  return (
    <ToolLayout
      title="图片转PDF"
      description="将多张图片合并为一个PDF文件，支持自定义页面大小和排版"
    >
      <ImageToPdf />
    </ToolLayout>
  )
}


