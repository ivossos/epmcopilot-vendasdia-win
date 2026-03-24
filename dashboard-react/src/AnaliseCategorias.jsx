import { useState, useEffect, useMemo } from 'react'

const CATEGORIA_LABELS = { 'N01_7384': 'Perecíveis', 'N01_7756': 'Mercearia', 'N01_4315': 'Posto Combustível' }
const CAT_COLORS = { 'N01_7384': '#a20513', 'N01_7756': '#4c616c', 'N01_4315': '#00557a' }

function fmtM(v) {
  if (Math.abs(v) >= 1e9) return 'R$ ' + (v / 1e9).toFixed(1).replace('.', ',') + ' B'
  if (Math.abs(v) >= 1e6) return 'R$ ' + (v / 1e6).toFixed(1).replace('.', ',') + ' M'
  if (Math.abs(v) >= 1e3) return 'R$ ' + (v / 1e3).toFixed(0).replace('.', ',') + ' k'
  return 'R$ ' + v.toFixed(0)
}
function fmtN(v) { return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(v) }

export default function AnaliseCategorias() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [selectedCat, setSelectedCat] = useState(null)

  useEffect(() => {
    Promise.allSettled([
      fetch('/data/historical_data.json').then(r => r.ok ? r.json() : null).catch(() => null),
      fetch('/data/current_data.json').then(r => r.ok ? r.json() : null).catch(() => null),
    ]).then(([h, c]) => {
      const all = [...(h.value?.records ?? []), ...(c.value?.records ?? [])]
      setRecords(all)
      setLoading(false)
    })
  }, [])

  const real = useMemo(() => records.filter(r => (r.scenario || 'Real/Trabalho') === 'Real/Trabalho'), [records])

  const cats = useMemo(() => {
    const s = new Set(real.map(r => r.categoria).filter(c => c && c !== 'Total Categoria' && c !== 'All Categoria'))
    return [...s].sort()
  }, [real])

  const activeCat = selectedCat || cats[0] || null

  const totalVenda = useMemo(() => {
    let recs = real.filter(r => r.account === 'Total Venda')
    if (recs.some(r => r.filial === 'All BU')) recs = recs.filter(r => r.filial === 'All BU')
    if (recs.some(r => r.categoria === 'Total Categoria')) recs = recs.filter(r => r.categoria === 'Total Categoria')
    return recs.reduce((s, r) => s + r.value, 0)
  }, [real])

  const vendaPorCat = useMemo(() => {
    const map = {}
    cats.forEach(cat => {
      let recs = real.filter(r => r.account === 'Total Venda' && r.categoria === cat)
      if (recs.some(r => r.filial === 'All BU')) recs = recs.filter(r => r.filial === 'All BU')
      map[cat] = recs.reduce((s, r) => s + r.value, 0)
    })
    return map
  }, [real, cats])

  const lucroPorCat = useMemo(() => {
    const map = {}
    cats.forEach(cat => {
      let recs = real.filter(r => r.account === 'Lucratividade Total' && r.categoria === cat)
      if (recs.some(r => r.filial === 'All BU')) recs = recs.filter(r => r.filial === 'All BU')
      map[cat] = recs.reduce((s, r) => s + r.value, 0)
    })
    return map
  }, [real, cats])

  const qtdPorCat = useMemo(() => {
    const map = {}
    cats.forEach(cat => {
      let recs = real.filter(r => r.account === 'Qtd Venda' && r.categoria === cat)
      if (recs.some(r => r.filial === 'All BU')) recs = recs.filter(r => r.filial === 'All BU')
      map[cat] = recs.reduce((s, r) => s + r.value, 0)
    })
    return map
  }, [real, cats])

  const activeVenda = activeCat ? (vendaPorCat[activeCat] || 0) : 0
  const activeLucro = activeCat ? (lucroPorCat[activeCat] || 0) : 0
  const activeMargem = activeVenda > 0 ? (activeLucro / activeVenda * 100).toFixed(1) : '—'
  const activePartic = totalVenda > 0 ? (activeVenda / totalVenda * 100).toFixed(1) : '—'
  const activeQtd = activeCat ? (qtdPorCat[activeCat] || 0) : 0

  const maxVenda = Math.max(...Object.values(vendaPorCat), 1)

  // Meses disponíveis para série temporal da categoria ativa
  const MONTH_ORDER = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  const serieAtiva = useMemo(() => {
    if (!activeCat) return []
    let recs = real.filter(r => r.account === 'Total Venda' && r.categoria === activeCat)
    if (recs.some(r => r.filial === 'All BU')) recs = recs.filter(r => r.filial === 'All BU')
    const map = {}
    recs.forEach(r => { const k = `${r.year}-${r.month}`; map[k] = (map[k] || 0) + r.value })
    return Object.entries(map).sort((a, b) => {
      const [ya, ma] = a[0].split('-'), [yb, mb] = b[0].split('-')
      return ya !== yb ? ya.localeCompare(yb) : MONTH_ORDER.indexOf(ma) - MONTH_ORDER.indexOf(mb)
    })
  }, [real, activeCat])

  const maxSerie = Math.max(...serieAtiva.map(([, v]) => v), 1)

  if (loading) return <div className="flex items-center justify-center h-64 text-secondary font-body">Carregando dados...</div>

  return (
    <div className="bg-surface text-on-surface min-h-screen font-body">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 px-8 py-6">
        <span className="text-[0.6875rem] font-bold uppercase tracking-widest text-secondary font-label mb-1 block">Análise Detalhada</span>
        <h1 className="text-3xl font-extrabold font-headline text-on-surface tracking-tight">Análise de Categoria</h1>
        <p className="mt-1 text-on-surface-variant text-sm">Desempenho por categoria — dados reais do cubo VendaDia.</p>
      </div>

      <div className="p-8 max-w-screen-2xl mx-auto space-y-8">
        {/* Seletor de Categoria */}
        <div className="flex gap-2 flex-wrap">
          {cats.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCat(cat)}
              className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${(activeCat === cat) ? 'bg-primary text-on-primary shadow-md' : 'bg-surface-container-high text-on-surface hover:bg-surface-dim'}`}
            >
              {CATEGORIA_LABELS[cat] || cat}
            </button>
          ))}
        </div>

        {/* KPI Cards da categoria ativa */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary-container shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-secondary mb-2">Venda Total</p>
            <h2 className="text-3xl font-extrabold font-headline">{fmtM(activeVenda)}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">{activeCat ? (CATEGORIA_LABELS[activeCat] || activeCat) : '—'}</p>
          </div>
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary-container shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-secondary mb-2">Margem de Contribuição</p>
            <h2 className="text-3xl font-extrabold font-headline">{activeMargem}%</h2>
            <p className="mt-2 text-sm text-on-surface-variant">Lucratividade / Venda</p>
          </div>
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary-container shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-secondary mb-2">Participação na Rede</p>
            <h2 className="text-3xl font-extrabold font-headline">{activePartic}%</h2>
            <p className="mt-2 text-sm text-on-surface-variant">% do Total Venda</p>
          </div>
          <div className="bg-surface-container-lowest p-6 border-l-4 border-primary-container shadow-sm">
            <p className="text-[0.6875rem] font-bold uppercase tracking-wider text-secondary mb-2">Qtd Vendida</p>
            <h2 className="text-3xl font-extrabold font-headline">{fmtN(activeQtd)}</h2>
            <p className="mt-2 text-sm text-on-surface-variant">unidades</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Desempenho por Departamento */}
          <div className="lg:col-span-2 bg-surface-container-low rounded-xl p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-headline font-bold text-xl">Desempenho por Departamento</h3>
              <span className="text-xs text-secondary uppercase tracking-wider">Total Venda</span>
            </div>
            <div className="space-y-6">
              {cats.map(cat => {
                const venda = vendaPorCat[cat] || 0
                const lucro = lucroPorCat[cat] || 0
                const margem = venda > 0 ? (lucro / venda * 100).toFixed(1) : '0.0'
                const label = CATEGORIA_LABELS[cat] || cat
                const barW = (venda / maxVenda * 100).toFixed(1)
                const color = CAT_COLORS[cat] || '#a20513'
                return (
                  <div key={cat}>
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-sm font-semibold">{label}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold">{fmtM(venda)}</span>
                        <span className="text-xs text-secondary">({margem}% Marg.)</span>
                      </div>
                    </div>
                    <div className="w-full h-3 bg-surface-container-highest rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-500" style={{ width: `${barW}%`, backgroundColor: color }} />
                    </div>
                    <div className="text-[10px] text-secondary mt-1">{totalVenda > 0 ? (venda / totalVenda * 100).toFixed(1) : 0}% da rede</div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Matriz de Margem */}
          <div className="bg-primary rounded-xl p-8 text-on-primary shadow-sm flex flex-col justify-between">
            <div>
              <h3 className="font-headline font-bold text-xl mb-6">Matriz de Margem</h3>
              <div className="space-y-6">
                <div>
                  <p className="text-[0.6875rem] uppercase tracking-widest opacity-80 mb-1">Lucro Bruto Médio</p>
                  <p className="text-4xl font-extrabold">{activeMargem}%</p>
                  <p className="text-xs opacity-80 mt-1">{activeCat ? (CATEGORIA_LABELS[activeCat] || activeCat) : 'Categoria'}</p>
                </div>
                <div className="border-t border-on-primary/20 pt-4">
                  <p className="text-[0.6875rem] uppercase tracking-widest opacity-80 mb-1">Lucratividade Total</p>
                  <p className="text-2xl font-bold">{fmtM(activeLucro)}</p>
                </div>
              </div>
            </div>
            <div className="mt-8 bg-on-primary/10 rounded-lg p-4">
              <p className="text-sm font-bold mb-1">Comparativo Categorias</p>
              {cats.map(cat => {
                const v = vendaPorCat[cat] || 0
                const l = lucroPorCat[cat] || 0
                const m = v > 0 ? (l / v * 100).toFixed(1) : '0.0'
                return (
                  <div key={cat} className="flex justify-between text-xs mt-1 opacity-90">
                    <span>{CATEGORIA_LABELS[cat] || cat}</span>
                    <span className="font-bold">{m}%</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        {/* Evolução Mensal */}
        {serieAtiva.length > 0 && (
          <div className="bg-surface-container-lowest rounded-xl p-8 shadow-sm">
            <h3 className="font-headline font-bold text-xl mb-6">
              Evolução Mensal — {activeCat ? (CATEGORIA_LABELS[activeCat] || activeCat) : ''}
            </h3>
            <div className="flex items-end gap-2 h-40">
              {serieAtiva.map(([k, v]) => {
                const [year, month] = k.split('-')
                const h = Math.max((v / maxSerie * 100), 4)
                return (
                  <div key={k} className="flex-1 flex flex-col items-center gap-1 group">
                    <span className="text-[9px] text-secondary opacity-0 group-hover:opacity-100 transition-opacity">{fmtM(v)}</span>
                    <div
                      className="w-full bg-primary rounded-t-sm transition-all duration-300 hover:opacity-80"
                      style={{ height: `${h}%` }}
                      title={`${month}/${year}: ${fmtM(v)}`}
                    />
                    <span className="text-[9px] text-secondary">{month.slice(0,3)}</span>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
