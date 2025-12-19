# 上线前检查清单 - tools.lanxin.me
## Pre-Launch Checklist

---

## ✅ 配置完成检查

### 域名配置 ✅
- [x] 所有URL已更新为 `tools.lanxin.me`
- [x] `index.html` 中的meta标签已更新
- [x] `robots.txt` 中的sitemap URL已更新
- [x] `generate-sitemap.js` 中的baseUrl已更新
- [x] 内联脚本中的URL已更新

### SEO配置 ✅
- [x] Canonical URL: `https://tools.lanxin.me/`
- [x] Open Graph标签: `https://tools.lanxin.me/`
- [x] Twitter Card标签: `https://tools.lanxin.me/`
- [x] hreflang链接: `https://tools.lanxin.me/?lang=zh|en`
- [x] Sitemap: `https://tools.lanxin.me/sitemap.xml`
- [x] Robots.txt: `https://tools.lanxin.me/robots.txt`

---

## 🚀 部署步骤

### Step 1: DNS配置

在域名DNS管理中添加CNAME记录：

```
类型: CNAME
名称: tools
目标: cname.vercel-dns.com
TTL: 自动
```

**注意**: 如果使用Cloudflare，关闭代理（仅DNS模式）

### Step 2: Vercel部署

1. 登录 Vercel: https://vercel.com
2. 导入项目（GitHub仓库）
3. 添加域名: `tools.lanxin.me`
4. 设置环境变量（可选）:
   ```
   SITE_URL=https://tools.lanxin.me
   ```
5. 部署

### Step 3: 验证部署

```bash
# 检查网站可访问性
curl -I https://tools.lanxin.me

# 检查sitemap
curl https://tools.lanxin.me/sitemap.xml

# 检查robots.txt
curl https://tools.lanxin.me/robots.txt
```

---

## 📊 Google Search Console设置

### 1. 添加属性

1. 访问: https://search.google.com/search-console
2. 点击"添加属性"
3. 选择"URL前缀"
4. 输入: `https://tools.lanxin.me`
5. 验证方式选择:
   - **方式1**: HTML文件验证（推荐）
     - 下载验证文件
     - 上传到 `public/` 目录
     - 重新部署
   - **方式2**: DNS验证
     - 添加TXT记录: `google-site-verification=XXXXXXXXXX`

### 2. 提交Sitemap

验证通过后：
1. 左侧菜单 → "Sitemap"
2. 输入: `sitemap.xml`
3. 点击"提交"

### 3. 请求索引

#### 首页（立即提交）
- `https://tools.lanxin.me`
- `https://tools.lanxin.me/?lang=zh`
- `https://tools.lanxin.me/?lang=en`

#### 重要工具页面（分批提交，每天最多500个）

**PDF工具**:
- `https://tools.lanxin.me/tools/pdf-merger`
- `https://tools.lanxin.me/tools/pdf-splitter`
- `https://tools.lanxin.me/tools/pdf-to-image`
- `https://tools.lanxin.me/tools/image-to-pdf`
- `https://tools.lanxin.me/tools/pdf-watermark`

**Excel工具**:
- `https://tools.lanxin.me/tools/splitter`
- `https://tools.lanxin.me/tools/merger`
- `https://tools.lanxin.me/tools/converter`
- `https://tools.lanxin.me/tools/dedup`
- `https://tools.lanxin.me/tools/vlookup`

**图片工具**:
- `https://tools.lanxin.me/tools/image-compressor`
- `https://tools.lanxin.me/tools/image-converter`
- `https://tools.lanxin.me/tools/image-cropper`

**地图工具**:
- `https://tools.lanxin.me/tools/coordinate-converter`
- `https://tools.lanxin.me/tools/geocoding`

---

## 🔍 上线后验证

### 技术验证

- [ ] 网站可访问: https://tools.lanxin.me
- [ ] HTTPS证书有效（绿色锁）
- [ ] 所有页面正常加载
- [ ] 语言切换功能正常
- [ ] 文件上传功能正常
- [ ] 文件下载功能正常

### SEO验证

- [ ] Sitemap可访问: https://tools.lanxin.me/sitemap.xml
- [ ] Robots.txt可访问: https://tools.lanxin.me/robots.txt
- [ ] Google Search Console验证通过
- [ ] Sitemap提交成功
- [ ] 首页已请求索引
- [ ] 检查页面源代码，确认meta标签正确

### 性能验证

- [ ] 页面加载速度 < 3秒
- [ ] 移动端显示正常
- [ ] 所有资源加载正常

---

## 📈 监控设置

### Google Analytics（可选但推荐）

1. 创建Google Analytics账号
2. 获取跟踪ID: `G-XXXXXXXXXX`
3. 在 `index.html` 的 `<head>` 中添加GA代码

### Google Tag Manager（可选）

1. 创建GTM容器
2. 获取容器ID: `GTM-XXXXXXX`
3. 在 `index.html` 中添加GTM代码

---

## 🎯 快速收录技巧

### 1. 社交媒体分享

发布到以下平台，增加外链：
- 知乎（回答相关问题）
- CSDN（发布技术文章）
- GitHub（README中添加链接）
- Twitter（分享工具）

### 2. 外链建设

- GitHub: 在README中添加网站链接
- 技术博客: 友情链接交换
- 工具导航站: 提交到工具导航网站

### 3. 内容营销

每周发布1-2篇内容：
- "如何使用Excel拆分工具"
- "PDF合并工具使用教程"
- "图片压缩工具完全指南"

---

## ⚠️ 常见问题处理

### DNS配置问题

**问题**: 域名无法访问
**解决**:
1. 检查CNAME记录是否正确
2. 等待DNS传播（最多48小时）
3. 使用 `dig tools.lanxin.me` 检查解析

### HTTPS证书问题

**问题**: 证书错误
**解决**:
1. Vercel自动配置，等待几分钟
2. 确保DNS已正确配置
3. 清除浏览器缓存

### Google Search Console验证失败

**问题**: 验证不通过
**解决**:
1. 检查验证文件是否在正确位置
2. 检查DNS TXT记录
3. 等待DNS传播后重试

---

## 📝 上线后第一周任务

### Day 1
- [ ] 验证所有功能正常
- [ ] 提交Google Search Console
- [ ] 提交Sitemap
- [ ] 请求索引首页

### Day 2-3
- [ ] 请求索引所有工具页面
- [ ] 检查Google Search Console索引状态
- [ ] 发布社交媒体内容

### Day 4-7
- [ ] 监控流量数据
- [ ] 优化低排名页面
- [ ] 发布内容营销文章
- [ ] 建设外链

---

## ✅ 完成标志

当以下条件都满足时，说明上线成功：

1. ✅ 网站可正常访问
2. ✅ Google Search Console验证通过
3. ✅ Sitemap提交成功
4. ✅ 首页已被Google索引
5. ✅ 至少10个工具页面已被索引
6. ✅ 无SEO错误警告

---

**准备就绪！开始部署吧！** 🚀

