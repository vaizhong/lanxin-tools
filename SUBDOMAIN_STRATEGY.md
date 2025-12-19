# lanxin.me 二级域名策略
## Subdomain Strategy for lanxin.me

---

## 🎯 二级域名建议

### 推荐方案

#### 方案1: 使用主域名（推荐）⭐⭐⭐⭐⭐
- **主域名**: `lanxin.me`
- **www**: `www.lanxin.me` (重定向到主域名)
- **优势**: 
  - SEO权重集中
  - 用户记忆简单
  - 品牌统一
  - 配置简单

#### 方案2: 功能分类二级域名 ⭐⭐⭐
- **主站**: `lanxin.me` (首页)
- **工具**: `tools.lanxin.me` (所有工具)
- **文档**: `docs.lanxin.me` (使用文档)
- **优势**: 
  - 功能清晰
  - 可独立扩展
- **劣势**: 
  - SEO权重分散
  - 配置复杂

#### 方案3: 语言分类二级域名 ⭐⭐
- **中文**: `zh.lanxin.me` 或 `cn.lanxin.me`
- **英文**: `en.lanxin.me`
- **优势**: 语言隔离
- **劣势**: 
  - 当前已有 `?lang=zh` 方案更好
  - SEO权重分散

**最终推荐**: **方案1 - 使用主域名 lanxin.me**

---

## 📋 二级域名配置方案

### 方案A: 主域名 + www重定向（推荐）

#### DNS配置
```
类型: A
名称: @
值: [Vercel IP] 或 [服务器IP]

类型: CNAME
名称: www
值: cname.vercel-dns.com
```

#### Vercel配置
1. 添加域名: `lanxin.me`
2. 添加域名: `www.lanxin.me`
3. 设置重定向: `www.lanxin.me` → `lanxin.me` (301重定向)

#### SEO配置
- Canonical URL: `https://lanxin.me`
- 所有 `www.lanxin.me` 请求重定向到 `lanxin.me`
- 确保权重集中在主域名

---

### 方案B: 工具子域名（可选）

如果需要独立部署工具：

#### DNS配置
```
类型: CNAME
名称: tools
值: cname.vercel-dns.com
```

#### 使用场景
- 工具页面: `tools.lanxin.me`
- 主站: `lanxin.me` (仅首页和介绍)

**注意**: 不推荐此方案，因为会分散SEO权重。

---

## 🔧 具体配置步骤

### 1. Vercel域名配置

#### 添加主域名
1. 进入Vercel项目设置
2. 点击 "Domains"
3. 添加 `lanxin.me`
4. 按照提示配置DNS

#### 添加www子域名
1. 添加 `www.lanxin.me`
2. 在 "Redirects" 中设置:
   ```
   Source: www.lanxin.me/*
   Destination: https://lanxin.me/$1
   Status: 301
   ```

### 2. DNS配置（以Cloudflare为例）

#### A记录（主域名）
```
类型: A
名称: @
IPv4地址: 76.76.21.21 (Vercel IP)
代理状态: 仅DNS (关闭代理)
TTL: 自动
```

#### CNAME记录（www）
```
类型: CNAME
名称: www
目标: cname.vercel-dns.com
代理状态: 仅DNS
TTL: 自动
```

### 3. SSL证书配置

Vercel会自动为所有添加的域名配置SSL证书（Let's Encrypt），无需手动配置。

---

## 📊 SEO影响分析

### 使用主域名（推荐）✅

**优势**:
- ✅ SEO权重集中
- ✅ 域名权威性高
- ✅ 用户信任度高
- ✅ 配置简单

**劣势**:
- ❌ 无（这是最佳实践）

### 使用二级域名 ⚠️

**优势**:
- ✅ 功能分离
- ✅ 可独立扩展

**劣势**:
- ❌ SEO权重分散
- ❌ 需要分别建立权威性
- ❌ 配置复杂
- ❌ 用户记忆负担

---

## 🎯 推荐配置

### 最终配置方案

```
主域名: lanxin.me (主要使用)
www: www.lanxin.me → 301重定向到 lanxin.me
```

### 理由
1. **SEO最佳实践**: Google推荐使用主域名，权重集中
2. **用户体验**: 用户输入简单，记忆负担小
3. **品牌统一**: 所有流量指向一个域名
4. **配置简单**: 只需配置重定向

---

## 📝 实施步骤

### Step 1: DNS配置
1. 添加A记录: `@` → Vercel IP
2. 添加CNAME记录: `www` → `cname.vercel-dns.com`

### Step 2: Vercel配置
1. 添加域名: `lanxin.me`
2. 添加域名: `www.lanxin.me`
3. 设置重定向规则

### Step 3: 验证
```bash
# 检查主域名
curl -I https://lanxin.me

# 检查www重定向
curl -I https://www.lanxin.me
# 应该返回 301 重定向到 lanxin.me
```

### Step 4: Google Search Console
1. 添加属性: `https://lanxin.me`
2. 验证所有权
3. 提交sitemap: `https://lanxin.me/sitemap.xml`

---

## ⚠️ 注意事项

### 1. 避免重复内容
- 确保 `www.lanxin.me` 和 `lanxin.me` 不会同时被索引
- 使用301重定向统一到主域名

### 2. Canonical URL
- 所有页面的canonical URL统一使用 `https://lanxin.me`
- 不要包含 `www`

### 3. Sitemap
- Sitemap中只包含 `https://lanxin.me` 的URL
- 不要包含 `www.lanxin.me` 的URL

### 4. 内部链接
- 所有内部链接使用相对路径或 `https://lanxin.me`
- 避免使用 `www.lanxin.me`

---

## 🔍 验证清单

部署后验证:

- [ ] `https://lanxin.me` 可以正常访问
- [ ] `https://www.lanxin.me` 301重定向到 `lanxin.me`
- [ ] SSL证书有效（绿色锁图标）
- [ ] 所有页面canonical URL正确
- [ ] Sitemap只包含主域名URL
- [ ] Google Search Console验证通过
- [ ] 无重复内容警告

---

## 💡 额外建议

### 如果未来需要二级域名

可以考虑以下场景：

1. **API服务**: `api.lanxin.me`
   - 如果未来需要提供API服务

2. **CDN资源**: `cdn.lanxin.me` 或 `static.lanxin.me`
   - 静态资源加速

3. **管理后台**: `admin.lanxin.me`
   - 管理后台（需要认证）

**但当前阶段，建议只使用主域名 `lanxin.me`！**

---

**总结**: 使用主域名 `lanxin.me`，将 `www.lanxin.me` 重定向到主域名，这是SEO最佳实践。

