import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { usePageTitle } from '@/hooks/use-page-title'

type UsageRow = { platform?: string; label?: string; requests?: number; tokens?: number; requestCap?: number | null; tokenCap?: number | null }
type Model = { id?: string; name?: string; owned_by?: string }
type Usage = { month?: string; resetsAt?: string; requests?: number; tokens?: number; routingMode?: string; byKey?: UsageRow[]; byPlatform?: UsageRow[]; availableModels?: Model[] | null; error?: string }
const fmt = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('pt-BR') : '—'
const pct = (part: number, whole: number) => whole > 0 ? Math.min(100, Math.max(0, (part / whole) * 100)) : 0
function remaining(used?: number, cap?: number | null) {
  return typeof cap === 'number' && Number.isFinite(cap) && typeof used === 'number' ? fmt(Math.max(0, cap - used)) : 'Não informado'
}

function UsagePage() {
  usePageTitle('Uso do FreeLLMAPI')
  const [search, setSearch] = useState('')
  const query = useQuery({
    queryKey: ['montana', 'usage'],
    queryFn: async (): Promise<Usage> => {
      const response = await fetch('/api/uso-llm')
      const body = await response.json() as Usage
      if (!response.ok) throw new Error(body.error || 'Não foi possível consultar o uso.')
      return body
    },
    refetchOnWindowFocus: false,
  })
  const data = query.data
  const models = data?.availableModels
  const filtered = models?.filter(model => ((model.name || '') + ' ' + (model.id || '') + ' ' + (model.owned_by || '')).toLowerCase().includes(search.trim().toLowerCase()))
  const rows = data?.byPlatform || []
  const maxRequests = Math.max(1, ...rows.map(row => row.requests || 0))
  return (
    <main className="min-h-full bg-surface px-4 py-6 text-ink sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5">
        <header className="rounded-2xl border border-primary-200 bg-primary-50/85 p-5">
          <p className="text-xs font-medium uppercase text-primary-500">Montana · Uso de IA</p>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
            <div><h1 className="text-2xl font-medium">Uso do FreeLLMAPI</h1><p className="mt-2 text-sm text-primary-500">Consumo mensal e modelos informados pelo seu roteador.</p></div>
            <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} className="rounded-lg border border-primary-200 px-4 py-2 text-sm">{query.isFetching ? 'Atualizando...' : 'Atualizar dados'}</button>
          </div>
        </header>
        {query.isPending ? <p>Carregando uso...</p> : null}
        {query.isError ? <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">{query.error.message}</p> : null}
        {data ? <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Requisições no mês</p><p className="mt-2 text-2xl font-medium">{fmt(data.requests)}</p><p className="mt-1 text-xs text-primary-500">Período {data.month || 'não informado'}</p></article>
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Tokens no mês</p><p className="mt-2 text-2xl font-medium">{fmt(data.tokens)}</p><p className="mt-1 text-xs text-primary-500">Total registrado</p></article>
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Modelos disponíveis</p><p className="mt-2 text-2xl font-medium">{Array.isArray(models) ? fmt(models.length) : '—'}</p><p className="mt-1 text-xs text-primary-500">Informados pelo FreeLLMAPI</p></article>
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Requisições restantes</p><p className="mt-2 text-xl font-medium">Não informado</p><p className="mt-1 text-xs text-primary-500">A API não fornece um saldo total confiável.</p></article>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border border-primary-200 bg-primary-50/80 p-5">
              <h2 className="text-lg font-medium">Requisições por provedor</h2>
              <p className="mt-1 text-sm text-primary-500">Distribuição do consumo registrado neste mês.</p>
              <div className="mt-5 space-y-4">{rows.map((row, index) => <div key={index}><div className="mb-1 flex justify-between gap-3 text-sm"><span>{row.platform || 'Provedor'}</span><span>{fmt(row.requests)}</span></div><div className="h-2 overflow-hidden rounded-full bg-primary-200"><div className="h-full rounded-full bg-accent-500" style={{ width: pct(row.requests || 0, maxRequests) + '%' }} /></div></div>)}</div>
              {!rows.length ? <p className="mt-4 text-sm text-primary-500">Sem dados de uso por provedor.</p> : null}
            </section>
            <section className="rounded-xl border border-primary-200 bg-primary-50/80 p-5">
              <h2 className="text-lg font-medium">Roteamento dos modelos</h2>
              <p className="mt-3 text-sm text-primary-500">Modo configurado</p><p className="mt-1 text-lg font-medium">{data.routingMode || 'Não informado'}</p>
              <p className="mt-4 text-sm text-primary-500">O modo automático pode escolher modelos diferentes a cada pedido. A API consultada não informa a ordem de prioridade, o modelo usado na última resposta ou se uma cota específica esgotou.</p>
            </section>
          </div>
          <section className="rounded-xl border border-primary-200 bg-primary-50/80 p-5">
            <h2 className="text-lg font-medium">Uso e limites configurados</h2>
            <p className="mt-1 text-sm text-primary-500">Os limites abaixo são os configurados no FreeLLMAPI. Quando não há limite informado, o saldo do provedor é desconhecido.</p>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-primary-200"><th className="p-2">Provedor</th><th className="p-2">Requisições</th><th className="p-2">Limite mensal</th><th className="p-2">Restantes no limite</th><th className="p-2">Tokens</th><th className="p-2">Limite de tokens</th></tr></thead>
              <tbody>{(data.byKey || []).map((row, index) => <tr key={index} className="border-b border-primary-200/50"><td className="p-2">{row.platform || '—'}{row.label ? ' · ' + row.label : ''}</td><td className="p-2">{fmt(row.requests)}</td><td className="p-2">{row.requestCap == null ? 'Não informado' : fmt(row.requestCap)}</td><td className="p-2">{remaining(row.requests, row.requestCap)}</td><td className="p-2">{fmt(row.tokens)}</td><td className="p-2">{row.tokenCap == null ? 'Não informado' : fmt(row.tokenCap)}</td></tr>)}</tbody>
            </table></div>
            {!data.byKey?.length ? <p className="mt-3 text-sm text-primary-500">Nenhum uso por chave disponível neste mês.</p> : null}
            {data.resetsAt ? <p className="mt-4 text-xs text-primary-500">Reinício do período: {new Date(data.resetsAt).toLocaleString('pt-BR')}</p> : null}
          </section>
          <section className="rounded-xl border border-primary-200 bg-primary-50/80 p-5">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-lg font-medium">Modelos disponíveis</h2><p className="mt-1 text-sm text-primary-500">Catálogo informado pelo FreeLLMAPI; a ordem abaixo não representa prioridade.</p></div><label className="text-sm"><span className="sr-only">Filtrar modelos</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Filtrar modelos" className="h-10 rounded-lg border border-primary-200 bg-primary-100/60 px-3 text-sm text-ink" /></label></div>
            {Array.isArray(models) ? <div className="mt-4 max-h-[360px] overflow-auto"><ul className="grid gap-2 sm:grid-cols-2">{filtered?.map((model, index) => <li key={(model.id || '') + index} className="rounded-lg border border-primary-200 p-3"><p className="break-words text-sm font-medium">{model.name || model.id || 'Modelo'}</p><p className="mt-1 break-all text-xs text-primary-500">{model.id}{model.owned_by ? ' · ' + model.owned_by : ''}</p></li>)}</ul>{filtered?.length === 0 ? <p className="text-sm text-primary-500">Nenhum modelo encontrado.</p> : null}</div> : <p className="mt-4 text-sm text-primary-500">Não foi possível consultar os modelos disponíveis. Atualize os dados ou reinicie o Mini.</p>}
          </section>
        </> : null}
      </section>
    </main>
  )
}

export const Route = createFileRoute('/uso-llm')({ component: UsagePage })
