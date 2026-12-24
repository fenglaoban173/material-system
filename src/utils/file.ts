// 文件 — 公共辅助
// 全库多处重复实现了 formatSize,这里抽一份供新代码使用。

/** 字节数格式化为可读文案 */
export function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const k = 1024
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1)
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${units[i]}`
}

/** 取小写扩展名(含点,如 '.pdf';无扩展名返回空串) */
export function fileExt(name: string): string {
  const base = String(name ?? '').split(/[\\/]/).pop() ?? ''
  const idx = base.lastIndexOf('.')
  if (idx <= 0 || idx === base.length - 1) return ''
  return base.slice(idx).toLowerCase()
}

/** 是否为图片(MIME 优先,回退扩展名判断) */
export function isImageFile(type: string, name: string): boolean {
  if (type) return type.startsWith('image/')
  return ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp'].includes(fileExt(name))
}
