const headers = {
  'Access-Control-Allow-Origin': 'https://choir-app-vite.vercel.app',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'text/plain; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
}

Deno.serve(async (request) => {
  const reply = (status: number, body = '') => new Response(body, { status, headers })
  if (request.method === 'OPTIONS') return reply(200)
  if (request.method !== 'POST') return reply(405)
  const authorization = request.headers.get('authorization')
  if (!authorization?.startsWith('Bearer ')) return reply(401)
  try {
    const session = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', {
      headers: { authorization, apikey: Deno.env.get('SUPABASE_ANON_KEY')! },
      redirect: 'error', signal: AbortSignal.timeout(4000),
    })
    if (!session.ok || !(await session.json()).id) return reply(401)
    if (Number(request.headers.get('content-length')) > 64) return reply(400)
    const input = await request.json().catch(() => null)
    if (typeof input?.prefix !== 'string' || !/^[0-9A-F]{5}$/.test(input.prefix)
      || Object.keys(input).length !== 1) return reply(400)

    // Never forward the caller's request headers or identity.
    const response = await fetch('https://api.pwnedpasswords.com/range/' + input.prefix, {
      headers: { 'Add-Padding': 'true', 'User-Agent': 'ChoirPractice-PasswordCheck/1.0' },
      redirect: 'error', signal: AbortSignal.timeout(6000),
    })
    if (response.status !== 200) return reply(503)
    const range = (await response.text()).trim()
    const lines = range.split(/\r?\n/)
    if (lines.length < 800 || !lines.every(line => /^[A-F0-9]{35}:\d+$/.test(line))) return reply(503)
    return reply(200, range)
  } catch {
    return reply(503)
  }
})
