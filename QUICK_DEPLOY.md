# 🚀 Vercel 快速部署指南

## 方法一：通过网站部署（推荐，5分钟完成）

### 步骤：

1. **访问 Vercel**
   - 打开 https://vercel.com
   - 点击右上角 "Sign Up" 或 "Log In"
   - 选择 "Continue with GitHub"（使用GitHub账号登录）

2. **导入项目**
   - 登录后，点击 "Add New..." → "Project"
   - 在仓库列表中找到 `vaizhong/lanxin-tools`
   - 如果没看到，点击 "Adjust GitHub App Permissions" 授权访问仓库
   - 点击仓库右侧的 "Import"

3. **配置项目**（通常会自动检测，只需确认）
   - Framework Preset: **Vite** ✅
   - Build Command: `npm run build` ✅
   - Output Directory: `dist` ✅
   - Install Command: `npm install` ✅

4. **部署**
   - 点击 "Deploy" 按钮
   - 等待 1-3 分钟构建完成
   - 部署成功后会显示预览 URL（如 `lanxin-tools.vercel.app`）

5. **完成！** 🎉
   - 你的网站已经上线了
   - 每次推送到 GitHub 的 `main` 分支都会自动部署

---

## 方法二：使用 CLI 部署

### 步骤：

1. **登录 Vercel**
   ```bash
   vercel login
   ```
   - 会打开浏览器，完成登录授权

2. **部署到生产环境**
   ```bash
   vercel --prod
   ```
   - 首次部署会询问一些问题，按提示回答即可
   - 或使用自动模式：`vercel --prod --yes`

3. **后续更新**
   ```bash
   # 提交代码到 GitHub
   git add .
   git commit -m "更新内容"
   git push
   
   # 如果需要手动部署
   vercel --prod
   ```

---

## ✅ 部署后检查

1. **访问网站**
   - 打开 Vercel 提供的预览 URL
   - 检查页面是否正常加载

2. **检查功能**
   - 测试工具页面是否正常
   - 测试文件上传下载功能
   - 测试语言切换功能

3. **查看部署日志**
   - 在 Vercel Dashboard 中查看构建日志
   - 如有错误，查看详细错误信息

---

## 🔧 项目配置说明

项目已包含 `vercel.json` 配置文件，包含：
- ✅ 构建命令：`npm run build`
- ✅ 输出目录：`dist`
- ✅ SPA 路由重写规则
- ✅ Sitemap 和 Robots.txt 的 Content-Type 头

无需额外配置，直接部署即可！

---

## 📝 注意事项

1. **自动部署**：连接 GitHub 后，每次 push 都会自动部署
2. **预览部署**：每个 Pull Request 都会创建预览部署
3. **环境变量**：如需环境变量，在 Vercel Dashboard → Settings → Environment Variables 中添加
4. **自定义域名**：可在 Settings → Domains 中添加自定义域名

---

## 🆘 遇到问题？

- **构建失败**：查看 Vercel Dashboard 中的构建日志
- **404 错误**：检查 `vercel.json` 中的 rewrites 配置
- **依赖安装失败**：检查 `package.json` 中的依赖是否正确

---

**推荐使用方法一（网站部署），最简单快捷！** 🚀

