# Vercel 部署完整指南 - tools.lanxin.me
## Complete Vercel Deployment Guide

---

## 📋 前置准备

### 1. 确保代码已提交到GitHub

```bash
# 检查Git状态
git status

# 如果有未提交的更改，先提交
git add .
git commit -m "准备部署到Vercel"
git push origin main
```

### 2. 准备GitHub账号

- 如果没有GitHub账号，先注册: https://github.com
- 如果没有仓库，先创建并推送代码

---

## 🚀 方法1: 通过网页部署（推荐，最简单）

### Step 1: 登录Vercel

1. 访问: https://vercel.com
2. 点击右上角 "Sign Up" 或 "Log In"
3. 选择 "Continue with GitHub"（使用GitHub账号登录）

### Step 2: 导入项目

1. 登录后，点击 "Add New..." → "Project"
2. 在 "Import Git Repository" 中找到你的仓库
3. 如果没看到，点击 "Adjust GitHub App Permissions" 授权访问仓库
4. 选择你的仓库，点击 "Import"

### Step 3: 配置项目

Vercel会自动检测到Vite项目，但需要确认以下配置：

#### Framework Preset
- ✅ 应该自动识别为 "Vite"
- 如果没有，手动选择 "Vite"

#### Build and Output Settings
```
Build Command: npm run build
Output Directory: dist
Install Command: npm install
```

#### Environment Variables（可选）
如果需要，可以添加：
```
SITE_URL=https://tools.lanxin.me
```

### Step 4: 部署

1. 点击 "Deploy" 按钮
2. 等待构建完成（通常1-3分钟）
3. 部署成功后，会显示一个预览URL（如 `your-project.vercel.app`）

### Step 5: 添加自定义域名

1. 在项目页面，点击 "Settings" → "Domains"
2. 输入域名: `tools.lanxin.me`
3. 点击 "Add"
4. 按照提示配置DNS

#### DNS配置
在域名管理后台（如Cloudflare）添加：

```
类型: CNAME
名称: tools
目标: cname.vercel-dns.com
代理状态: 仅DNS（关闭代理）
TTL: 自动
```

5. 等待DNS生效（通常几分钟到几小时）
6. Vercel会自动配置HTTPS证书

---

## 💻 方法2: 通过CLI部署（适合开发者）

### Step 1: 安装Vercel CLI

```bash
npm i -g vercel
```

### Step 2: 登录

```bash
vercel login
```

会打开浏览器进行登录。

### Step 3: 部署

```bash
# 在项目根目录执行
vercel

# 首次部署会询问一些问题：
# - Set up and deploy? Y
# - Which scope? (选择你的账号)
# - Link to existing project? N (首次部署选N)
# - Project name? (输入项目名，如 lanxin-tools)
# - Directory? ./ (当前目录)
# - Override settings? N
```

### Step 4: 生产环境部署

```bash
# 部署到生产环境
vercel --prod
```

### Step 5: 添加域名

```bash
# 添加自定义域名
vercel domains add tools.lanxin.me
```

然后按照提示配置DNS。

---

## ✅ 部署后验证

### 1. 检查网站可访问性

```bash
# 检查主域名
curl -I https://tools.lanxin.me

# 应该返回 200 OK
```

### 2. 检查Sitemap

```bash
# 检查sitemap
curl https://tools.lanxin.me/sitemap.xml

# 应该返回XML内容
```

### 3. 检查Robots.txt

```bash
# 检查robots.txt
curl https://tools.lanxin.me/robots.txt
```

### 4. 浏览器测试

1. 打开: https://tools.lanxin.me
2. 检查所有页面是否正常加载
3. 测试语言切换功能
4. 测试文件上传下载功能

---

## 🔧 Vercel配置说明

### vercel.json 配置文件

已创建 `vercel.json` 文件，包含：

```json
{
  "version": 2,
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/index.html"
    }
  ]
}
```

**说明**:
- `rewrites`: 将所有路由重写到 `index.html`，支持React Router
- `buildCommand`: 构建命令
- `outputDirectory`: 输出目录（Vite默认是 `dist`）

