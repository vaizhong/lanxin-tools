# 部署指南 - tools.lanxin.me
## Deployment Guide for tools.lanxin.me

---

## 🚀 快速部署步骤

### 1. 环境准备

```bash
# 安装依赖
npm install

# 设置环境变量（可选，默认使用tools.lanxin.me）
export SITE_URL=https://tools.lanxin.me
```

### 2. 构建项目

```bash
# 构建生产版本
npm run build

# 构建后的文件在 dist/ 目录
```

### 3. 部署到Vercel（推荐）

#### 方法1: Vercel CLI
```bash
# 安装Vercel CLI
npm i -g vercel

# 登录
vercel login

# 部署
vercel --prod
```

#### 方法2: Vercel Dashboard
1. 访问 https://vercel.com
2. 导入GitHub仓库
3. 设置环境变量: `SITE_URL=https://tools.lanxin.me`
4. 部署

### 4. 配置二级域名

#### DNS配置（以Cloudflare为例）

```
类型: CNAME
名称: tools
目标: cname.vercel-dns.com
代理状态: 仅DNS (关闭代理)
TTL: 自动
```

#### Vercel域名配置
1. 在Vercel项目设置中添加域名 `tools.lanxin.me`
2. 按照Vercel提示配置DNS CNAME记录
3. 等待DNS生效（通常几分钟到几小时）

### 5. 配置HTTPS

Vercel会自动为 `tools.lanxin.me` 配置HTTPS证书（Let's Encrypt），无需手动配置。

---

## 📊 Google Search Console配置

### 1. 验证域名

1. 访问: https://search.google.com/search-console
2. 添加属性: `https://tools.lanxin.me`
3. 选择"URL前缀"验证方式（推荐）
4. 下载HTML验证文件，上传到 `public/` 目录
5. 或使用DNS TXT记录验证

#### DNS TXT记录验证（推荐）
```
类型: TXT
名称: tools
值: google-site-verification=XXXXXXXXXX
```

### 2. 提交Sitemap

1. 在Search Console中，进入"Sitemap"
2. 添加sitemap: `https://tools.lanxin.me/sitemap.xml`
3. 提交

### 3. 请求索引（重要！）

#### 批量提交工具页面
1. 在Search Console中，使用"URL检查工具"
2. 提交以下URL：

**首页**:
- `https://tools.lanxin.me`
- `https://tools.lanxin.me/?lang=zh`
- `https://tools.lanxin.me/?lang=en`

**工具页面**（每天可提交最多500个）:
- `https://tools.lanxin.me/tools/pdf-merger`
- `https://tools.lanxin.me/tools/pdf-splitter`
- `https://tools.lanxin.me/tools/image-compressor`
- ... (所有工具页面)

**提示**: 可以创建一个脚本批量提交，或使用Google Indexing API。

---

## 🔍 验证部署

### 检查清单

- [ ] 网站可以正常访问: https://tools.lanxin.me
- [ ] HTTPS证书有效（绿色锁图标）
- [ ] 所有页面正常加载
- [ ] sitemap.xml可访问: https://tools.lanxin.me/sitemap.xml
- [ ] robots.txt可访问: https://tools.lanxin.me/robots.txt
- [ ] Google Search Console验证通过
- [ ] Sitemap提交成功
- [ ] 首页已请求索引
- [ ] 所有工具页面已请求索引

### 测试命令

```bash
# 检查sitemap
curl https://tools.lanxin.me/sitemap.xml

# 检查robots.txt
curl https://tools.lanxin.me/robots.txt

# 检查首页
curl -I https://tools.lanxin.me

# 检查HTTPS证书
openssl s_client -connect tools.lanxin.me:443 -servername tools.lanxin.me
```

---

## 📈 SEO优化检查

### 1. Canonical URL检查

确保所有页面的canonical URL正确：
- ✅ 首页: `https://tools.lanxin.me/`
- ✅ 工具页面: `https://tools.lanxin.me/tools/{tool-id}`
- ✅ 不包含查询参数（如`?lang=zh`）

### 2. hreflang检查

