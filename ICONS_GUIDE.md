# Lucide React 图标使用指南

## 已引入

**Lucide React v0.294.0** - 现代、简洁、专业的开源图标库

官网：https://lucide.dev/

---

## 特点

✅ **现代设计** - 简洁线条，完美契合黑白风格
✅ **完全可定制** - 大小、颜色、粗细随意调整
✅ **轻量级** - Tree-shakable，只打包使用的图标
✅ **一致性** - 统一的24x24网格设计
✅ **MIT开源** - 免费商用

---

## 基础用法

### 导入图标
```tsx
import { Split, ArrowRight, Github } from 'lucide-react'
```

### 使用图标
```tsx
<Split size={24} />
<ArrowRight size={16} strokeWidth={2} />
<Github size={14} className="text-gray-500" />
```

---

## 常用属性

### size - 尺寸
```tsx
<Split size={16} />  // 小图标（导航）
<Split size={20} />  // 中图标（卡片）
<Split size={24} />  // 大图标（标题）
<Split size={32} />  // 特大图标（Hero）
```

### strokeWidth - 线条粗细
```tsx
<Split strokeWidth={1} />    // 纤细
<Split strokeWidth={1.5} />  // 默认（推荐）
<Split strokeWidth={2} />    // 粗线条
```

### color / className - 颜色
```tsx
// 使用color属性
<Split color="#000000" />

// 使用Tailwind类名（推荐）
<Split className="text-black" />
<Split className="text-gray-500 hover:text-black" />
```

---

## 项目中使用的图标

### 工具图标

| 图标 | 名称 | 用途 |
|------|------|------|
| `<Split />` | 拆分 | Excel拆分工具 |
| `<Combine />` | 合并 | Excel合并工具 |
| `<RefreshCw />` | 转换 | 格式转换工具 |
| `<Filter />` | 去重 | Excel去重工具 |
| `<Sparkles />` | 清洗 | 数据清洗工具 |
| `<GitCompare />` | 对比 | 数据对比工具 |
| `<Funnel />` | 筛选 | 数据筛选工具 |
| `<LayoutGrid />` | 分类 | 数据分类工具 |

### 功能图标

| 图标 | 名称 | 用途 |
|------|------|------|
| `<Lock />` | 安全 | 数据安全说明 |
| `<Zap />` | 性能 | 高效处理说明 |
| `<BookOpen />` | 文档 | 开源免费说明 |
| `<Github />` | GitHub | GitHub链接 |
| `<ArrowRight />` | 箭头 | 导航、按钮 |

---

## 实际示例

### 导航按钮
```tsx
<button className="flex items-center space-x-1.5">
  <span>GET STARTED</span>
  <ArrowRight size={14} />
</button>
```

### 工具卡片
```tsx
<div className="w-10 h-10 border border-gray-200 flex items-center justify-center">
  <Split size={20} strokeWidth={1.5} className="text-gray-900" />
</div>
```

### 链接图标
```tsx
<a href="https://github.com" className="flex items-center space-x-1.5">
  <Github size={14} />
  <span>GitHub</span>
</a>
```

### Hover效果
```tsx
<div className="group">
  <Split className="text-gray-900 group-hover:text-white transition-colors" />
</div>
```

---

## 推荐图标尺寸

### 根据场景

```tsx
// 导航栏
<Github size={14} strokeWidth={1.5} />

// 按钮
<ArrowRight size={16} strokeWidth={2} />

// 卡片图标框
<Split size={20} strokeWidth={1.5} />

// 功能图标
<Lock size={24} strokeWidth={1.5} />

// Hero展示
<Split size={32} strokeWidth={1.5} />
```

---

## 更多常用图标

### 文件操作
```tsx
import { 
  File, 
  FileText, 
  FileSpreadsheet, 
  Download, 
  Upload,
  Save,
  Trash2
} from 'lucide-react'
```

### 数据操作
```tsx
import { 
  Filter, 
  Search, 
  SortAsc, 
  SortDesc,
  Table,
  Database,
  BarChart
} from 'lucide-react'
```

### 用户界面
```tsx
import { 
  Menu, 
  X, 
  ChevronRight,
  ChevronDown,
  Plus,
  Minus,
  Check,
  AlertCircle
} from 'lucide-react'
```

### 工具类
```tsx
import { 
  Settings, 
  Info, 
  HelpCircle,
  ExternalLink,
  Copy,
  Edit,
  Eye
} from 'lucide-react'
```

---

## 性能优化

### Tree Shaking
Lucide React支持Tree Shaking，只会打包使用的图标：

```tsx
// ✅ 推荐：按需导入
import { Split, Combine } from 'lucide-react'

// ❌ 避免：导入全部
import * as Icons from 'lucide-react'
```

### 动态图标（如需要）
```tsx
import { icons } from 'lucide-react'

const DynamicIcon = ({ name, ...props }) => {
  const LucideIcon = icons[name]
  return <LucideIcon {...props} />
}
```

---

## 样式规范

### 推荐配置
```tsx
// 默认配置（全局统一）
const iconProps = {
  size: 20,
  strokeWidth: 1.5,
  className: "transition-colors"
}

<Split {...iconProps} />
```

### 颜色系统
```tsx
// 黑色（默认）
<Split className="text-black" />

// 灰色（次要）
<Split className="text-gray-500" />

// Hover效果
<Split className="text-gray-500 hover:text-black transition-colors" />

// Group Hover
<div className="group">
  <Split className="text-gray-900 group-hover:text-white" />
</div>
```

---

## 动画效果

### 旋转
```tsx
<RefreshCw className="animate-spin" />
```

### 移动
```tsx
<ArrowRight className="group-hover:translate-x-1 transition-transform" />
```

### 缩放
```tsx
<Split className="hover:scale-110 transition-transform" />
```

---

## 搜索图标

访问官网搜索：https://lucide.dev/icons

或在项目中：
```bash
npm run dev
# 访问 http://localhost:3000
# 在开发工具Console中：
console.log(Object.keys(require('lucide-react/dist/esm/icons').icons))
```

---

## 常见问题

### Q: 如何改变图标颜色？
A: 使用 `className` 配合 Tailwind：
```tsx
<Split className="text-blue-600" />
```

### Q: 如何让图标更粗？
A: 调整 `strokeWidth`：
```tsx
<Split strokeWidth={2} />
```

### Q: 图标在Safari显示异常？
A: 确保设置了明确的 `size` 属性：
```tsx
<Split size={20} />
```

---

## 替换规则

项目中已将所有图标替换为Lucide React：

| 旧图标 | 新图标 | 说明 |
|-------|--------|------|
| `⊞` | `<Split />` | 更现代 |
| `⊕` | `<Combine />` | 更清晰 |
| `⇄` | `<RefreshCw />` | 更直观 |
| `🔒` | `<Lock />` | 更专业 |
| `⚡` | `<Zap />` | 更统一 |
| SVG箭头 | `<ArrowRight />` | 更简洁 |

---

**设计原则：简洁、统一、专业**

