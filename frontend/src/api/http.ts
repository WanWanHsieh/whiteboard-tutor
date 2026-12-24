/** 後端錯誤代碼（與 backend/app/errors.py 一致），另加前端自己的 NETWORK_ERROR、BAD_RESPONSE */
export type ApiErrorCode =
  | 'INVALID_REQUEST'
  | 'NOT_FOUND'
  | 'UNSUPPORTED_QUESTION'
  | 'DEMO_QUESTION_NOT_FOUND'
  | 'GENERATION_FAILED'
  | 'AI_UNAVAILABLE'
  | 'NOT_CONFIGURED'
  | 'INTERNAL_ERROR'
  | 'RATE_LIMITED'
  | 'NETWORK_ERROR'
  | 'BAD_RESPONSE'

const KNOWN_CODES: readonly ApiErrorCode[] = [
  'INVALID_REQUEST',
  'NOT_FOUND',
  'UNSUPPORTED_QUESTION',
  'DEMO_QUESTION_NOT_FOUND',
  'GENERATION_FAILED',
  'AI_UNAVAILABLE',
  'NOT_CONFIGURED',
  'INTERNAL_ERROR',
  'RATE_LIMITED',
]

export class ApiError extends Error {
  readonly code: ApiErrorCode
  readonly status: number | undefined

  constructor(code: ApiErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

function errorCodeFrom(body: unknown): ApiErrorCode {
  if (typeof body === 'object' && body !== null && 'error' in body) {
    const code = (body as { error?: { code?: unknown } }).error?.code
    if (typeof code === 'string' && (KNOWN_CODES as readonly string[]).includes(code)) {
      return code as ApiErrorCode
    }
  }
  return 'INTERNAL_ERROR'
}

/** 呼叫後端 JSON API；非 2xx 或連線失敗一律轉成 ApiError */
export async function requestJson(path: string, init: RequestInit = {}): Promise<unknown> {
  let res: Response
  try {
    res = await fetch(path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...init.headers },
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause
    throw new ApiError('NETWORK_ERROR', 'Could not reach the server')
  }

  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(errorCodeFrom(body), `Request failed: ${res.status}`, res.status)
  return body
}
