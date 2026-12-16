const RESPONSE_HEADERS_TO_FORWARD = [
  'cache-control',
  'content-type',
  'etag',
  'last-modified',
  'location',
  'request-id',
  'retry-after',
  'x-correlationid',
  'x-ms-correlation-request-id',
  'x-ms-request-id',
  'x-request-id',
  'x-requestid',
] as const

/**
 * Relays useful end-to-end headers and the upstream stream without buffering.
 * Direct Line callers need Retry-After to respect throttling and the response
 * body to retain activity watermarks.
 */
export function forwardProxyResponse(upstream: Response): Response {
  const headers = new Headers()

  for (const name of RESPONSE_HEADERS_TO_FORWARD) {
    const value = upstream.headers.get(name)
    if (value !== null) headers.set(name, value)
  }

  const bodylessStatus =
    upstream.status === 204 ||
    upstream.status === 205 ||
    upstream.status === 304

  return new Response(bodylessStatus ? null : upstream.body, {
    status: upstream.status,
    headers,
  })
}
