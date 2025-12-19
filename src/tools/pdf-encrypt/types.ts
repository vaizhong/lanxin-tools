/**
 * PDF加密/解密工具 - 类型定义
 */

export type ToolMode = 'encrypt' | 'decrypt'

export type EncryptionLevel = 'low' | 'high'

export interface EncryptConfig {
  userPassword: string          // 打开密码（用户密码）
  ownerPassword?: string        // 权限密码（所有者密码）
  encryptionLevel: EncryptionLevel  // 加密级别
  permissions: PermissionSettings
}

export interface PermissionSettings {
  printing: 'none' | 'lowResolution' | 'highResolution'  // 打印权限
  modifying: boolean            // 编辑权限
  copying: boolean              // 复制权限
  annotating: boolean           // 注释权限
  fillingForms: boolean         // 填写表单权限
  contentAccessibility: boolean // 内容可访问性（屏幕阅读器）
  documentAssembly: boolean     // 文档组装权限
}

export interface DecryptConfig {
  password: string              // 解密密码
}

export interface ProcessProgress {
  status: 'idle' | 'processing' | 'completed' | 'error'
  message: string
  error?: string
}

export interface ProcessResult {
  blobUrl: string               // Blob URL
  fileName: string              // 文件名
  fileSize: number              // 文件大小
  isEncrypted: boolean          // 是否加密
}

export interface PasswordStrength {
  score: number                 // 0-4 分
  label: string                 // 很弱/弱/中等/强/很强
  color: string                 // 颜色标识
  suggestions: string[]         // 改进建议
}


