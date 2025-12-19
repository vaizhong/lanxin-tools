/**
 * 国际化配置
 * i18n configuration
 */

import { useState, useEffect } from 'react'
import zh from './locales/zh'
import en from './locales/en'

export type Language = 'zh' | 'en'
export type TranslationKey = keyof typeof zh

const translations = {
  zh,
  en,
}

/**
 * 获取翻译文本
 * Get translation text
 */
export function t(key: string, lang: Language = 'zh'): string {
  const keys = key.split('.')
  let value: any = translations[lang]

  for (const k of keys) {
    if (value && typeof value === 'object' && k in value) {
      value = value[k]
    } else {
      // Fallback to Chinese if key not found
      value = translations.zh
      for (const k2 of keys) {
        if (value && typeof value === 'object' && k2 in value) {
          value = value[k2]
        } else {
          return key
        }
      }
      break
    }
  }

  return typeof value === 'string' ? value : key
}

/**
 * 获取当前语言
 * Get current language
 */
export function getLanguage(): Language {
  if (typeof window === 'undefined') return 'zh'
  
  // 从URL参数获取
  const params = new URLSearchParams(window.location.search)
  const langParam = params.get('lang')
  if (langParam === 'en' || langParam === 'zh') {
    return langParam
  }

  // 从localStorage获取
  const stored = localStorage.getItem('language')
  if (stored === 'en' || stored === 'zh') {
    return stored
  }

  // 从浏览器语言检测
  const browserLang = navigator.language.toLowerCase()
  if (browserLang.startsWith('en')) {
    return 'en'
  }

  return 'zh'
}

/**
 * 设置语言
 * Set language
 */
export function setLanguage(lang: Language): void {
  if (typeof window === 'undefined') return
  localStorage.setItem('language', lang)
  
  // 更新URL参数
  const url = new URL(window.location.href)
  url.searchParams.set('lang', lang)
  window.history.replaceState({}, '', url.toString())
  
  // 触发语言变更事件
  window.dispatchEvent(new CustomEvent('languagechange', { detail: { lang } }))
}

/**
 * 使用翻译的Hook
 * Translation hook
 */
export function useTranslation(lang?: Language) {
  const [currentLang, setCurrentLangState] = useState<Language>(lang || getLanguage())

  // 监听语言变化事件
  useEffect(() => {
    const handleLanguageChange = () => {
      setCurrentLangState(getLanguage())
    }
    
    window.addEventListener('languagechange', handleLanguageChange)
    return () => window.removeEventListener('languagechange', handleLanguageChange)
  }, [])

  // 如果外部传入lang参数，同步更新
  useEffect(() => {
    if (lang) {
      setCurrentLangState(lang)
    }
  }, [lang])

  const translate = (key: string): string => {
    return t(key, currentLang)
  }

  const setLang = (newLang: Language) => {
    setLanguage(newLang)
    setCurrentLangState(newLang)
  }

  return {
    t: translate,
    lang: currentLang,
    setLang,
  }
}

export default {
  t,
  getLanguage,
  setLanguage,
  useTranslation,
}

