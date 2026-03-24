import { useState, useEffect, useMemo } from 'react'

const CATEGORIA_LABELS = { 'N01_7384': 'Perecíveis', 'N01_7756': 'Mercearia', 'N01_4315': 'Posto Combustível' }

function fmtM(v) {
  if (Math.abs(v) >= 1e9) return 'R$ ' + (v / 1e9).toFixed(1).replace('.', ',') + ' B'
  if (Math.abs(v) >= 1e6) return 'R$ ' + (v / 1e6).toFixed(1).replace('.', ',') + ' M'
  if (Math.abs(v) >= 1e3) return 'R$ ' + (v / 1e3).toFixed(0).replace('.', ',') + ' k'
  return 'R$ ' + v.toFixed(0)
}
function fmtN(v) {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v)
}
function pct(a, b) { return b ? ((a - b) / b * 100).toFixed(1) : null }

export default function PerformanceRegional() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.allSettled([
      fetch('/data/historical_data.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/api/current_data').then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([h, c]) => {
      const all = [...(h.value?.records ?? []), ...(c.value?.records ?? [])]
      setRecords(all.length ? all : [])
      setLoading(false)
    })
  }, [])

  const real = useMemo(() => records.filter(r => (r.scenario || 'Real/Trabalho') === 'Real/Trabalho'), [records])

  // Por filial
  const byFilial = useMemo(() => {
    const map = {}
    real.filter(r => r.account === 'Total Venda' && r.filial !== 'All BU').forEach(r => {
      map[r.filial] = (map[r.filial] || 0) + r.value
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [real])

  const totalVenda = byFilial.reduce((s, [, v]) => s + v, 0)
  const maxFilial = byFilial[0]?.[1] || 1

  // Por mês (últimos 2 para variação)
  const byMes = useMemo(() => {
    const MONTH_ORDER = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    const map = {}
    real.filter(r => r.account === 'Total Venda').forEach(r => {
      const k = `${r.year}-${r.month}`
      map[k] = (map[k] || 0) + r.value
    })
    return Object.entries(map).sort((a, b) => {
      const [ya, ma] = a[0].split('-')
      const [yb, mb] = b[0].split('-')
      if (ya !== yb) return ya.localeCompare(yb)
      return MONTH_ORDER.indexOf(ma) - MONTH_ORDER.indexOf(mb)
    })
  }, [real])

  const lastVal = byMes.at(-1)?.[1] || 0
  const prevVal = byMes.at(-2)?.[1] || 0
  const varPct = pct(lastVal, prevVal)

  // Margem
  const lucro = real.filter(r => r.account === 'Lucratividade Total').reduce((s, r) => s + r.value, 0)
  const margem = totalVenda > 0 ? (lucro / totalVenda * 100).toFixed(1) : '—'

  // Qtd média por venda (ticket proxy)
  const qtd = real.filter(r => r.account === 'Qtd Venda').reduce((s, r) => s + r.value, 0)
  const ticketMedio = qtd > 0 ? totalVenda / qtd : 0

  // Por categoria (para tabela de distritos)
  const byCat = useMemo(() => {
    const map = {}
    real.filter(r => r.account === 'Total Venda' && r.categoria && r.categoria !== 'Total Categoria' && r.categoria !== 'All Categoria').forEach(r => {
      map[r.categoria] = (map[r.categoria] || 0) + r.value
    })
    return Object.entries(map).sort((a, b) => b[1] - a[1])
  }, [real])

  if (loading) return <div className="flex items-center justify-center h-64 text-secondary font-body">Carregando dados...</div>

  return (
    <div className="bg-surface text-on-surface min-h-screen font-body">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[0.6875rem] font-bold uppercase tracking-widest text-secondary font-label mb-1 block">Relatório de Operações</span>
          <h1 className="text-3xl font-extrabold font-headline text-on-surface tracking-tight">Performance Regional</h1>
          <p className="mt-1 text-on-surface-variant text-sm">Desempenho das filiais por unidade e alcance de metas corporativas.</p>
        </div>
        <div className="flex gap-3">
          <div className="px-4 py-2 bg-surface-container text-on-surface rounded-md text-sm flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">calendar_today</span>
            Dados EPM Atuais
          </div>
        </div>
      </div>

      <div className="p-8 max-w-screen-2xl mx-auto">
        {/* KPI Row */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary-container shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-widest text-secondary mb-2">Venda Total da Rede</p>
            <h2 className="text-3xl font-extrabold font-headline text-on-surface">{fmtM(totalVenda)}</h2>
            {varPct !== null && (
              <div className={`mt-3 flex items-center gap-1 text-sm font-bold ${parseFloat(varPct) >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                <span className="material-symbols-outlined text-sm">{parseFloat(varPct) >= 0 ? 'trending_up' : 'trending_down'}</span>
                {varPct}% vs mês anterior
              </div>
            )}
          </div>
          <div className="bg-surface-container-lowest p-6 border-l-4 border-secondary shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-widest text-secondary mb-2">Margem Líquida</p>
            <h2 className="text-3xl font-extrabold font-headline text-on-surface">{margem}%</h2>
            <div className="mt-3 text-sm text-on-surface-variant">Lucratividade / Total Venda</div>
          </div>
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-widest text-secondary mb-2">Ticket Médio</p>
            <h2 className="text-3xl font-extrabold font-headline text-on-surface">{fmtM(ticketMedio)}</h2>
            <div className="mt-3 text-sm text-on-surface-variant">{fmtN(qtd)} unidades vendidas</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Ranking de Filiais */}
          <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-headline font-bold text-lg">Ranking de Filiais</h3>
              <span className="text-xs text-secondary">{byFilial.length} filiais</span>
            </div>
            <div className="space-y-1 max-h-[420px] overflow-y-auto">
              {byFilial.slice(0, 10).map(([filial, venda], i) => {
                const pctFilial = totalVenda > 0 ? (venda / totalVenda * 100).toFixed(1) : 0
                return (
                  <div key={filial} className="flex items-center justify-between p-3 hover:bg-surface-container-low rounded-lg group transition-colors">
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-black text-primary/20 group-hover:text-primary transition-colors w-7">{String(i + 1).padStart(2, '0')}</span>
                      <div>
                        <p className="font-bold text-sm">{filial}</p>
                        <div className="w-24 h-1.5 bg-surface-container-highest rounded-full mt-1">
                          <div className="h-full bg-primary rounded-full" style={{ width: `${(venda / maxFilial * 100).toFixed(0)}%` }} />
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-sm">{fmtM(venda)}</p>
                      <p className="text-[10px] text-secondary">{pctFilial}% da rede</p>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Vendas por Categoria */}
          <div className="lg:col-span-7 bg-surface-container-low rounded-xl overflow-hidden shadow-sm">
            <div className="p-6 pb-2">
              <h3 className="font-headline font-bold text-lg">Vendas por Categoria</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-high">
                    <th className="px-6 py-4 text-[0.6875rem] font-bold uppercase tracking-wider text-on-surface-variant">Categoria</th>
                    <th className="px-6 py-4 text-[0.6875rem] font-bold uppercase tracking-wider text-on-surface-variant">Performance</th>
                    <th className="px-6 py-4 text-[0.6875rem] font-bold uppercase tracking-wider text-on-surface-variant text-right">Receita Total</th>
                    <th className="px-6 py-4 text-[0.6875rem] font-bold uppercase tracking-wider text-on-surface-variant text-right">% Rede</th>
                  </tr>
                </thead>
                <tbody>
                  {byCat.map(([cat, venda], i) => {
                    const label = CATEGORIA_LABELS[cat] || cat
                    const pctRede = totalVenda > 0 ? (venda / totalVenda * 100) : 0
                    const maxCat = byCat[0]?.[1] || 1
                    return (
                      <tr key={cat} className={i % 2 === 0 ? 'bg-surface' : 'bg-surface-container-low'}>
                        <td className="px-6 py-4 font-bold text-sm">{label}</td>
                        <td className="px-6 py-4">
                          <div className="w-32 h-2 bg-surface-container-highest rounded-full overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${(venda / maxCat * 100).toFixed(0)}%` }} />
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm font-bold text-right">{fmtM(venda)}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <span className="bg-primary/10 text-primary px-2 py-0.5 rounded text-xs font-bold">{pctRede.toFixed(1)}%</span>
                        </td>
                      </tr>
                    )
                  })}
                  {byCat.length === 0 && (
                    <tr><td colSpan={4} className="px-6 py-8 text-center text-secondary text-sm">Sem dados de categoria disponíveis</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
