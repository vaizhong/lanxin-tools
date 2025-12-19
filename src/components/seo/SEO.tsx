/**
 * SEO组件
 * 动态设置页面SEO元数据
 */

import { useEffect } from 'react'
import { useTranslation } from '../../i18n'

interface SEOProps {
  title?: string
  description?: string
  keywords?: string
  lang?: 'zh' | 'en'
  ogImage?: string
  ogType?: string
  canonical?: string
}

export default function SEO({
  title,
  description,
  keywords,
  lang,
  ogImage,
  ogType = 'website',
  canonical,
}: SEOProps) {
  const { t, lang: currentLang } = useTranslation(lang)
  const finalLang = lang || currentLang

  useEffect(() => {
    // 设置页面标题
    const finalTitle = title
      ? `${title} - ${t('site.name')}`
      : t('site.name')

    document.title = finalTitle

    // 更新或创建meta标签
    const updateMetaTag = (name: string, content: string, attribute: string = 'name') => {
      let meta = document.querySelector(`meta[${attribute}="${name}"]`)
      if (!meta) {
        meta = document.createElement('meta')
        meta.setAttribute(attribute, name)
        document.head.appendChild(meta)
      }
      meta.setAttribute('content', content)
    }

    // Description
    const finalDescription = description || t('site.description')
    updateMetaTag('description', finalDescription)

    // Keywords
    const finalKeywords = keywords || t('site.keywords')
    updateMetaTag('keywords', finalKeywords)

    // Open Graph
    updateMetaTag('og:title', finalTitle, 'property')
    updateMetaTag('og:description', finalDescription, 'property')
    updateMetaTag('og:type', ogType, 'property')
    if (ogImage) {
      updateMetaTag('og:image', ogImage, 'property')
    }

    // Twitter Card
    updateMetaTag('twitter:card', 'summary_large_image')
    updateMetaTag('twitter:title', finalTitle)
    updateMetaTag('twitter:description', finalDescription)

    // Language
    const html = document.documentElement
    html.setAttribute('lang', finalLang === 'en' ? 'en' : 'zh-CN')

    // Canonical URL - 确保不包含查询参数
    if (canonical) {
      // 移除查询参数（如?lang=zh）
      const canonicalUrl = new URL(canonical)
      canonicalUrl.search = ''
      const cleanCanonical = canonicalUrl.toString()
      
      let link = document.querySelector('link[rel="canonical"]')
      if (!link) {
        link = document.createElement('link')
        link.setAttribute('rel', 'canonical')
        document.head.appendChild(link)
      }
      link.setAttribute('href', cleanCanonical)
    }

    // Alternate language links - 基于canonical URL构建，然后添加lang参数
    const baseUrl = canonical 
      ? (() => {
          const url = new URL(canonical)
          url.search = ''
          return url.toString()
        })()
      : (() => {
          const url = new URL(window.location.href)
          url.search = ''
          return url.toString()
        })()
    
    const baseUrlObj = new URL(baseUrl)
    
    // 中文版本
    baseUrlObj.searchParams.set('lang', 'zh')
    let alternateZh = document.querySelector('link[rel="alternate"][hreflang="zh"]')
    if (!alternateZh) {
      alternateZh = document.createElement('link')
      alternateZh.setAttribute('rel', 'alternate')
      alternateZh.setAttribute('hreflang', 'zh')
      document.head.appendChild(alternateZh)
    }
    alternateZh.setAttribute('href', baseUrlObj.toString())

    // 英文版本
    baseUrlObj.searchParams.set('lang', 'en')
    let alternateEn = document.querySelector('link[rel="alternate"][hreflang="en"]')
    if (!alternateEn) {
      alternateEn = document.createElement('link')
      alternateEn.setAttribute('rel', 'alternate')
      alternateEn.setAttribute('hreflang', 'en')
      document.head.appendChild(alternateEn)
    }
    alternateEn.setAttribute('href', baseUrlObj.toString())

    // x-default - 不带lang参数
    baseUrlObj.search = ''
    let alternateDefault = document.querySelector('link[rel="alternate"][hreflang="x-default"]')
    if (!alternateDefault) {
      alternateDefault = document.createElement('link')
      alternateDefault.setAttribute('rel', 'alternate')
      alternateDefault.setAttribute('hreflang', 'x-default')
      document.head.appendChild(alternateDefault)
    }
    alternateDefault.setAttribute('href', baseUrlObj.toString())
  }, [title, description, keywords, finalLang, ogImage, ogType, canonical, t])

  return null
}

