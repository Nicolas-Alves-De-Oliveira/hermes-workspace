import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { usePageTitle } from '@/hooks/use-page-title'

type UsageRow = { platform?: string; label?: string; requests?: number; tokens?: number; requestCap?: number | null; tokenCap?: number | null }
type Usage = { month?: string; resetsAt?: string; requests?: number; tokens?: number; byKey?: UsageRow[]; error?: string }
const number = (value: number | null | undefined) => typeof value === 'number' && Number.isFinite(value) ? value.toLocaleString('pt-BR') : 'Não configurado'

function UsagePage() {
  usePageTitle('Uso do FreeLLMAPI')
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
  return (
    <main className="min-h-full bg-surface px-4 py-6 text-ink sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5">
        <header className="rounded-2xl border border-primary-200 bg-primary-50/85 p-5">
          <p className="text-xs font-medium uppercase text-primary-500">Montana · Uso de IA</p>
          <h1 className="mt-2 text-2xl font-medium">Uso do FreeLLMAPI</h1>
          <p className="mt-2 text-sm text-primary-500">Requisições e tokens registrados no mês pelo seu FreeLLMAPI.</p>
          <button type="button" onClick={() => query.refetch()} disabled={query.isFetching} className="mt-4 rounded-lg border border-primary-200 px-3 py-2 text-sm">{query.isFetching ? 'Atualizando...' : 'Atualizar'}</button>
        </header>
        {query.isPending ? <p>Carregando uso...</p> : null}
        {query.isError ? <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">{query.error.message}</p> : null}
        {data ? <>
          <div className="grid gap-3 sm:grid-cols-3">
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Mês</p><p className="mt-2 text-xl font-medium">{data.month || '—'}</p></article>
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Requisições</p><p className="mt-2 text-xl font-medium">{number(data.requests)}</p></article>
            <article className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-sm text-primary-500">Tokens</p><p className="mt-2 text-xl font-medium">{number(data.tokens)}</p></article>
          </div>
          <section className="rounded-xl border border-primary-200 bg-primary-50/80 p-4">
            <h2 className="text-lg font-medium">Uso e limites configurados</h2>
            <p className="mt-1 text-sm text-primary-500">Um limite não configurado não significa uso ilimitado no provedor.</p>
            <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b border-primary-200"><th className="p-2">Provedor</th><th className="p-2">Requisições</th><th className="p-2">Limite de requisições</th><th className="p-2">Tokens</th><th className="p-2">Limite de tokens</th></tr></thead>
              <tbody>{(data.byKey || []).map((row, index) => <tr key={index} className="border-b border-primary-200/50"><td className="p-2">{row.platform || '—'}{row.label ? ' · ' + row.label : ''}</td><td className="p-2">{number(row.requests)}</td><td className="p-2">{number(row.requestCap)}</td><td className="p-2">{number(row.tokens)}</td><td className="p-2">{number(row.tokenCap)}</td></tr>)}</tbody>
            </table></div>
            {!data.byKey?.length ? <p className="mt-3 text-sm text-primary-500">Nenhum uso por chave disponível neste mês.</p> : null}
            {data.resetsAt ? <p className="mt-4 text-xs text-primary-500">Reinício do período: {new Date(data.resetsAt).toLocaleString('pt-BR')}</p> : null}
          </section>
        </> : null}
      </section>
    </main>
  )
}

export const Route = createFileRoute('/uso-llm')({ component: UsagePage })
