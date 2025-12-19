/**
 * 图片EXIF信息工具 - 类型定义
 */

export interface ImageFile {
  file: File
  preview: string
}

export interface ExifData {
  // 基本信息
  Make?: string // 相机品牌
  Model?: string // 相机型号
  DateTime?: string // 拍摄时间
  DateTimeOriginal?: string // 原始拍摄时间
  DateTimeDigitized?: string // 数字化时间
  
  // 拍摄参数
  Orientation?: number // 方向
  XResolution?: number // X分辨率
  YResolution?: number // Y分辨率
  ResolutionUnit?: number // 分辨率单位
  Software?: string // 软件
  
  // 相机设置
  ExposureTime?: string // 曝光时间
  FNumber?: number // 光圈值
  ISO?: number // ISO感光度
  Flash?: number // 闪光灯
  FocalLength?: string // 焦距
  WhiteBalance?: number // 白平衡
  
  // 尺寸信息
  PixelXDimension?: number // 像素宽度
  PixelYDimension?: number // 像素高度
  
  // GPS信息
  GPSLatitude?: number // 纬度
  GPSLongitude?: number // 经度
  GPSAltitude?: number // 海拔
  GPSLatitudeRef?: string // 纬度参考（N/S）
  GPSLongitudeRef?: string // 经度参考（E/W）
  
  // 其他
  Artist?: string // 作者
  Copyright?: string // 版权
  UserComment?: string // 用户注释
}

export interface ExifEditData {
  [key: string]: string | number | undefined
}

export interface ExifResult {
  originalFile: string
  processedBlob: Blob
  blobUrl: string
  fileSize: number
}


