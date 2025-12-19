# TailwindCSS 使用指南

## 已配置的主流特性

### 1. 官方插件

#### @tailwindcss/forms
表单样式优化，使用方式：
```tsx
<input type="text" className="form-input" />
<textarea className="form-textarea" />
<select className="form-select" />
```

#### @tailwindcss/typography
排版样式，用于文档内容：
```tsx
<article className="prose">
  <h1>标题</h1>
  <p>段落</p>
</article>
```

---

## 颜色系统

### 黑白灰主色调
```css
black    → #000000
white    → #FFFFFF
gray-50  → #FAFAFA (最浅)
gray-200 → #E5E5E5 (边框)
gray-500 → #737373 (次要文字)
gray-800 → #262626 (深灰)
```

### 蓝色强调色
```css
primary     → #3B82F6 (默认蓝)
primary-600 → #2563EB (深蓝)
```

---

## 字体系统

### 字体族
```tsx
// 默认无衬线（Inter）
<div className="font-sans">Default Text</div>

// 等宽字体（JetBrains Mono）
<code className="font-mono">Code Block</code>
```

### 字号系统
```css
text-xs   → 12px  (小标签)
text-sm   → 14px  (次要文字)
text-base → 16px  (正文)
text-lg   → 18px  (大正文)
text-xl   → 20px  (小标题)
text-2xl  → 24px  (标题)
text-5xl  → 48px  (大标题)
```

### 字重
```css
font-normal  → 400
font-medium  → 500
font-semibold → 600
font-bold    → 700
font-extrabold → 800
font-black   → 900
```

### 字间距
```css
tracking-tight   → -0.025em (紧凑)
tracking-normal  → 0
tracking-wide    → 0.025em (适中)
tracking-wider   → 0.05em (宽松)
tracking-widest  → 0.1em (最宽，用于全大写)
```

---

## 间距系统

### 常用间距
```css
p-2  → 8px
p-4  → 16px
p-6  → 24px
p-8  → 32px
p-12 → 48px

gap-2 → 8px
gap-4 → 16px
gap-6 → 24px
gap-8 → 32px
```

### 布局
```tsx
// 页面容器
<div className="max-w-7xl mx-auto px-6">
  {/* 1280px最大宽度，两侧24px内边距 */}
</div>

// 网格布局
<div className="grid grid-cols-4 gap-4">
  {/* 4列网格，16px间隙 */}
</div>
```

---

## 组件样式

### 按钮
```tsx
// 主要按钮
<button className="px-6 py-2 bg-black text-white hover:bg-gray-800 tracking-wider text-sm">
  按钮
</button>

// 次要按钮
<button className="px-6 py-2 border border-gray-300 hover:border-black tracking-wider text-sm">
  按钮
</button>

// 使用自定义类
<button className="btn btn-primary">按钮</button>
```

### 卡片
```tsx
// 基础卡片
<div className="border border-gray-200 p-6 hover:border-black transition-all">
  内容
</div>

// 使用自定义类
<div className="card p-6">内容</div>
```

### 输入框
```tsx
// 文本输入
<input 
  type="text" 
  className="w-full px-4 py-2 border border-gray-300 focus:border-black focus:ring-0"
/>

// 使用自定义类
<input type="text" className="input" />
```

### 链接
```tsx
<Link 
  to="/" 
  className="text-gray-500 hover:text-black transition-colors text-xs tracking-widest"
>
  LINK TEXT
</Link>
```

---

## 布局模式

### Sticky导航
```tsx
<header className="sticky top-0 z-50 bg-white border-b border-gray-200">
  <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
    {/* 导航内容 */}
  </div>
</header>
```

### 响应式网格
```tsx
// 移动端1列，平板2列，桌面4列
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
  {items.map(item => (
    <div key={item.id}>卡片</div>
  ))}
</div>
```

### 两栏布局
```tsx
<div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
  <div>左侧内容</div>
  <div>右侧内容</div>
</div>
```

---

## 动画和过渡

### 过渡效果
```tsx
// 基础过渡（150ms cubic-bezier）
<div className="transition-all">...</div>

// 颜色过渡
<div className="transition-colors">...</div>

// 变换过渡
<div className="transition-transform">...</div>

// 组合
<button className="hover:bg-gray-800 hover:translate-x-1 transition-all">
  Hover me
</button>
```

### Hover效果
```tsx
// 文字颜色
<span className="text-gray-500 hover:text-black">...</span>

// 边框
<div className="border-gray-200 hover:border-black">...</div>

// 背景
<div className="hover:bg-gray-50">...</div>

// 移动
<div className="hover:translate-x-1">...</div>
```

---

## 自定义工具类

### 文字平衡
```tsx
<h1 className="text-balance">
  长标题文字会自动平衡换行
</h1>
```

### 紧凑间距
```tsx
<div className="space-compact">
  <p>段落1</p>
  <p>段落2</p>
  {/* 自动0.5rem间距 */}
</div>
```

---

## 响应式断点

```css
sm:   640px
md:   768px
lg:   1024px
xl:   1280px
2xl:  1536px
```

### 使用示例
```tsx
<div className="text-sm md:text-base lg:text-lg">
  响应式文字大小
</div>

<div className="grid-cols-1 md:grid-cols-2 lg:grid-cols-4">
  响应式网格
</div>
```

---

## 设计规范

### 禁止使用
❌ 渐变色（bg-gradient-*）
❌ 过度圆角（rounded-xl以上）
❌ 重阴影（shadow-xl）
❌ 过多颜色
❌ 动画效果（animate-*）

### 推荐使用
✅ 黑白灰配色
✅ 简单边框（border）
✅ 轻微过渡（transition）
✅ 充足留白（p-6, gap-4）
✅ 清晰字体（tracking-tight/wide）

---

## 常用组合

### 页面标题
```tsx
<h1 className="text-5xl font-bold tracking-tight">
  页面标题
</h1>
```

### 次要标题
```tsx
<h2 className="text-2xl font-bold tracking-tight mb-8">
  次要标题
</h2>
```

### 正文
```tsx
<p className="text-base text-gray-600 leading-relaxed">
  正文内容
</p>
```

### 小标签
```tsx
<span className="text-xs text-gray-500 tracking-widest">
  LABEL TEXT
</span>
```

### 分隔线
```tsx
<div className="h-px bg-gray-200"></div>
<div className="w-px h-4 bg-gray-200"></div>
```

---

## VS Code 插件推荐

### Tailwind CSS IntelliSense
自动补全和类名提示

### Prettier + prettier-plugin-tailwindcss
自动排序类名：
```tsx
// Before
<div className="text-black p-4 border bg-white">

// After（自动排序）
<div className="border bg-white p-4 text-black">
```

---

## 性能优化

### 生产构建
Tailwind会自动移除未使用的样式：
```bash
npm run build
# 只包含实际使用的CSS类
```

### JIT模式（已默认启用）
即时编译，按需生成样式

---

## 快速参考

### 完整示例
```tsx
export default function ExampleCard() {
  return (
    <div className="max-w-7xl mx-auto px-6 py-16">
      <h2 className="text-2xl font-bold tracking-tight mb-8">
        标题
      </h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="border border-gray-200 hover:border-black transition-all p-6">
          <div className="w-10 h-10 border border-gray-200 flex items-center justify-center mb-4">
            Icon
          </div>
          <h3 className="text-base font-bold mb-2">
            卡片标题
          </h3>
          <p className="text-xs text-gray-600">
            卡片描述文字
          </p>
        </div>
      </div>
    </div>
  )
}
```

---

**设计原则：简洁、专业、可维护**

