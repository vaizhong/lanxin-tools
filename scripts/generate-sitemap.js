/**
 * 生成sitemap.xml
 * 在构建时自动生成sitemap
 */

import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const baseUrl = process.env.SITE_URL || 'https://tools.lanxin.me'

// 所有工具路径
const tools = [
  // Excel工具
  'splitter',
  'merger',
  'converter',
  'dedup',
  'cleaner',
  'compare',
  'filter',
  'categorizer',
  'vlookup',
  'columns',
  'template',
  'validator',
  'qrcode',
  'generator',
  'calculator',
  'csv-viewer',
  'text-diff',
  // PDF工具
  'pdf-merger',
  'pdf-splitter',
  'pdf-to-image',
  'image-to-pdf',
  'pdf-watermark',
  'pdf-encrypt',
  'pdf-pages',
  'pdf-bookmarks',
  'pdf-annotations',
  'pdf-metadata',
  'html-to-pdf',
  'markdown-to-pdf',
  // 图片工具
  'image-compressor',
  'image-converter',
  'image-cropper',
  'image-merger',
  'image-watermark',
  'image-resizer',
  'image-rotate',
  'image-border',
  'gif-maker',
  'image-filter',
  'image-color-picker',
  'image-exif',
  'image-compare',
  'image-mosaic',
  'image-collage',
  // 地图工具
  'coordinate-converter',
  'distance-measurement',
  'map-annotation',
  'geocoding',
  'reverse-geocoding',
  'map-screenshot',
  'geofence',
  'route-planner',
  'heatmap',
]

// 生成sitemap内容
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <!-- 首页 -->
  <url>
    <loc>${baseUrl}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <xhtml:link rel="alternate" hreflang="zh" href="${baseUrl}/?lang=zh" />
    <xhtml:link rel="alternate" hreflang="en" href="${baseUrl}/?lang=en" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${baseUrl}/" />
  </url>
  
  <!-- 工具页面 -->
${tools
  .map(
    (tool) => `  <url>
    <loc>${baseUrl}/tools/${tool}</loc>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
    <xhtml:link rel="alternate" hreflang="zh" href="${baseUrl}/tools/${tool}?lang=zh" />
    <xhtml:link rel="alternate" hreflang="en" href="${baseUrl}/tools/${tool}?lang=en" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${baseUrl}/tools/${tool}" />
  </url>`
  )
  .join('\n')}
</urlset>
`

// 写入文件
const distDir = path.join(__dirname, '../dist')
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true })
}

fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemap, 'utf-8')
console.log('✅ Sitemap generated successfully!')

