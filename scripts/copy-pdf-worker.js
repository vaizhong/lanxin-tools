import { mkdirSync, copyFileSync, existsSync } from 'fs'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = dirname(__filename)

const publicDir = join(__dirname, '..', 'public')
const sourceFile = join(__dirname, '..', 'node_modules', 'pdfjs-dist', 'build', 'pdf.worker.min.mjs')
const destFile = join(publicDir, 'pdf.worker.min.mjs')

try {
  // 创建 public 目录（如果不存在）
  if (!existsSync(publicDir)) {
    mkdirSync(publicDir, { recursive: true })
  }

  // 复制文件
  if (existsSync(sourceFile)) {
    copyFileSync(sourceFile, destFile)
    console.log('✓ PDF worker file copied successfully')
  } else {
    console.warn('⚠ PDF worker source file not found:', sourceFile)
  }
} catch (error) {
  console.error('Error copying PDF worker file:', error)
  process.exit(1)
}

