import { del, get, set } from 'idb-keyval'

export async function putBlob(key: string, blob: Blob) {
  await set(key, blob)
}

export async function getBlob(key: string) {
  const v = await get(key)
  if (v instanceof Blob) return v
  return null
}

export async function deleteBlob(key: string) {
  await del(key)
}

export function safeRevokeObjectUrl(url?: string) {
  if (!url) return
  if (!url.startsWith('blob:')) return
  URL.revokeObjectURL(url)
}

