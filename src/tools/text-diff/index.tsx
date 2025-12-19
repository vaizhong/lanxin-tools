import ToolLayout from '../../components/layout/ToolLayout'
import TextDiff from './TextDiff'

export default function TextDiffPage() {
  return (
    <ToolLayout
      title="文本差异对比工具"
      description="对比两个文本的差异，支持行级和字符级差异高亮，并排/统一视图，可导出HTML、TXT、JSON格式报告。"
      toolId="text-diff"
      keywords="文本对比,文本差异,代码对比,文档对比,差异检测,文本比较工具"
    >
      <TextDiff />
    </ToolLayout>
  )
}

