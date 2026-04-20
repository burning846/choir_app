import { ExternalLink } from 'lucide-react'

export default function PdfFrame({ url, title }: { url: string; title: string }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-3 py-2">
        <div className="min-w-0">
          <div className="truncate text-xs font-medium text-zinc-900">PDF 乐谱</div>
          <div className="truncate text-[11px] text-zinc-500">{title}</div>
        </div>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-1 text-[11px] text-zinc-700 hover:bg-zinc-200"
        >
          新窗口
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
      <div className="min-h-0 flex-1 bg-zinc-50">
        {url ? (
          <iframe title={title} src={url} className="h-full w-full" />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-zinc-500">PDF 未就绪</div>
        )}
      </div>
    </div>
  )
}

