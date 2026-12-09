import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { usePageTitle } from '@/hooks/use-page-title'
import { useFeatureAvailable } from '@/hooks/use-feature-available'
import { SkillsScreen } from '@/screens/skills/skills-screen'

export const Route = createFileRoute('/skills')({ ssr: false, component: SkillsRoute })

type Skill = { id: string; name: string; description: string; origin: string }
type Catalog = { skills: Skill[]; agents: string[]; error?: string }

async function send(payload: object): Promise<void> {
  const response = await fetch('/api/montana-skills', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const data = await response.json() as { error?: string }
  if (!response.ok) throw new Error(data.error || 'Não foi possível concluir a operação.')
}

function toBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result.split(',')[1] || '') : reject(new Error('Não foi possível ler o arquivo.'))
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'))
    reader.readAsDataURL(file)
  })
}

function MontanaSkills() {
  const [search, setSearch] = useState('')
  const [agent, setAgent] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const query = useQuery({
    queryKey: ['montana', 'skills'],
    queryFn: async (): Promise<Catalog> => {
      const response = await fetch('/api/montana-skills')
      const data = await response.json() as Catalog
      if (!response.ok) throw new Error(data.error || 'Não foi possível carregar as Skills.')
      return data
    },
    refetchOnWindowFocus: false,
  })
  const selectedAgent = agent || query.data?.agents[0] || ''
  const skills = (query.data?.skills || []).filter(item => (item.name + ' ' + item.description).toLowerCase().includes(search.trim().toLowerCase()))

  async function upload(file: File) {
    setMessage('')
    if (file.size > 5 * 1024 * 1024) { setMessage('O arquivo deve ter até 5 MB.'); return }
    setBusy(true)
    try {
      await send({ action: 'import', filename: file.name, content: await toBase64(file) })
      setMessage('Skill adicionada ao catálogo local.')
      await query.refetch()
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Não foi possível enviar a Skill.') }
    finally { setBusy(false); if (picker.current) picker.current.value = '' }
  }

  async function assign(skill: Skill) {
    if (!selectedAgent) { setMessage('Crie um agente antes de atribuir uma Skill.'); return }
    setBusy(true); setMessage('')
    try {
      await send({ action: 'assign', agent: selectedAgent, skillId: skill.id })
      setMessage(`Skill ${skill.name} disponibilizada para ${selectedAgent}.`)
    } catch (err) { setMessage(err instanceof Error ? err.message : 'Não foi possível atribuir a Skill.') }
    finally { setBusy(false) }
  }

  return (
    <main className="min-h-full bg-surface px-4 py-6 text-ink sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-[1200px] flex-col gap-5">
        <header className="rounded-2xl border border-primary-200 bg-primary-50/85 p-5">
          <p className="text-xs font-medium uppercase text-primary-500">Montana · Conhecimento</p>
          <h1 className="mt-2 text-2xl font-medium">Skills</h1>
          <p className="mt-2 text-sm text-primary-500">Explore Skills incluídas, envie arquivos e disponibilize cada uma para um agente.</p>
          <p className="mt-3 text-xs text-primary-500">Skills enviadas e as atribuições aos agentes ficam no computador do Mini e ainda não entram no backup do GitHub.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <input ref={picker} type="file" accept=".md,.zip" className="sr-only" onChange={event => { const file = event.target.files?.[0]; if (file) void upload(file) }} />
            <button type="button" disabled={busy} onClick={() => picker.current?.click()} className="rounded-lg bg-accent-500 px-4 py-2 text-sm font-medium text-primary-950">Enviar .md ou .zip</button>
            <button type="button" onClick={() => query.refetch()} className="rounded-lg border border-primary-200 px-4 py-2 text-sm">Atualizar</button>
          </div>
        </header>
        {message ? <p role="status" className="rounded-xl border border-primary-200 bg-primary-50/80 p-4 text-sm">{message}</p> : null}
        {query.isPending ? <p className="text-sm text-primary-500">Carregando Skills...</p> : null}
        {query.isError ? <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-800">{query.error.message}</p> : null}
        {query.data ? <>
          <div className="flex flex-wrap gap-3">
            <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm"><span>Pesquisar</span><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Nome ou descrição" className="h-10 rounded-lg border border-primary-200 bg-primary-100/60 px-3 text-ink" /></label>
            <label className="flex min-w-[220px] flex-col gap-1 text-sm"><span>Disponibilizar para</span><select value={selectedAgent} onChange={event => setAgent(event.target.value)} className="h-10 rounded-lg border border-primary-200 bg-primary-100/60 px-3 text-ink">{query.data.agents.length ? query.data.agents.map(name => <option key={name} value={name}>{name}</option>) : <option value="">Nenhum agente criado</option>}</select></label>
          </div>
          <p className="text-sm text-primary-500">{skills.length} Skills no catálogo</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{skills.map(skill => <article key={skill.id} className="rounded-xl border border-primary-200 bg-primary-50/80 p-4"><p className="text-xs uppercase text-primary-500">{skill.origin === 'incluida' ? 'Incluída' : 'Enviada'}</p><h2 className="mt-1 break-words text-base font-medium">{skill.name}</h2><p className="mt-2 text-sm text-primary-500">{skill.description || 'Sem descrição.'}</p><button type="button" disabled={busy || !selectedAgent} onClick={() => void assign(skill)} className="mt-4 rounded-lg border border-primary-200 px-3 py-2 text-sm disabled:opacity-50">Adicionar ao agente</button></article>)}</div>
          {!skills.length ? <p className="text-sm text-primary-500">Nenhuma Skill encontrada.</p> : null}
        </> : null}
      </section>
    </main>
  )
}

function SkillsRoute() {
  usePageTitle('Skills')
  return useFeatureAvailable('skills') ? <SkillsScreen /> : <MontanaSkills />
}
