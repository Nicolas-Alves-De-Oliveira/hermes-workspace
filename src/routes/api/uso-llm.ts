import { createFileRoute } from '@tanstack/react-router'
import { isAuthenticated } from '../../server/auth-middleware'
import { BEARER_TOKEN, CLAUDE_API } from '../../server/gateway-capabilities'

export const Route = createFileRoute('/api/uso-llm')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) return Response.json({ error: 'Não autorizado' }, { status: 401 })
        if (!BEARER_TOKEN) return Response.json({ error: 'Conexão com o Mini não configurada.' }, { status: 503 })
        try {
          const response = await fetch(CLAUDE_API.replace(/\/+$/, '') + '/_montana/usage', {
            headers: { Authorization: `Bearer ${BEARER_TOKEN}` },
            signal: AbortSignal.timeout(35_000),
            redirect: 'error',
          })
          if (!response.ok) return Response.json({ error: 'Não foi possível consultar o uso. Verifique se o Montana Mini está atualizado e online.' }, { status: 502 })
          const data: unknown = await response.json()
          return Response.json(data, { headers: { 'Cache-Control': 'no-store' } })
        } catch {
          return Response.json({ error: 'Não foi possível consultar o uso. Verifique se o Montana Mini está online.' }, { status: 503 })
        }
      },
    },
  },
})
