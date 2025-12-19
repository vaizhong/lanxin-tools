/**
 * PDF页面管理工具 - 类型定义
 */

export type PageOperation = 'delete' | 'rotate' | 'duplicate' | 'reorder'

export interface PdfPageInfo {
  id: string
  pageNumber: number          // 原始页码（1-based）
  thumbnail?: string          // 缩略图URL
  width: number               // 页面宽度
  height: number              // 页面高度
  rotation: number            // 旋转角度 (0, 90, 180, 270)
  selected: boolean           // 是否被选中
  isDuplicate?: boolean       // 是否是复制的页面
  originalPageNumber?: number // 如果是复制页面，记录原始页码
}

export interface PageModification {
  operation: PageOperation
  pageIds: string[]           // 受影响的页面ID
  data?: any                  // 操作相关数据（如旋转角度）
}

export interface ProcessProgress {
  status: 'idle' | 'loading' | 'processing' | 'completed' | 'error'
  message: string
  current?: number
  total?: number
  error?: string
}

export interface ProcessResult {
  blobUrl: string             // 处理后的PDF Blob URL
  fileName: string            // 输出文件名
  originalPages: number       // 原始页数
  finalPages: number          // 最终页数
  operations: string[]        // 执行的操作列表
  fileSize: number            // 文件大小
}

export interface SelectionState {
  selectedIds: Set<string>
  selectMode: boolean         // 是否处于批量选择模式
}


