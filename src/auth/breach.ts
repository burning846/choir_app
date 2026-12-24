const unavailable = '暂时无法完成泄露检查，密码未更改。请稍后重试。'

export async function checkNewPassword(password: string, lookup: (prefix: string) => Promise<unknown>) {
  let found = false
  try {
    // SHA-1 is only the Pwned Passwords range index, never a login credential.
    const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(password))
    const hash = Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('').toUpperCase()
    const range = await lookup(hash.slice(0, 5))
    if (typeof range !== 'string') throw new Error()
    const lines = range.trim().split(/\r?\n/)
    if (lines.length < 800) throw new Error()
    for (const line of lines) {
      const match = /^([0-9A-F]{35}):(\d+)$/.exec(line)
      if (!match) throw new Error()
      if (match[1] === hash.slice(5) && Number(match[2]) > 0) found = true
    }
  } catch {
    throw new Error(unavailable)
  }
  if (found) throw new Error('此密码曾出现在泄露记录中，请换用其他网站未使用过的独立密码。')
}
