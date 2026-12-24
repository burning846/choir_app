import { getVersion } from '@/repositories/remote/stems'
import StemPublisher from '@/components/admin/StemPublisher'
import { dataBackend } from '@/repositories'
import MemberPanel from '@/components/MemberPanel'
import { useState } from 'react'
import AddPieceForm from '@/components/admin/AddPieceForm'
import EditPieceForm from '@/components/admin/EditPieceForm'
import { usePiecesStore } from '@/store/piecesStore'

export default function Admin() {
  const pieces = usePiecesStore((s) => s.pieces)
  const mediaByPieceId = usePiecesStore((s) => s.mediaByPieceId)
  const initialized = usePiecesStore((s) => s.initialized)
  const addPieceFromFiles = usePiecesStore((s) => s.addPieceFromFiles)
  const updatePiece = usePiecesStore((s) => s.updatePiece)
  const replacePieceFiles = usePiecesStore((s) => s.replacePieceFiles)
  const removePiece = usePiecesStore((s) => s.removePiece)
  const [selectedId, setSelectedId] = useState('')

  if (!initialized) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">正在加载曲目资源...</div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <MemberPanel />
      <div className="mb-4">
        <div className="text-sm font-semibold text-zinc-900">管理员上传</div>
        <div className="mt-1 text-[11px] text-zinc-500">仅管理员可操作：上传或替换 Supabase 中的 PDF 与范唱音频</div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AddPieceForm
          onCreate={async (input) => {
            await addPieceFromFiles(input)
          }}
        />
        <EditPieceForm
          pieces={pieces}
          selectedId={selectedId}
          onSelect={setSelectedId}
          media={mediaByPieceId}
          onSave={async ({ pieceId, patch, replacePdf, replaceDemo }) => {
            await updatePiece(pieceId, patch)
            if (replacePdf || replaceDemo) {
              await replacePieceFiles({ pieceId, pdfFile: replacePdf, demoFile: replaceDemo })
            }
          }}
          onDelete={async (pieceId) => {
            if (dataBackend === 'remote') {
              const current = await getVersion(pieceId)
              if (current && Object.keys(current.tracks).length) {
                throw new Error('请先在分声部管理中下架该曲目的全部共享音轨，再删除曲目。')
              }
            }
            await removePiece(pieceId)
          }}
        />
      </div>
      {dataBackend === 'remote' && <StemPublisher pieces={pieces}/>}
    </div>
  )
}