### 环境变量配置

如果需要设置环境变量：

1. 在Vercel项目页面 → Settings → Environment Variables
2. 添加变量:
   ```
   Name: SITE_URL
   Value: https://tools.lanxin.me
   Environment: Production, Preview, Development
   ```

---

## 📊 部署后设置

### 1. Google Search Console

1. 访问: https://search.google.com/search-console
2. 添加属性: `https://tools.lanxin.me`
3. 验证方式:
   - **HTML文件**: 下载验证文件，上传到 `public/` 目录
   - **DNS**: 添加TXT记录
4. 提交Sitemap: `sitemap.xml`

### 2. 监控和日志

Vercel提供：
- **Deployments**: 查看所有部署历史
- **Analytics**: 查看访问统计（需要升级）
- **Logs**: 查看构建和运行日志

---

## 🔄 自动部署

### GitHub集成

Vercel会自动：
- ✅ 监听GitHub push事件
- ✅ 自动触发构建和部署
- ✅ 为每个PR创建预览部署
- ✅ 部署成功后发送通知

### 工作流程

```
Git Push → GitHub Webhook → Vercel自动构建 → 自动部署 → 网站更新
```

---

## 🐛 常见问题

### Q1: 构建失败

**错误**: Build failed
**解决**:
1. 检查构建日志（Vercel Dashboard → Deployments → 点击失败的部署）
2. 确保 `package.json` 中的 `build` 脚本正确
3. 确保所有依赖都已安装
4. 检查是否有TypeScript错误

### Q2: 404错误（路由问题）

**错误**: 刷新页面显示404
**解决**:
- ✅ 已配置 `vercel.json` 中的 `rewrites` 规则
- 确保所有路由都重写到 `index.html`

### Q3: 域名无法访问

**错误**: DNS解析失败
**解决**:
1. 检查DNS CNAME记录是否正确
2. 等待DNS传播（最多48小时）
3. 使用 `dig tools.lanxin.me` 检查DNS解析

### Q4: HTTPS证书错误

**错误**: SSL证书无效
**解决**:
- Vercel自动配置，等待几分钟后刷新
- 确保DNS已正确配置

### Q5: Sitemap无法访问

**错误**: 404 Not Found
**解决**:
1. 确保构建时生成了 `dist/sitemap.xml`
2. 检查 `vercel.json` 中的headers配置
3. 重新部署

---

## 📈 性能优化

### Vercel自动优化

- ✅ 全球CDN加速
- ✅ 自动Gzip压缩
- ✅ 自动图片优化（需要升级）
- ✅ Edge Network（边缘网络）

### 手动优化建议

1. **代码分割**: 已配置（vite.config.ts）
2. **懒加载**: 路由组件懒加载
3. **资源压缩**: Vite自动处理
4. **缓存策略**: Vercel自动配置

---

## 🎯 部署检查清单

部署前：
- [x] 代码已提交到GitHub
- [x] `vercel.json` 已创建
- [x] 构建命令正确（`npm run build`）
- [x] 输出目录正确（`dist`）

部署后：
- [ ] 网站可访问: https://tools.lanxin.me
- [ ] HTTPS证书有效
- [ ] 所有页面正常加载
- [ ] Sitemap可访问
- [ ] Robots.txt可访问
- [ ] 语言切换功能正常
- [ ] 文件上传下载功能正常

SEO设置：
- [ ] Google Search Console验证通过
- [ ] Sitemap已提交
- [ ] 首页已请求索引
- [ ] 工具页面已请求索引

---

## 🎉 完成！

部署完成后，你的网站将在以下地址可访问：

- **生产环境**: https://tools.lanxin.me
- **预览环境**: https://your-project.vercel.app（每次部署都有新URL）

**下一步**: 按照 `PRE_LAUNCH_CHECKLIST.md` 进行上线前检查！

---

## 📞 需要帮助？

- Vercel文档: https://vercel.com/docs
- Vercel支持: https://vercel.com/support
- 项目Issues: GitHub仓库Issues

**祝部署顺利！** 🚀

