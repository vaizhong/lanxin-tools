import { Link } from 'react-router-dom'
import { ReactNode } from 'react'
import { useTranslation } from '../../i18n'
import SEO from '../seo/SEO'
import StructuredData from '../seo/StructuredData'

interface ToolLayoutProps {
  children: ReactNode
  title: string
  description: string
  toolId?: string
  keywords?: string
}

export default function ToolLayout({ children, title, description, toolId, keywords }: ToolLayoutProps) {
  const { t, lang } = useTranslation()
  const currentLang = lang

  // 获取工具翻译
  const toolTitle = toolId ? (t(`tools.${toolId}.name`) || title) : title
  const toolDesc = toolId ? (t(`tools.${toolId}.desc`) || description) : description
  const toolKeywords = toolId ? (t(`tools.${toolId}.keywords`) || keywords || '') : (keywords || '')

  // 构建canonical URL
  const canonical = toolId ? `${window.location.origin}/tools/${toolId}` : window.location.href

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <SEO
        title={toolTitle}
        description={toolDesc}
        keywords={toolKeywords}
        lang={currentLang}
        canonical={canonical}
      />
      {toolId && (
        <StructuredData
          type="SoftwareApplication"
          name={toolTitle}
          description={toolDesc}
          url={canonical}
          lang={currentLang}
        />
      )}

      {/* Header */}
      <header className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-8">
              <Link to="/" className="text-sm font-bold tracking-tight hover:text-blue-600 transition-colors">
                ← {t('site.name')}
              </Link>
              <div className="h-4 w-px bg-gray-200"></div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">{toolTitle}</h1>
                <p className="text-xs text-gray-500 mt-0.5">{toolDesc}</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        <div className="max-w-7xl mx-auto px-6 py-12">
          {children}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between text-xs text-gray-500">
            <span>
              {currentLang === 'en' 
                ? 'Data Security: All processing is done locally in your browser, no data uploaded to server'
                : '数据安全：所有处理均在浏览器本地完成，不会上传至服务器'
              }
            </span>
            <Link to="/" className="hover:text-black transition-colors">
              {currentLang === 'en' ? 'Back to Home' : '返回首页'}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
