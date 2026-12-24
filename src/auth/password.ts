export function passwordProblem(password: string, confirmation: string) {
  if (password.trim().length < 8) return '新密码至少需要 8 个字符，首尾空格不计入长度。'
  if (password !== confirmation) return '两次输入的密码不一致。'
  return ''
}

export function authMessage(error: { code?: string; status?: number }, action: 'login' | 'update' | 'link') {
  if (error.status === 429) return '请求过于频繁，请稍后再试。'
  if (error.status === 0) return '无法连接登录服务，请检查网络后重试。'
  switch (error.code) {
    case 'invalid_credentials':
      return '邮箱或密码不正确。还没有密码时，请先用邮件链接登录。'
    case 'weak_password':
      return '密码强度不足，请换用更长且不易猜到的密码。'
    case 'same_password':
      return '新密码不能与当前密码相同。'
    case 'reauthentication_needed':
    case 'reauthentication_not_valid':
    case 'session_not_found':
      return '请退出后用最新邮件链接重新登录，再设置密码。'
  }
  return {
    login: '登录失败，请检查邮箱和密码，或使用邮件链接登录。',
    update: '密码未能保存，请重新登录后再试。',
    link: '登录链接发送失败，请检查邮箱地址或稍后重试。',
  }[action]
}
