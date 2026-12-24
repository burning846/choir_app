import { getSupabaseClient } from './client'
import { requireRemoteConfig } from './config'
import { parts, type Part } from '@/components/audio/satb'

export type Tracks = Partial<Record<Part, string>>
export type Version = { revision: string; tracks: Tracks }
export type Changes = Partial<Record<Part, File | null>>
const bucket = 'choir-satb'
const db = () => getSupabaseClient(requireRemoteConfig(import.meta.env))
export const pathFor = (piece: string, part: Part, id: string) => [piece, part, id].join('/')

export async function getVersion(piece: string): Promise<Version | null> {
  const { data, error } = await db().from('piece_stems').select('revision,s,a,t,b')
    .eq('piece_id', piece).maybeSingle()
  if (error) throw new Error('读取云端声部失败，请检查网络并刷新。')
  if (!data) return null
  const tracks: Tracks = {}
  for (const part of parts) {
    const id = data[part.toLowerCase()]
    if (id) tracks[part] = id
  }
  return { revision: data.revision, tracks }
}

export async function canPublish(piece: string) {
  const result = await db().rpc('satb_can_publish', { target: piece })
  if (result.error) throw new Error('未能检查管理权限，请刷新。')
  return result.data === true
}

export async function downloadStem(piece: string, part: Part, id: string) {
  const { data, error } = await db().storage.from(bucket).download(pathFor(piece, part, id))
  if (error || !data?.size) throw new Error('声部文件无法下载')
  return new File([data], part + ' · 云端范唱', { type: data.type })
}

export function validateStem(file: File) {
  if (!file.size || !file.type.startsWith('audio/')) throw new Error('请选择非空的音频文件。')
  if (file.size > 50 * 1024 * 1024) throw new Error('每个声部文件最大为 50 MB。')
}

export async function publish(piece: string, base: Version | null, changes: Changes) {
  const tracks = { ...base?.tracks }
  const staged: string[] = []
  const retired: string[] = []
  const store = db().storage.from(bucket)
  const revision = crypto.randomUUID()
  for (const part of parts) if (changes[part]) validateStem(changes[part]!)
  try {
    for (const part of parts) {
      const file = changes[part]
      if (file === undefined) continue
      if (tracks[part]) retired.push(pathFor(piece, part, tracks[part]!))
      if (file === null) {
        delete tracks[part]
        continue
      }
      const id = crypto.randomUUID()
      const path = pathFor(piece, part, id)
      const { error } = await store.upload(path, file, { contentType: file.type, upsert: false })
      if (error) throw new Error(part + ' 声部上传失败，未切换版本。')
      staged.push(path)
      tracks[part] = id
    }
    const row = { revision, s: tracks.S ?? null, a: tracks.A ?? null, t: tracks.T ?? null, b: tracks.B ?? null }
    const table = db().from('piece_stems')
    const query = base
      ? table.update(row).eq('piece_id', piece).eq('revision', base.revision)
      : table.insert({ ...row, piece_id: piece })
    const { data, error } = await query.select('revision').maybeSingle()
    if (error || data?.revision !== revision) {
      throw new Error('版本已更新或发布未确认，请刷新后核对。')
    }
  } catch (error) {
    // The database prevents deleting a currently published object even if the write response was lost.
    if (staged.length) await store.remove(staged).catch(() => undefined)
    throw error
  }
  const removed = retired.length ? await store.remove(retired).catch(() => null) : null
  return { version: { tracks, revision }, cleanupPending: retired.length !== (removed?.data?.length ?? 0) }
}
