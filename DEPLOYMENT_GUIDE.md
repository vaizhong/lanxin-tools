# 部署指南 - lanxin.me
## Deployment Guide for lanxin.me

---

## 🚀 快速部署步骤

### 1. 环境准备

```bash
# 安装依赖
npm install

# 设置环境变量（可选，默认使用lanxin.me）
export SITE_URL=https://lanxin.me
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
3. 设置环境变量: `SITE_URL=https://lanxin.me`
4. 部署

### 4. 配置域名

#### Vercel域名配置
1. 在Vercel项目设置中添加域名 `lanxin.me`
2. 配置DNS记录（根据Vercel提示）
3. 等待DNS生效（通常几分钟到几小时）

#### DNS配置示例
```
类型: A
名称: @
值: 76.76.21.21 (Vercel IP)

类型: CNAME
名称: www
值: cname.vercel-dns.com
```

### 5. 配置HTTPS

Vercel自动提供HTTPS证书（Let's Encrypt），无需手动配置。

---

## 📊 Google Search Console配置

### 1. 验证域名

1. 访问: https://search.google.com/search-console
2. 添加属性: `https://lanxin.me`
3. 选择"域名"验证方式
4. 添加DNS TXT记录:
   ```
   类型: TXT
   名称: @
   值: google-site-verification=XXXXXXXXXX
   ```

### 2. 提交Sitemap

1. 在Search Console中，进入"Sitemap"
2. 添加sitemap: `https://lanxin.me/sitemap.xml`
3. 提交

### 3. 请求索引

1. 在Search Console中，使用"URL检查工具"
2. 输入首页URL: `https://lanxin.me`
3. 点击"请求编入索引"
4. 重复此步骤提交所有工具页面

---

## 🔍 验证部署

### 检查清单

- [ ] 网站可以正常访问: https://lanxin.me
- [ ] HTTPS证书有效（绿色锁图标）
- [ ] 所有页面正常加载
- [ ] sitemap.xml可访问: https://lanxin.me/sitemap.xml
- [ ] robots.txt可访问: https://lanxin.me/robots.txt
- [ ] Google Search Console验证通过
- [ ] Sitemap提交成功
- [ ] 首页已请求索引

### 测试命令

```bash
# 检查sitemap
curl https://lanxin.me/sitemap.xml

# 检查robots.txt
curl https://lanxin.me/robots.txt

# 检查首页
curl -I https://lanxin.me
```

---

## 📈 部署后优化

### 1. 添加Google Analytics

在 `index.html` 的 `<head>` 中添加:

```html
<!-- Google Analytics -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXXXXXXXX"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-XXXXXXXXXX');
</script>
```

### 2. 添加Google Tag Manager

在 `index.html` 的 `<head>` 中添加:

```html
<!-- Google Tag Manager -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-XXXXXXX');</script>
```

在 `<body>` 开始处添加:

```html
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-XXXXXXX"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
```

### 3. 创建OG图片

创建 `public/og-image.png` (1200x630px)
- 包含网站名称: "蓝心工具 / LanXin Tools"
- 包含主要功能图标
- 使用品牌色彩（蓝色主题）

### 4. 性能优化

- [ ] 启用CDN（Vercel自动提供）
- [ ] 启用Gzip压缩
- [ ] 优化图片大小
- [ ] 使用懒加载

---

## 🐛 常见问题

### Q: 域名无法访问
A: 检查DNS配置是否正确，等待DNS传播（最多48小时）

### Q: HTTPS证书错误
A: Vercel自动配置，等待几分钟后刷新

### Q: Sitemap无法访问
A: 确保构建时生成了sitemap.xml，检查文件路径

### Q: Google Search Console验证失败
A: 确保DNS TXT记录已正确添加，等待DNS传播

---

## 📞 支持

如有问题，请检查:
1. Vercel部署日志
2. Google Search Console错误信息
3. 浏览器控制台错误

---

**部署完成后，按照 `GOOGLE_SEO_STRATEGY.md` 中的策略进行SEO优化！**

