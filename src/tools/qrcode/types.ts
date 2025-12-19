/**
 * 二维码生成器 - 类型定义
 */

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H'

export type OutputMode = 'images' | 'sheet' | 'both'

/**
 * 二维码配置
 */
export interface QRConfig {
  size: number
  errorCorrectionLevel: ErrorCorrectionLevel
  foregroundColor: string
  backgroundColor: string
  margin: number
  dataColumn: string
  fileNameColumn?: string
  outputMode: OutputMode
}

/**
 * 生成结果
 */
export interface GenerateResult {
  totalCount: number
  successCount: number
  failedCount: number
  timeElapsed: number
  qrCodes: QRCodeItem[]
}

/**
 * 二维码项
 */
export interface QRCodeItem {
  index: number
  data: string
  dataURL: string
  fileName: string
  success: boolean
  error?: string
}


