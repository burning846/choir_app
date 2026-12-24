import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, ExternalLink, Minus, Plus, ScanLine } from 'lucide-react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'
import { clamp, readPosition, savePosition } from './position'

const control = 'grid h-9 min-w-9 place-items-center rounded-lg hover:bg-zinc-100 disabled:opacity-30'
type Props = { url: string; title: string; memoryKey: string }

export default function PdfFrame({ url, title, memoryKey }: Props) {
  const [initial] = useState(() => readPosition(memoryKey))
  const [page, setPage] = useState(initial.page)
  const [zoom, setZoom] = useState(initial.zoom)
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [width, setWidth] = useState(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(true)
  const [retry, setRetry] = useState(0)
  const [saved, setSaved] = useState(true)
  const frame = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const pos = useRef(initial)
  const rendering = useRef(false)
  const total = doc?.numPages ?? 0

  useEffect(() => {
    const el = frame.current!
    const observer = new ResizeObserver(() => setWidth(el.clientWidth))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let active = true
    let destroy: (() => void) | undefined
    setDoc(null)
    setBusy(true)
    setError('')
    if (!url) return
    async function load() {
      const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs')
      if (!active) return
      pdf.GlobalWorkerOptions.workerSrc = worker
      const base = new URL(import.meta.env.BASE_URL + 'pdfjs/', location.href).href
      const task = pdf.getDocument({
        url, cMapUrl: base + 'cmaps/', cMapPacked: true,
        standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/',
        iccUrl: base + 'iccs/',
      })
      destroy = () => { void task.destroy() }
      const file = await task.promise
      if (!active) return
      setPage(n => clamp(n, 1, file.numPages))
      setDoc(file)
    }
    void load().catch(() => { if (active) setError('无法打开乐谱，请重试或在新窗口查看。') })
    return () => { active = false; destroy?.() }
  }, [url, retry])

  useEffect(() => {
    if (!doc || !width) return
    const el = frame.current!
    let active = true
    let task: RenderTask | undefined
    rendering.current = true
    setBusy(true)
    setError('')
    async function draw(file: PDFDocumentProxy) {
      const sheet = await file.getPage(page)
      if (!active) return
      const scale = width * zoom / 100 / sheet.getViewport({ scale: 1 }).width
      const viewport = sheet.getViewport({ scale })
      // Limit canvas memory on high-DPI tablets and unusually tall scores.
      const ratio = Math.min(window.devicePixelRatio || 1, 2,
        8192 / Math.max(viewport.width, viewport.height),
        Math.sqrt(10_000_000 / (viewport.width * viewport.height)))
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(viewport.width * ratio)
      canvas.height = Math.ceil(viewport.height * ratio)
      canvas.style.cssText = 'display:block;margin:auto;max-width:none;width:' +
        Math.floor(viewport.width) + 'px;height:' + Math.ceil(viewport.height) + 'px'
      canvas.setAttribute('aria-label', title + ' 第 ' + page + ' 页')
      task = sheet.render({ canvas, viewport, transform: [ratio, 0, 0, ratio, 0, 0] })
      await task.promise
      if (!active) return
      paper.current!.replaceChildren(canvas)
      const same = pos.current.page === page
      pos.current = { page, zoom, x: same ? pos.current.x : 0, y: same ? pos.current.y : 0 }
      el.scrollLeft = pos.current.x * (el.scrollWidth - el.clientWidth)
      el.scrollTop = pos.current.y * (el.scrollHeight - el.clientHeight)
      setSaved(savePosition(memoryKey, pos.current))
      rendering.current = false
      setBusy(false)
      sheet.cleanup()
    }
    void draw(doc).catch(() => { if (active) setError('此页渲染失败，请重试。') })
    return () => { active = false; task?.cancel() }
  }, [doc, width, page, zoom, memoryKey, title])

  function remember() {
    if (rendering.current || !doc || busy) return
    const el = frame.current!
    pos.current.x = el.scrollLeft / Math.max(1, el.scrollWidth - el.clientWidth)
    pos.current.y = el.scrollTop / Math.max(1, el.scrollHeight - el.clientHeight)
    setSaved(savePosition(memoryKey, pos.current))
  }

  return <section aria-label="乐谱阅读器" className="flex h-full min-w-0 flex-col overflow-hidden rounded-xl border bg-white text-zinc-800 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-1 border-b px-2 py-1 text-xs">
      <div className="flex items-center">
        <button className={control} aria-label="上一页" disabled={!total || page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={18}/></button>
        <form className="flex items-center gap-1 tabular-nums" onSubmit={e => {
          e.preventDefault()
          const input = e.currentTarget.elements.namedItem('page') as HTMLInputElement
          if (input.value) setPage(clamp(Math.round(Number(input.value)), 1, total))
          input.blur()
        }}>
          <input key={page} name="page" aria-label="跳转页码" type="number" inputMode="numeric" min={1} max={total || 1}
            disabled={!total} defaultValue={page} className="w-11 rounded-md border py-1.5 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
            onFocus={e => e.target.select()} onBlur={e => {
              const n = e.target.valueAsNumber
              if (Number.isInteger(n) && n >= 1 && n <= total) setPage(n)
              else e.target.value = String(page)
            }}/>
          <span>/ {total || '–'}</span>
        </form>
        <button className={control} aria-label="下一页" disabled={page >= total} onClick={() => setPage(page + 1)}><ChevronRight size={18}/></button>
      </div>
      <div className="flex items-center">
        <button className={control} aria-label="缩小" disabled={zoom <= 50} onClick={() => setZoom(Math.max(50, zoom - 25))}><Minus size={16}/></button>
        <span className="w-10 text-center tabular-nums">{zoom}%</span>
        <button className={control} aria-label="放大" disabled={zoom >= 300} onClick={() => setZoom(Math.min(300, zoom + 25))}><Plus size={16}/></button>
        <button className={control} aria-label="适合宽度" title="适合宽度" onClick={() => setZoom(100)}><ScanLine size={16}/></button>
        {url && <a className={control} aria-label="新窗口查看乐谱" href={url} target="_blank" rel="noreferrer"><ExternalLink size={15}/></a>}
      </div>
    </div>
    {!saved && <p className="p-1 text-xs text-amber-700">浏览器无法保存阅读位置</p>}
    <div className="relative min-h-0 flex-1 bg-zinc-100">
      <div ref={frame} tabIndex={0} aria-label="乐谱页面" className="h-full overflow-auto overscroll-contain [scrollbar-gutter:stable]"
        onScroll={remember} onKeyDown={e => {
          if (!total || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return
          e.preventDefault()
          setPage(clamp(page + (e.key === 'ArrowRight' ? 1 : -1), 1, total))
        }}>
        <div ref={paper} />
      </div>
      {(!url || error || busy) && <div role="status" className="absolute inset-0 grid place-content-center gap-3 bg-zinc-100/95 p-4 text-center text-sm">
        {!url ? 'PDF 未就绪' : error || '正在加载乐谱…'}
        {error && <button onClick={() => setRetry(n => n + 1)} className="rounded-lg border bg-white p-2">重试</button>}
      </div>}
    </div>
  </section>
}
