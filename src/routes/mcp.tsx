import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { usePageTitle } from '@/hooks/use-page-title'
import { useFeatureAvailable } from '@/hooks/use-feature-available'
import { McpScreen } from '@/screens/mcp/mcp-screen'

export const Route = createFileRoute('/mcp')({
  ssr: false,
  component: McpRoute,
})

type Entry = { name: string; title: string; description: string; homepage: string }
type CatalogResult = { ok: boolean; results: Entry[]; nextCursor: string | null }

function safeHomepage(value: string): string | null {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.href : null
  } catch {
    return null
  }
}

function BrowseCatalog() {
  const [draft, setDraft] = useState('')
  const [term, setTerm] = useState('')
  const [cursor, setCursor] = useState('')
  const query = useQuery({
    queryKey: ['mcp', 'registry', term, cursor],
    queryFn: async (): Promise<CatalogResult> => {
      const params = new URLSearchParams({ source: 'registry', q: term })
      if (cursor) params.set('cursor', cursor)
      const response = await fetch('/api/mcp/hub-search?' + params.toString())
      if (!response.ok) throw new Error('Não foi possível carregar o catálogo. Tente novamente.')
      return response.json() as Promise<CatalogResult>
    },
    staleTime: 60_000,
  })

  return (
    <main className="min-h-full bg-surface px-4 py-6 text-ink sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5">
        <header className="rounded-2xl border border-primary-200 bg-primary-50/85 p-5">
          <p className="text-xs font-medium uppercase text-primary-500">Hermes Workspace · MCP</p>
          <h1 className="mt-2 text-2xl font-medium text-ink">Explore conectores</h1>
          <p className="mt-2 text-sm text-primary-500">Pesquise servidores no registro público do MCP e conheça as opções para seus agentes.</p>
          <p role="status" className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            Modo de consulta: instalar e conectar ainda precisam ser configurados no Hermes Mini.
          </p>
        </header>
        <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setCursor(''); setTerm(draft.trim()) }}>
          <label className="sr-only" htmlFor="mcp-search">Pesquisar conectores</label>
          <input id="mcp-search" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Pesquisar: Asana, Outlook, arquivos..." className="h-10 min-w-[220px] flex-1 rounded-lg border border-primary-200 bg-primary-100/60 px-3 text-sm text-ink" />
          <button type="submit" className="rounded-lg bg-accent-500 px-4 py-2 text-sm font-medium text-primary-950">Pesquisar</button>
        </form>
        {query.isPending ? <p className="text-sm text-primary-500">Carregando conectores...</p> : null}
        {query.isError ? <p role="alert" className="rounded-lg border border-red-300 p-4 text-sm">Não foi possível carregar o catálogo. <button type="button" onClick={() => query.refetch()} className="underline">Tentar novamente</button></p> : null}
        {query.data && query.data.results.length === 0 ? <p className="text-sm text-primary-500">Nenhum conector encontrado para esta pesquisa.</p> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {query.data?.results.map((entry) => {
            const link = safeHomepage(entry.homepage)
            return (
              <article key={entry.name} className="rounded-xl border border-primary-200 bg-primary-50/80 p-4">
                <h2 className="break-words text-base font-medium text-ink">{entry.title}</h2>
                <p className="mt-1 break-all text-xs text-primary-500">{entry.name}</p>
                <p className="mt-3 text-sm text-primary-600">{entry.description || 'Descrição não disponível.'}</p>
                {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm text-accent-500 underline">Conhecer conector ↗</a> : null}
              </article>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {cursor ? <button type="button" onClick={() => setCursor('')} className="rounded-lg border border-primary-200 px-4 py-2 text-sm">Voltar ao início</button> : null}
          {query.data?.nextCursor ? <button type="button" onClick={() => setCursor(query.data!.nextCursor!)} className="rounded-lg border border-primary-200 px-4 py-2 text-sm">Ver mais conectores</button> : null}
          <a href="https://registry.modelcontextprotocol.io/" target="_blank" rel="noopener noreferrer" className="text-sm text-accent-500 underline">Abrir registro MCP ↗</a>
        </div>
      </section>
    </main>
  )
}

function McpRoute() {
  usePageTitle('MCP Servers')
  const native = useFeatureAvailable('mcp')
  const fallback = useFeatureAvailable('mcpFallback')
  return native || fallback ? <McpScreen /> : <BrowseCatalog />
}
