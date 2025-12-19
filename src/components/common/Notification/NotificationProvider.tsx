import { createContext, useContext, useState, useCallback } from 'react'
import Notification from './Notification'
import type { NotificationConfig, NotificationContextValue, NotificationData } from './types'

const NotificationContext = createContext<NotificationContextValue | null>(null)

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const [notifications, setNotifications] = useState<NotificationConfig[]>([])

  const notify = useCallback((config: Omit<NotificationConfig, 'id'>) => {
    const id = Date.now().toString()
    setNotifications(prev => [...prev, { ...config, id }])
  }, [])

  const success = useCallback((title: string, data?: NotificationData[], message?: string) => {
    notify({
      type: 'success',
      title,
      message,
      data,
      duration: 5000
    })
  }, [notify])

  const error = useCallback((title: string, message?: string) => {
    notify({
      type: 'error',
      title,
      message,
      duration: 8000
    })
  }, [notify])

  const warning = useCallback((title: string, message?: string) => {
    notify({
      type: 'warning',
      title,
      message,
      duration: 6000
    })
  }, [notify])

  const info = useCallback((title: string, message?: string) => {
    notify({
      type: 'info',
      title,
      message,
      duration: 5000
    })
  }, [notify])

  const removeNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id))
  }, [])

  return (
    <NotificationContext.Provider value={{ notify, success, error, warning, info }}>
      {children}
      
      {/* 通知容器 */}
      <div className="fixed top-6 right-6 z-50 space-y-4">
        {notifications.map(notification => (
          <Notification
            key={notification.id}
            config={notification}
            onClose={() => removeNotification(notification.id!)}
          />
        ))}
      </div>
    </NotificationContext.Provider>
  )
}

export function useNotification() {
  const context = useContext(NotificationContext)
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider')
  }
  return context
}