确保hreflang链接正确：
- ✅ 中文: `https://tools.lanxin.me/?lang=zh`
- ✅ 英文: `https://tools.lanxin.me/?lang=en`
- ✅ 默认: `https://tools.lanxin.me/`

### 3. Open Graph检查

确保OG标签正确：
- ✅ `og:url`: `https://tools.lanxin.me/`
- ✅ `og:image`: `https://tools.lanxin.me/og-image.png`
- ✅ `og:locale`: `zh_CN` / `en_US`

### 4. Sitemap检查

确保sitemap包含：
- ✅ 首页URL
- ✅ 所有工具页面URL
- ✅ 每个URL的hreflang链接

---

## 🎯 上线前最终检查

### SEO检查清单

- [x] 所有URL已更新为 `tools.lanxin.me`
- [x] Canonical URL正确
- [x] hreflang链接正确
- [x] Open Graph标签正确
- [x] Twitter Card标签正确
- [x] Sitemap.xml正确生成
- [x] robots.txt正确配置
- [x] 结构化数据（JSON-LD）正确
- [ ] OG图片已创建（`public/og-image.png`）
- [ ] Google Analytics已配置（可选）
- [ ] Google Tag Manager已配置（可选）

### 性能检查

- [ ] 页面加载速度 < 3秒
- [ ] 移动端友好（响应式设计）
- [ ] HTTPS证书有效
- [ ] CDN已启用（Vercel自动提供）

### 功能检查

- [ ] 所有工具页面正常加载
- [ ] 语言切换功能正常
- [ ] 文件上传功能正常
- [ ] 文件下载功能正常
- [ ] 错误处理正常

---

## 📊 Google Search Console设置

### 1. 添加属性

1. 访问: https://search.google.com/search-console
2. 点击"添加属性"
3. 选择"URL前缀"
4. 输入: `https://tools.lanxin.me`
5. 选择验证方式（HTML文件或DNS）

### 2. 提交Sitemap

1. 在左侧菜单选择"Sitemap"
2. 输入: `sitemap.xml`
3. 点击"提交"

### 3. 请求索引

#### 方法1: 手动提交（推荐初期）
1. 使用"URL检查工具"
2. 逐个提交重要页面
3. 每天最多500个URL

#### 方法2: 使用Google Indexing API（推荐批量）
需要服务账号和API密钥，可以编写脚本批量提交。

---

## 🚨 常见问题

### Q: DNS配置后无法访问
A: 
- 检查CNAME记录是否正确
- 等待DNS传播（最多48小时）
- 使用 `dig tools.lanxin.me` 检查DNS解析

### Q: HTTPS证书错误
A: 
- Vercel自动配置，等待几分钟后刷新
- 确保DNS已正确配置

### Q: Google Search Console验证失败
A: 
- 检查验证文件是否在 `public/` 目录
- 或检查DNS TXT记录是否正确
- 等待DNS传播

### Q: Sitemap无法访问
A: 
- 确保构建时生成了sitemap.xml
- 检查文件路径: `dist/sitemap.xml`
- 确保部署后文件存在

---

## 📝 上线后监控

### 第1周监控指标

- Google Search Console:
  - 索引覆盖率
  - 点击率（CTR）
  - 平均排名
  - 搜索查询

- Google Analytics（如果已配置）:
  - 页面浏览量（PV）
  - 独立访客（UV）
  - 跳出率
  - 平均停留时间

### 每日检查

1. 检查Google Search Console错误
2. 检查网站可访问性
3. 检查新页面是否被索引
4. 监控流量变化

---

## 🎉 上线完成！

部署完成后：
1. ✅ 验证所有功能正常
2. ✅ 提交Google Search Console
3. ✅ 提交Sitemap
4. ✅ 请求索引重要页面
5. ✅ 开始监控和优化

**祝上线顺利！** 🚀

---

**相关文档**:
- `GOOGLE_SEO_STRATEGY.md` - SEO策略
- `SEO_AUDIT_REPORT.md` - SEO检测报告
- `SUBDOMAIN_STRATEGY.md` - 二级域名策略

