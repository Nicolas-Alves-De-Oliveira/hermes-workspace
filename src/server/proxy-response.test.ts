import { describe, expect, it } from 'vitest'
import { forwardProxyResponse } from './proxy-response'

describe('forwardProxyResponse', () => {
  it('streams the upstream body and preserves Direct Line polling headers', async () => {
    const encoder = new TextEncoder()
    let controller: ReadableStreamDefaultController<Uint8Array> | undefined
    const stream = new ReadableStream<Uint8Array>({
      start(value) {
        controller = value
      },
    })
    const upstream = new Response(stream, {
      status: 200,
      headers: {
        'content-type': 'application/json',
        'retry-after': '1',
        'x-requestid': 'request-123',
        'set-cookie': 'private=value',
      },
    })

    const response = forwardProxyResponse(upstream)

    expect(response.body).toBe(stream)
    expect(response.headers.get('retry-after')).toBe('1')
    expect(response.headers.get('x-requestid')).toBe('request-123')
    expect(response.headers.get('set-cookie')).toBeNull()

    const reader = response.body?.getReader()
    if (!reader || !controller) throw new Error('stream was not preserved')

    const firstChunk = reader.read()
    controller.enqueue(encoder.encode('{"watermark":"42"}'))
    const chunk = await firstChunk

    expect(chunk.done).toBe(false)
    expect(new TextDecoder().decode(chunk.value)).toBe('{"watermark":"42"}')
    controller.close()
  })

  it('does not attach a body to a no-content response', () => {
    const response = forwardProxyResponse(new Response(null, { status: 204 }))

    expect(response.status).toBe(204)
    expect(response.body).toBeNull()
  })
})
