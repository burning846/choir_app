export const destinationKey = 'choir.login.destination'

export function destination(value: string | null) {
  return value && /^\/(?:admin|password|recordings|practice\/[\w-]+)?$/.test(value) ? value : '/'
}

export function loginError(code?: string) {
  switch (code) {
    case 'otp_expired':
    case 'flow_state_expired':
    case 'flow_state_not_found':
      return '登录链接已过期或已使用，请重新发送。'
    case 'pkce_code_verifier_not_found':
    case 'bad_code_verifier':
      return '无法匹配登录请求。请在同一浏览器重新申请并打开最新的登录链接。'
    default:
      return '登录验证失败，请重新申请登录链接，并在发起登录的浏览器中打开。'
  }
}

export function readCallback(search: string, hash: string) {
  const query = new URLSearchParams(search)
  const fragment = new URLSearchParams(hash.slice(1))
  const get = (key: string) => query.get(key) || fragment.get(key)
  const error = get('error_code') || get('error') || get('error_description')
  return {
    code: error ? null : get('code'),
    error: error ? loginError(error) : null,
    next: query.get('next'),
  }
}
