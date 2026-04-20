export class RemoteRepositoryError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'RemoteRepositoryError'
  }
}

export class RemoteConfigurationError extends RemoteRepositoryError {
  constructor(message: string) {
    super(message)
    this.name = 'RemoteConfigurationError'
  }
}

export class RemoteRequestError extends RemoteRepositoryError {
  constructor(message: string, readonly status: number) {
    super(message)
    this.name = 'RemoteRequestError'
  }
}

type ResultWithError<T> = {
  data: T
  error: {
    message: string
  } | null
}

export function requireRemoteData<T>(result: ResultWithError<T>, context: string): T {
  if (result.error) {
    throw new RemoteRepositoryError(`${context}: ${result.error.message}`)
  }
  return result.data
}

export function requireSingleRow<T>(rows: T[], context: string): T {
  const row = rows[0]
  if (!row) {
    throw new RemoteRepositoryError(`${context}: expected a single row`)
  }
  return row
}

function normalizeExtension(raw: string, fallback: string) {
  const normalized = raw.trim().toLowerCase().replace(/[^a-z0-9]+/g, '')
  return normalized || fallback
}

export function extensionFromFileName(fileName: string, fallback: string) {
  const lastDot = fileName.lastIndexOf('.')
  if (lastDot < 0 || lastDot === fileName.length - 1) return fallback
  return normalizeExtension(fileName.slice(lastDot + 1), fallback)
}

export function extensionFromMimeType(mimeType: string, fallback: string) {
  const normalized = mimeType.trim().toLowerCase().split(';')[0]
  switch (normalized) {
    case 'application/pdf':
      return 'pdf'
    case 'audio/mpeg':
    case 'audio/mp3':
      return 'mp3'
    case 'audio/mp4':
      return 'mp4'
    case 'audio/wav':
    case 'audio/wave':
    case 'audio/x-wav':
      return 'wav'
    case 'audio/webm':
      return 'webm'
    case 'audio/ogg':
      return 'ogg'
    case 'audio/aac':
      return 'aac'
    default: {
      const slashIndex = normalized.indexOf('/')
      if (slashIndex < 0 || slashIndex === normalized.length - 1) return fallback
      return normalizeExtension(normalized.slice(slashIndex + 1), fallback)
    }
  }
}

export function createStorageObjectPath(scope: string, label: string, extension: string) {
  return `${scope}/${label}-${crypto.randomUUID()}.${extension}`
}
