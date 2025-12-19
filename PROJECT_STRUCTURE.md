# 项目结构说明

## 目录树

```
excel-tool/
├── src/
│   ├── tools/                    # 工具模块（独立功能）
│   │   └── splitter/            # Excel拆分工具
│   │       ├── index.tsx        # 页面入口，使用ToolLayout
│   │       └── ExcelSplitter.tsx # 核心组件，实现拆分逻辑
│   │
│   ├── components/              # 共享组件
│   │   ├── layout/             # 布局组件
│   │   │   └── ToolLayout.tsx  # 工具页面统一布局
│   │   └── common/             # 通用组件（按钮、输入框等）
│   │
│   ├── pages/                  # 页面组件
│   │   └── Home.tsx            # 首页，展示所有工具
│   │
│   ├── hooks/                  # 自定义React Hooks
│   ├── utils/                  # 工具函数
│   ├── types/                  # TypeScript类型定义
│   ├── styles/                 # 全局样式
│   │
│   ├── App.tsx                 # 路由配置
│   ├── main.tsx                # 应用入口
│   └── index.css               # 全局CSS（Tailwind）
│
├── public/                     # 静态资源
├── docs/                       # 文档
│   ├── .cursorrules           # Cursor开发规范
│   ├── DEVELOPMENT.md         # 开发文档
│   ├── PROJECT_STRUCTURE.md   # 本文件
│   ├── BUSINESS_REQUIREMENTS.md # 需求清单
│   ├── COMMERCIAL_FEATURES.md   # 商业级功能
│   ├── COMPLEX_EXCEL_OPTIMIZATION.md # 复杂Excel优化
│   └── EXCEL_TOOLS_IDEAS.md   # 工具集规划
│
├── package.json               # 项目配置
├── tsconfig.json             # TypeScript配置
├── vite.config.ts            # Vite配置
├── tailwind.config.js        # TailwindCSS配置
└── README.md                 # 项目说明

```

## 架构设计

### 1. 模块化设计
每个工具是独立模块，放在 `src/tools/` 目录下：

```
tools/
├── splitter/      # 拆分工具
├── merger/        # 合并工具（待开发）
├── converter/     # 转换工具（待开发）
└── dedup/         # 去重工具（待开发）
```

### 2. 路由架构
```typescript
// 路由结构
/                    → Home页面（工具导航）
/tools/splitter      → 拆分工具页面
/tools/merger        → 合并工具页面（待开发）
/tools/converter     → 转换工具页面（待开发）
```

### 3. 组件复用
```
ToolLayout          → 所有工具页面的统一布局
  ├── Header        → 返回首页 + 工具标题
  ├── Main          → 工具内容区域
  └── Footer        → 安全提示 + 链接
```

## 设计规范

### 视觉风格
- **黑白调**：主色黑白灰，强调色蓝色
- **极简主义**：去除不必要装饰
- **科技感**：几何线条、清晰字体
- **无AI味**：无emoji、无渐变、无过度圆角

### 颜色系统
```css
/* 首页 */
background: white (#FFFFFF)
text: black (#000000)
border: gray-200 (#E5E5E5)
accent: blue-600 (#3B82F6)

/* Footer */
background: black (#000000)
text: white (#FFFFFF)
```

### 布局原则
1. 最大宽度：`max-w-7xl` (1280px)
2. 横向内边距：`px-6` (24px)
3. 纵向间距：`py-12` (48px) / `py-24` (96px)
4. 边框：`border-gray-200` (1px)

## 工具开发流程

### 添加新工具的步骤

#### 1. 创建工具目录
```bash
mkdir -p src/tools/your-tool
```

#### 2. 创建核心组件
```typescript
// src/tools/your-tool/YourTool.tsx
export default function YourTool() {
  return <div>工具功能实现</div>
}
```

#### 3. 创建页面入口
```typescript
// src/tools/your-tool/index.tsx
import ToolLayout from '../../components/layout/ToolLayout'
import YourTool from './YourTool'

export default function YourToolPage() {
  return (
    <ToolLayout 
      title="工具名称" 
      description="简短描述"
    >
      <YourTool />
    </ToolLayout>
  )
}
```

#### 4. 注册路由
```typescript
// src/App.tsx
import YourToolPage from './tools/your-tool'

<Route path="/tools/your-tool" element={<YourToolPage />} />
```

#### 5. 更新首页
```typescript
// src/pages/Home.tsx
const tools: Tool[] = [
  {
    id: 'your-tool',
    name: '工具名称',
    desc: '工具描述',
    path: '/tools/your-tool',
    status: 'active',
  },
]
```

## 代码规范

### 文件命名
- 组件：`PascalCase.tsx`
- 工具函数：`camelCase.ts`
- 页面：`PascalCase.tsx`
- 样式：`kebab-case.css`

### 组件结构
```typescript
// 1. 导入
import { useState } from 'react'

// 2. 类型定义
interface Props {
  // ...
}

// 3. 组件
export default function Component({ }: Props) {
  // 3.1 Hooks
  // 3.2 事件处理
  // 3.3 辅助函数
  // 3.4 渲染
  return <div></div>
}
```

### TypeScript规范
- 严格类型
- 避免 `any`
- 明确 Props 接口
- 导出类型定义

## 技术栈

### 核心框架
```json
{
  "react": "18.2.0",
  "react-router-dom": "6.20.1",
  "typescript": "5.2.2",
  "vite": "4.5.14"
}
```

### UI框架
```json
{
  "tailwindcss": "3.3.6"
}
```

### Excel处理
```json
{
  "xlsx": "0.20.1",
  "jszip": "3.10.1"
}
```

## 开发工具

### VSCode插件推荐
- ESLint
- Prettier
- Tailwind CSS IntelliSense
- TypeScript Vue Plugin (Volar)

### Cursor规范
详见 `.cursorrules` 文件

## 部署

### 构建命令
```bash
npm run build
```

### 部署目标
- Vercel（推荐）
- Netlify
- GitHub Pages
- 自托管

### 部署要求
- 静态托管即可
- 无需服务器
- 无需数据库
- 无需环境变量

## 性能优化

### 已实现
- 懒加载路由
- 代码分割（Vite自动）
- Tree Shaking
- 压缩优化

### 待优化
- 图片优化（如使用图标）
- 字体优化
- 缓存策略
- PWA支持

## 安全性

### 数据安全
- ✅ 100%客户端处理
- ✅ 不上传服务器
- ✅ 不使用Cookie
- ✅ 不收集用户数据

### 代码安全
- ✅ TypeScript类型检查
- ✅ ESLint代码检查
- ✅ 依赖版本锁定
- ✅ 定期更新依赖

## 扩展性

### 横向扩展（添加工具）
按照工具开发流程，可无限添加新工具，互不影响。

### 纵向扩展（功能增强）
- 添加共享组件到 `components/common/`
- 添加工具函数到 `utils/`
- 添加自定义Hooks到 `hooks/`
- 添加类型定义到 `types/`

## 维护

### 日常维护
- 修复Bug
- 优化性能
- 更新依赖
- 完善文档

### 版本管理
- 语义化版本（Semantic Versioning）
- CHANGELOG记录
- Git标签管理

---

**设计理念：简洁、专业、可扩展**

