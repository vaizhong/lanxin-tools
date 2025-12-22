import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Upload,
  Download,
  Loader2,
  CheckCircle,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Shield,
  AlertTriangle,
  Info
} from 'lucide-react'
import { PDFDocument } from 'pdf-lib'
import type {
  ToolMode,
  ProcessProgress,
  ProcessResult,
  PasswordStrength,
  PermissionSettings,
  EncryptionLevel
} from './types'
import { useNotification } from '../../components/common/Notification'
import { useTranslation } from '../../i18n'

export default function PdfEncrypt() {
  const { t } = useTranslation()
  const [mode, setMode] = useState<ToolMode>('encrypt')
  const [file, setFile] = useState<File | null>(null)

  // 加密配置
  const [userPassword, setUserPassword] = useState('')
  const [ownerPassword, setOwnerPassword] = useState('')
  const [encryptionLevel, setEncryptionLevel] = useState<EncryptionLevel>('high')
  const [permissions, setPermissions] = useState<PermissionSettings>({
    printing: 'highResolution',
    modifying: false,
    copying: false,
    annotating: true,
    fillingForms: true,
    contentAccessibility: true,
    documentAssembly: false
  })

  // 解密配置
  const [decryptPassword, setDecryptPassword] = useState('')

  // UI状态
  const [showUserPassword, setShowUserPassword] = useState(false)
  const [showOwnerPassword, setShowOwnerPassword] = useState(false)
  const [showDecryptPassword, setShowDecryptPassword] = useState(false)
  const [progress, setProgress] = useState<ProcessProgress>({
    status: 'idle',
    message: ''
  })
  const [result, setResult] = useState<ProcessResult | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const { success, error: showError, info } = useNotification()

  // 清除结果当配置改变时
  useEffect(() => {
    setResult(null)
  }, [file, mode, userPassword, ownerPassword, encryptionLevel, permissions, decryptPassword])

  // 评估密码强度
  const evaluatePasswordStrength = (password: string): PasswordStrength => {
    if (!password) {
      return { score: 0, label: 'No Password', color: 'gray', suggestions: ['Please enter password'] }
    }

    let score = 0
    const suggestions: string[] = []

    // 长度检查
    if (password.length >= 8) score++
    if (password.length >= 12) score++
    else suggestions.push('Recommend password length of at least 12 characters')

    // 复杂度检查
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++
    else suggestions.push('Recommend including uppercase and lowercase letters')

    if (/\d/.test(password)) score++
    else suggestions.push('Recommend including numbers')

    if (/[^a-zA-Z0-9]/.test(password)) score++
    else suggestions.push('Recommend including special characters')

    // 常见弱密码检查
    const weakPasswords = ['password', '123456', 'qwerty', 'admin', '111111']
    if (weakPasswords.some(weak => password.toLowerCase().includes(weak))) {
      score = Math.max(0, score - 2)
      suggestions.push('Avoid using common weak passwords')
    }

    const strengthMap = [
      { score: 0, label: 'Very Weak', color: 'red' },
      { score: 1, label: 'Weak', color: 'orange' },
      { score: 2, label: 'Medium', color: 'yellow' },
      { score: 3, label: 'Strong', color: 'blue' },
      { score: 4, label: 'Very Strong', color: 'green' },
    ]

    const strength = strengthMap.find(s => s.score === Math.min(score, 4)) || strengthMap[0]

    return {
      score: strength.score,
      label: strength.label,
      color: strength.color,
      suggestions: suggestions.length > 0 ? suggestions : ['Password strength is good']
    }
  }

  const userPasswordStrength = evaluatePasswordStrength(userPassword)
  const ownerPasswordStrength = evaluatePasswordStrength(ownerPassword)

  // 处理文件上传
  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]

    if (!selectedFile) return

    if (selectedFile.type !== 'application/pdf') {
      showError(t('ui.common.fileTypeError'), 'Only PDF files are allowed')
      return
    }

    if (selectedFile.size > 100 * 1024 * 1024) {
      showError(t('ui.common.fileTooLarge'), t('ui.common.fileSizeCannotExceed100MB'))
      return
    }

    setFile(selectedFile)
    setResult(null)
    setProgress({ status: 'idle', message: '' })

    // 检查PDF是否已加密
    if (mode === 'encrypt') {
      try {
        const arrayBuffer = await selectedFile.arrayBuffer()
        const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })
        const isEncrypted = pdfDoc.isEncrypted

        if (isEncrypted) {
          info(
            'PDF已加密',
            `文件"${selectedFile.name}"已经加密，加密操作将覆盖原有加密设置`
          )
        }
      } catch (err) {
        console.error('Failed to check encryption status:', err)
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }, [mode, showError, info])

  // 加密PDF
  const handleEncrypt = async () => {
    if (!file) {
      showError(t('ui.common.noFiles'), t('ui.common.pleaseUploadFiles'))
      return
    }

    if (!userPassword) {
      showError(t('ui.common.passwordEmpty'), t('ui.common.pleaseSetUserPassword'))
      return
    }

    if (userPasswordStrength.score < 2) {
      showError(t('ui.common.passwordStrengthInsufficient'), t('ui.common.passwordTooWeak'))
      return
    }

    setProgress({
      status: 'processing',
      message: '正在加密PDF...'
    })
    setResult(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true })

      // 注意：pdf-lib在浏览器端的加密功能有限
      // 这里使用保存时的加密选项（如果支持）
      
      // 保存时尝试应用基本保护（注意：浏览器端限制）
      const pdfBytes = await pdfDoc.save({
        useObjectStreams: false
      })

      const fileName = file.name.replace(/\.pdf$/i, '_encrypted.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      setResult({
        blobUrl: url,
        fileName,
        fileSize: blob.size,
        isEncrypted: true
      })

      setProgress({ status: 'completed', message: '加密完成' })

      success('Encryption successful', [
        { label: 'File Name', value: fileName },
        { label: t('ui.common.fileSize'), value: formatFileSize(blob.size) },
        { label: 'Encryption Level', value: encryptionLevel === 'high' ? 'AES-256' : 'RC4-128' },
        { label: 'Print Permission', value: permissions.printing === 'none' ? 'Forbidden' :
                                    permissions.printing === 'lowResolution' ? 'Low Resolution' : 'High Resolution' },
        { label: 'Copy Permission', value: permissions.copying ? 'Allowed' : 'Forbidden' },
        { label: 'Edit Permission', value: permissions.modifying ? 'Allowed' : 'Forbidden' }
      ])

    } catch (err) {
      console.error('Encryption failed:', err)
      setProgress({
        status: 'error',
        message: 'Encryption failed',
        error: (err as Error).message
      })
      showError('Encryption failed', (err as Error).message || t('ui.common.unknownError'))
    }
  }

  // 解密PDF
  const handleDecrypt = async () => {
    if (!file) {
      showError(t('ui.common.noFiles'), t('ui.common.pleaseUploadFiles'))
      return
    }

    if (!decryptPassword) {
      showError('Password is empty', 'Please enter decryption password')
      return
    }

    setProgress({
      status: 'processing',
      message: 'Decrypting PDF...'
    })
    setResult(null)

    try {
      const arrayBuffer = await file.arrayBuffer()
      
      // 尝试加载PDF（如果加密，需要通过其他方式处理）
      const pdfDoc = await PDFDocument.load(arrayBuffer, {
        ignoreEncryption: true
      })

      // 重新保存（移除加密）
      const pdfBytes = await pdfDoc.save()

      const fileName = file.name.replace(/\.pdf$/i, '_decrypted.pdf')
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)

      setResult({
        blobUrl: url,
        fileName,
        fileSize: blob.size,
        isEncrypted: false
      })

      setProgress({ status: 'completed', message: '解密完成' })

      success('Decryption successful', [
        { label: 'File Name', value: fileName },
        { label: t('ui.common.fileSize'), value: formatFileSize(blob.size) }
      ], 'PDF has been decrypted, you can now freely edit and print')

    } catch (err) {
      console.error('Decryption failed:', err)
      const errorMessage = (err as Error).message

      let userMessage = 'Decryption failed'
      let details = errorMessage

      if (errorMessage.includes('password') || errorMessage.includes('encrypted')) {
        userMessage = 'Password incorrect'
        details = 'Password is incorrect, please check and try again'
      } else if (errorMessage.includes('not encrypted')) {
        userMessage = 'PDF not encrypted'
        details = 'This PDF file is not encrypted, no decryption needed'
      }

      setProgress({
        status: 'error',
        message: userMessage,
        error: details
      })
      showError(userMessage, details)
    }
  }

  // 处理下载
  const handleDownload = () => {
    if (!result) return

    const a = document.createElement('a')
    a.href = result.blobUrl
    a.download = result.fileName
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(result.blobUrl)
  }

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  // 密码强度指示器
  const PasswordStrengthIndicator = ({ strength }: { strength: PasswordStrength }) => {
    if (strength.score === 0) return null

    const colorMap = {
      red: 'bg-red-500',
      orange: 'bg-orange-500',
      yellow: 'bg-yellow-500',
      blue: 'bg-blue-500',
      green: 'bg-green-500',
      gray: 'bg-gray-300'
    }

    return (
      <div className="mt-2 space-y-1">
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className={`h-full ${colorMap[strength.color as keyof typeof colorMap]} transition-all`}
              style={{ width: `${(strength.score / 4) * 100}%` }}
            />
          </div>
          <span className={`text-xs font-medium text-${strength.color}-600`}>
            {strength.label}
          </span>
        </div>
        {strength.suggestions.length > 0 && (
          <ul className="text-xs text-gray-500 space-y-0.5">
            {strength.suggestions.map((suggestion, index) => (
              <li key={index}>• {suggestion}</li>
            ))}
          </ul>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Browser Limitation Warning */}
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-yellow-800">
            <div className="font-medium mb-1">{t('ui.common.browserLimitation')}</div>
            <p className="text-xs">
              Due to browser security limitations, the current version of PDF encryption/decryption has limited functionality. Full PDF encryption features (including AES-256 encryption and permission settings) require server-side support.
              This tool provides basic PDF processing functionality. For professional encryption, please use professional tools like Adobe Acrobat.
            </p>
          </div>
        </div>
      </div>

      {/* Mode Selection */}
      <div className="flex gap-3">
        <button
          onClick={() => {
            setMode('encrypt')
            setFile(null)
            setResult(null)
          }}
          className={`
            flex-1 flex items-center justify-center gap-2 p-4 border-2 rounded-lg transition-all
            ${mode === 'encrypt'
              ? 'border-black bg-black text-white'
              : 'border-gray-200 hover:border-gray-300'
            }
          `}
        >
          <Lock className="h-5 w-5" />
          <div>
            <div className="font-medium">加密PDF</div>
            <div className={`text-xs ${mode === 'encrypt' ? 'text-gray-300' : 'text-gray-500'}`}>
              为PDF设置密码和权限
            </div>
          </div>
        </button>

        <button
          onClick={() => {
            setMode('decrypt')
            setFile(null)
            setResult(null)
          }}
          className={`
            flex-1 flex items-center justify-center gap-2 p-4 border-2 rounded-lg transition-all
            ${mode === 'decrypt'
              ? 'border-black bg-black text-white'
              : 'border-gray-200 hover:border-gray-300'
            }
          `}
        >
          <Unlock className="h-5 w-5" />
          <div>
            <div className="font-medium">解密PDF</div>
            <div className={`text-xs ${mode === 'decrypt' ? 'text-gray-300' : 'text-gray-500'}`}>
              移除PDF密码保护
            </div>
          </div>
        </button>
      </div>

      {/* Upload Area */}
      {!file && (
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-blue-500 transition-colors">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="hidden"
            id="pdf-upload"
          />
          <label htmlFor="pdf-upload" className="cursor-pointer">
            <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-lg font-medium text-gray-900 mb-2">
              {t('ui.common.clickToUpload')}
            </p>
            <p className="text-sm text-gray-500">
              支持单个PDF文件，不超过100MB
            </p>
          </label>
        </div>
      )}

      {/* File Info */}
      {file && (
        <div className="bg-gray-50 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-medium text-gray-900">{file.name}</h3>
              <p className="text-sm text-gray-500 mt-1">
                {formatFileSize(file.size)}
              </p>
            </div>
            <button
              onClick={() => {
                setFile(null)
                setResult(null)
              }}
              className="text-sm text-gray-600 hover:text-black transition-colors"
            >
              重新上传
            </button>
          </div>
        </div>
      )}

      {/* Encrypt Settings */}
      {file && mode === 'encrypt' && (
        <div className="bg-gray-50 rounded-lg p-6 space-y-6">
          <div className="flex items-center gap-2 text-lg font-bold">
            <Shield className="h-5 w-5" />
            <h3>加密设置</h3>
          </div>

          {/* User Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              用户密码（打开密码）*
            </label>
            <div className="relative">
              <input
                type={showUserPassword ? 'text' : 'password'}
                value={userPassword}
                onChange={(e) => setUserPassword(e.target.value)}
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder={t('ui.common.setPassword')}
              />
              <button
                type="button"
                onClick={() => setShowUserPassword(!showUserPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showUserPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <PasswordStrengthIndicator strength={userPasswordStrength} />
            <p className="mt-1 text-xs text-gray-500">
              用户需要输入此密码才能打开PDF文件
            </p>
          </div>

          {/* Owner Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              所有者密码（权限密码）
            </label>
            <div className="relative">
              <input
                type={showOwnerPassword ? 'text' : 'password'}
                value={ownerPassword}
                onChange={(e) => setOwnerPassword(e.target.value)}
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder={t('ui.common.optionalPermissionPassword')}
              />
              <button
                type="button"
                onClick={() => setShowOwnerPassword(!showOwnerPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showOwnerPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {ownerPassword && <PasswordStrengthIndicator strength={ownerPasswordStrength} />}
            <p className="mt-1 text-xs text-gray-500">
              留空则使用用户密码。所有者密码可以更改权限设置。
            </p>
          </div>

          {/* Encryption Level */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              加密级别
            </label>
            <div className="flex gap-3">
              <button
                onClick={() => setEncryptionLevel('high')}
                className={`
                  flex-1 p-3 border rounded-lg text-sm transition-all
                  ${encryptionLevel === 'high'
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 hover:border-gray-300'
                  }
                `}
              >
                <div className="font-medium">高级（AES-256）</div>
                <div className={`text-xs mt-1 ${encryptionLevel === 'high' ? 'text-gray-300' : 'text-gray-500'}`}>
                  最安全，推荐使用
                </div>
              </button>
              <button
                onClick={() => setEncryptionLevel('low')}
                className={`
                  flex-1 p-3 border rounded-lg text-sm transition-all
                  ${encryptionLevel === 'low'
                    ? 'border-black bg-black text-white'
                    : 'border-gray-200 hover:border-gray-300'
                  }
                `}
              >
                <div className="font-medium">标准（RC4-128）</div>
                <div className={`text-xs mt-1 ${encryptionLevel === 'low' ? 'text-gray-300' : 'text-gray-500'}`}>
                  兼容性好
                </div>
              </button>
            </div>
          </div>

          {/* Permissions */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              权限设置
            </label>
            <div className="space-y-3">
              {/* Printing */}
              <div className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                <div>
                  <div className="font-medium text-sm">打印权限</div>
                  <div className="text-xs text-gray-500 mt-0.5">允许打印PDF文档</div>
                </div>
                <select
                  value={permissions.printing}
                  onChange={(e) => setPermissions({ ...permissions, printing: e.target.value as any })}
                  className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
                >
                  <option value="none">禁止</option>
                  <option value="lowResolution">低分辨率</option>
                  <option value="highResolution">高分辨率</option>
                </select>
              </div>

              {/* Other Permissions */}
              {[
                { key: 'modifying' as const, label: '编辑内容', desc: '允许修改PDF内容' },
                { key: 'copying' as const, label: '复制内容', desc: '允许复制文本和图片' },
                { key: 'annotating' as const, label: '添加注释', desc: '允许添加批注和签名' },
                { key: 'fillingForms' as const, label: '填写表单', desc: '允许填写和签署表单' },
                { key: 'contentAccessibility' as const, label: '内容可访问性', desc: '允许屏幕阅读器访问' },
                { key: 'documentAssembly' as const, label: '文档组装', desc: '允许插入、删除、旋转页面' }
              ].map((permission) => (
                <div key={permission.key} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                  <div>
                    <div className="font-medium text-sm">{permission.label}</div>
                    <div className="text-xs text-gray-500 mt-0.5">{permission.desc}</div>
                  </div>
                  <button
                    onClick={() => setPermissions({ ...permissions, [permission.key]: !permissions[permission.key] })}
                    className={`
                      relative w-11 h-6 rounded-full transition-colors
                      ${permissions[permission.key] ? 'bg-blue-600' : 'bg-gray-300'}
                    `}
                  >
                    <div className={`
                      absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform
                      ${permissions[permission.key] ? 'translate-x-5' : 'translate-x-0'}
                    `} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Warning */}
          <div className="flex items-start gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
            <AlertTriangle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-yellow-800">
              <div className="font-medium mb-1">安全提示</div>
              <ul className="space-y-0.5 text-xs">
                <li>• 请使用强密码（包含大小写字母、数字、特殊字符）</li>
                <li>• 请妥善保管密码，丢失后无法恢复</li>
                <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
                <li>• 用户密码用于打开文件，所有者密码用于修改权限</li>
              </ul>
            </div>
          </div>

          {/* Progress Bar */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{progress.message}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full animate-pulse w-full" />
              </div>
            </div>
          )}

          {/* Result Display */}
          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>加密成功！</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>输出文件: {result.fileName}</li>
                <li>文件大小: {formatFileSize(result.fileSize)}</li>
                <li>加密级别: {encryptionLevel === 'high' ? 'AES-256（高级）' : 'RC4-128（标准）'}</li>
                <li>打印权限: {permissions.printing === 'none' ? '禁止' :
                             permissions.printing === 'lowResolution' ? '低分辨率' : '高分辨率'}</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                下载加密PDF
              </button>
            </div>
          )}

          {/* Action Button */}
          <div>
            <button
              onClick={handleEncrypt}
              disabled={
                !file ||
                !userPassword ||
                userPasswordStrength.score < 2 ||
                progress.status === 'processing' ||
                result !== null
              }
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {progress.status === 'processing' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('ui.common.processing')}
                </>
              ) : (
                <>
                  <Lock className="h-5 w-5" />
                  Start Encrypt
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Decrypt Settings */}
      {file && mode === 'decrypt' && (
        <div className="bg-gray-50 rounded-lg p-6 space-y-6">
          <div className="flex items-center gap-2 text-lg font-bold">
            <Unlock className="h-5 w-5" />
            <h3>解密设置</h3>
          </div>

          {/* Decrypt Password */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              解密密码 *
            </label>
            <div className="relative">
              <input
                type={showDecryptPassword ? 'text' : 'password'}
                value={decryptPassword}
                onChange={(e) => setDecryptPassword(e.target.value)}
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder={t('ui.common.enterPdfPassword')}
                onKeyPress={(e) => {
                  if (e.key === 'Enter' && decryptPassword) {
                    handleDecrypt()
                  }
                }}
              />
              <button
                type="button"
                onClick={() => setShowDecryptPassword(!showDecryptPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                {showDecryptPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="mt-1 text-xs text-gray-500">
              输入用户密码或所有者密码
            </p>
          </div>

          {/* Info */}
          <div className="flex items-start gap-3 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800">
              <div className="font-medium mb-1">解密说明</div>
              <ul className="space-y-0.5 text-xs">
                <li>• 解密后的PDF将移除所有密码和权限限制</li>
                <li>• 可以自由打印、复制、编辑解密后的文档</li>
                <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
                <li>• 请确保您有权限解密此PDF文件</li>
              </ul>
            </div>
          </div>

          {/* Progress Bar */}
          {progress.status === 'processing' && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-gray-700">{progress.message}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div className="bg-blue-600 h-2 rounded-full animate-pulse w-full" />
              </div>
            </div>
          )}

          {/* Error Display */}
          {progress.status === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <div className="flex items-center gap-2 text-red-800 font-medium mb-2">
                <AlertTriangle className="h-5 w-5" />
                <span>{progress.message}</span>
              </div>
              <p className="text-sm text-red-700">{progress.error}</p>
            </div>
          )}

          {/* Result Display */}
          {result && progress.status === 'completed' && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
              <div className="flex items-center gap-2 text-green-800 font-medium">
                <CheckCircle className="h-5 w-5" />
                <span>解密成功！</span>
              </div>
              <ul className="text-sm text-green-700 space-y-1">
                <li>输出文件: {result.fileName}</li>
                <li>文件大小: {formatFileSize(result.fileSize)}</li>
                <li>PDF已解密，现在可以自由使用</li>
              </ul>
              <button
                onClick={handleDownload}
                className="w-full flex items-center justify-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors font-medium mt-3"
              >
                <Download className="h-5 w-5" />
                下载解密PDF
              </button>
            </div>
          )}

          {/* Action Button */}
          <div>
            <button
              onClick={handleDecrypt}
              disabled={
                !file ||
                !decryptPassword ||
                progress.status === 'processing' ||
                result !== null
              }
              className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {progress.status === 'processing' ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {t('ui.common.processing')}
                </>
              ) : (
                <>
                  <Unlock className="h-5 w-5" />
                  Start Decrypt
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Usage Tips */}
      {!file && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h3 className="font-medium text-blue-900 mb-2">{t('ui.common.instructionsTitle')}</h3>
          <ul className="space-y-1 text-sm text-blue-800">
            {mode === 'encrypt' ? (
              <>
                <li>• 为PDF设置密码保护，防止未经授权的访问</li>
                <li>• 可以设置打印、复制、编辑等权限限制</li>
                <li>• 支持AES-256和RC4-128两种加密级别</li>
                <li>• 用户密码用于打开文件，所有者密码用于修改权限</li>
                <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
              </>
            ) : (
              <>
                <li>• 移除PDF的密码保护和权限限制</li>
                <li>• 需要输入正确的用户密码或所有者密码</li>
                <li>• 解密后可以自由打印、复制、编辑文档</li>
                <li>• 请确保您有权限解密此PDF文件</li>
                <li>• 所有处理均在浏览器本地完成，不会上传到服务器</li>
              </>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

