/**
 * PDF书签管理工具 - 类型定义
 */

export interface Bookmark {
  id: string
  title: string
  pageNumber: number          // 目标页码（1-based）
  level: number              // 层级（0=根级）
  children: Bookmark[]       // 子书签
  isExpanded?: boolean       // 是否展开（UI状态）
  isEditing?: boolean        // 是否正在编辑（UI状态）
}

export interface BookmarkFlat {
  id: string
  title: string
  pageNumber: number
  level: number
  parentId?: string
}

export interface ProcessProgress {
  status: 'idle' | 'loading' | 'processing' | 'completed' | 'error'
  message: string
  error?: string
}

export interface ProcessResult {
  blobUrl: string
  fileName: string
  bookmarkCount: number
  fileSize: number
}

export type BookmarkAction = 'add' | 'edit' | 'delete' | 'move'


