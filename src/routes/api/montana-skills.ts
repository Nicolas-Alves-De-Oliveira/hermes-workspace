import { createFileRoute } from '@tanstack/react-router'
import { isAuthenticated } from '../../server/auth-middleware'
import { BEARER_TOKEN, CLAUDE_API } from '../../server/gateway-capabilities'
import { requireJsonContentType } from '../../server/rate-limit'

async function forward(path: string, method: string, body?: string): Promise<Response> {
  if (!BEARER_TOKEN) return Response.json({ error: 'Conexão com o Mini não configurada.' }, { status: 503 })
  try {
    const response = await fetch(CLAUDE_API.replace(/\/+$/, '') + path, {
      method,
      headers: { Authorization: `Bearer ${BEARER_TOKEN}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body,
      signal: AbortSignal.timeout(60_000),
      redirect: 'error',
    })
    const result: unknown = await response.json()
    return Response.json(result, { status: response.status, headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return Response.json({ error: 'Não foi possível acessar as Skills. Verifique se o Mini está online e atualizado.' }, { status: 503 })
  }
}

export const Route = createFileRoute('/api/montana-skills')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) return Response.json({ error: 'Não autorizado' }, { status: 401 })
        return forward('/_montana/skills', 'GET')
      },
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) return Response.json({ error: 'Não autorizado' }, { status: 401 })
        const csrf = requireJsonContentType(request)
        if (csrf) return csrf
        try {
          const text = await request.text()
          if (text.length > 8 * 1024 * 1024) return Response.json({ error: 'Arquivo muito grande.' }, { status: 413 })
          const payload = JSON.parse(text) as { action?: string; filename?: string; content?: string; agent?: string; skillId?: string }
          if (payload.action === 'import') return forward('/_montana/skills/import', 'POST', JSON.stringify({ filename: payload.filename, content: payload.content }))
          if (payload.action === 'assign') return forward('/_montana/skills/assign', 'POST', JSON.stringify({ agent: payload.agent, skillId: payload.skillId }))
          return Response.json({ error: 'Operação inválida.' }, { status: 400 })
        } catch {
          return Response.json({ error: 'Solicitação inválida.' }, { status: 400 })
        }
      },
    },
  },
})
