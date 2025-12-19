/**
 * 结构化数据组件（JSON-LD）
 * Structured Data Component for SEO
 */

import { useEffect } from 'react'
import { useTranslation } from '../../i18n'

interface StructuredDataProps {
  type?: 'WebSite' | 'WebApplication' | 'SoftwareApplication'
  name?: string
  description?: string
  url?: string
  lang?: 'zh' | 'en'
  tools?: Array<{
    name: string
    description: string
    url: string
  }>
}

export default function StructuredData({
  type = 'WebSite',
  name,
  description,
  url,
  lang,
  tools,
}: StructuredDataProps) {
  const { t, lang: currentLang } = useTranslation(lang)
  const finalLang = lang || currentLang

  useEffect(() => {
    const baseUrl = url || window.location.origin
    const siteName = name || t('site.name')
    const siteDescription = description || t('site.description')

    // WebSite结构化数据
    const websiteData = {
      '@context': 'https://schema.org',
      '@type': type,
      name: siteName,
      description: siteDescription,
      url: baseUrl,
      inLanguage: finalLang === 'en' ? 'en-US' : 'zh-CN',
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${baseUrl}/?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    }

    // 如果有工具列表，添加ItemList
    if (tools && tools.length > 0) {
      const itemList = {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: `${siteName} - Tools`,
        description: siteDescription,
        itemListElement: tools.map((tool, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: {
            '@type': 'SoftwareApplication',
            name: tool.name,
            description: tool.description,
            url: tool.url,
            applicationCategory: 'UtilityApplication',
            operatingSystem: 'Web Browser',
          },
        })),
      }

      // 添加ItemList脚本
      let itemListScript = document.getElementById('structured-data-itemlist') as HTMLScriptElement | null
      if (!itemListScript) {
        itemListScript = document.createElement('script')
        itemListScript.id = 'structured-data-itemlist'
        itemListScript.type = 'application/ld+json'
        document.head.appendChild(itemListScript)
      }
      itemListScript.textContent = JSON.stringify(itemList)
    }

    // 添加WebSite脚本
    let websiteScript = document.getElementById('structured-data-website') as HTMLScriptElement | null
    if (!websiteScript) {
      websiteScript = document.createElement('script')
      websiteScript.id = 'structured-data-website'
      websiteScript.type = 'application/ld+json'
      document.head.appendChild(websiteScript)
    }
    websiteScript.textContent = JSON.stringify(websiteData)
  }, [type, name, description, url, finalLang, tools, t])

  return null
}

