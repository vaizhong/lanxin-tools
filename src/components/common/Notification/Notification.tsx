import { useEffect } from 'react'
import { CheckCircle, XCircle, AlertTriangle, Info, X } from 'lucide-react'
import type { NotificationConfig } from './types'

interface Props {
  config: NotificationConfig
  onClose: () => void
}

export default function Notification({ config, onClose }: Props) {
  const { type, title, message, data, duration = 5000 } = config

  useEffect(() => {
    if (duration > 0) {
      const timer = setTimeout(() => {
        onClose()
      }, duration)
      return () => clearTimeout(timer)
    }
  }, [duration, onClose])

  const typeStyles = {
    success: {
      container: 'bg-white border-green-500',
      icon: <CheckCircle className="w-6 h-6 text-green-500" />,
      title: 'text-green-900',
      message: 'text-green-700'
    },
    error: {
      container: 'bg-white border-red-500',
      icon: <XCircle className="w-6 h-6 text-red-500" />,
      title: 'text-red-900',
      message: 'text-red-700'
    },
    warning: {
      container: 'bg-white border-yellow-500',
      icon: <AlertTriangle className="w-6 h-6 text-yellow-500" />,
      title: 'text-yellow-900',
      message: 'text-yellow-700'
    },
    info: {
      container: 'bg-white border-blue-500',
      icon: <Info className="w-6 h-6 text-blue-500" />,
      title: 'text-blue-900',
      message: 'text-blue-700'
    }
  }

  const style = typeStyles[type]

  return (
    <div
      className={`
        ${style.container}
        border-l-4 rounded-lg shadow-xl p-5 min-w-[400px] max-w-[500px]
        animate-slide-in
      `}
    >
      {/* 标题栏 */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center space-x-3">
          {style.icon}
          <h3 className={`font-semibold text-lg ${style.title}`}>
            {title}
          </h3>
        </div>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* 消息 */}
      {message && (
        <p className={`text-sm ${style.message} mb-3 ml-9`}>
          {message}
        </p>
      )}

      {/* 结构化数据 */}
      {data && data.length > 0 && (
        <div className="ml-9 space-y-2 border-t border-gray-100 pt-3">
          {data.map((item, idx) => (
            <div
              key={idx}
              className={`flex items-center justify-between text-sm ${
                item.important ? 'font-medium' : 'font-normal'
              }`}
            >
              <span className="text-gray-600">{item.label}:</span>
              <span
                className={
                  item.important
                    ? 'text-gray-900 font-semibold text-base'
                    : 'text-gray-800'
                }
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}


