/**
 * PDF Bookmarks Management Tool - Type Definitions
 */

export interface Bookmark {
  id: string
  title: string
  pageNumber: number          // Target page number (1-based)
  level: number              // Hierarchy level (0=root level)
  children: Bookmark[]       // Child bookmarks
  isExpanded?: boolean       // Whether expanded (UI state)
  isEditing?: boolean        // Whether editing (UI state)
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


