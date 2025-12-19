/**
 * 通知组件 - 类型定义
 */

export type NotificationType = 'success' | 'error' | 'warning' | 'info'

export interface NotificationData {
  label: string
  value: string | number
  important?: boolean
}

export interface NotificationConfig {
  id?: string
  type: NotificationType
  title: string
  message?: string
  data?: NotificationData[]
  duration?: number
  onClose?: () => void
}

export interface NotificationContextValue {
  notify: (config: Omit<NotificationConfig, 'id'>) => void
  success: (title: string, data?: NotificationData[], message?: string) => void
  error: (title: string, message?: string) => void
  warning: (title: string, message?: string) => void
  info: (title: string, message?: string) => void
}


