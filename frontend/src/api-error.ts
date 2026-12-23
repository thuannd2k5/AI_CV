type FailurePayload = { code?: unknown; message?: unknown; retryable?: unknown; retryAfterSeconds?: unknown }

export class ApiRequestError extends Error {
  readonly code: string
  readonly retryable: boolean
  readonly retryAt?: number

  constructor(message: string, options: { code?: string; retryable?: boolean; retryAt?: number } = {}) {
    super(message)
    this.code = options.code ?? 'NETWORK_ERROR'
    this.retryable = options.retryable ?? true
    this.retryAt = options.retryAt
  }
}

export function apiFailure(payload: FailurePayload | null, fallback: string, retryable = true, retryAfter?: string | null) {
  const seconds = typeof payload?.retryAfterSeconds === 'number'
    ? payload.retryAfterSeconds
    : retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : undefined
  const retryAt = seconds !== undefined && seconds >= 0 && Number.isSafeInteger(Date.now() + seconds * 1000)
    ? Date.now() + seconds * 1000
    : undefined

  return new ApiRequestError(typeof payload?.message === 'string' ? payload.message : fallback, {
    code: typeof payload?.code === 'string' ? payload.code : 'REQUEST_FAILED',
    retryable: typeof payload?.retryable === 'boolean' ? payload.retryable : retryable,
    retryAt,
  })
}

export async function readApiFailure(response: Response, fallback: string) {
  const payload: FailurePayload | null = await response.json().catch(() => null)
  return apiFailure(payload, fallback, response.status >= 500 || response.status === 408 || response.status === 429, response.headers.get('Retry-After'))
}

export async function fetchApi(url: string, init: RequestInit) {
  try {
    return await fetch(url, { ...init, cache: 'no-store' })
  } catch {
    init.signal?.throwIfAborted()
    throw new ApiRequestError('Không kết nối được với máy chủ. Hãy thử lại.')
  }
}
