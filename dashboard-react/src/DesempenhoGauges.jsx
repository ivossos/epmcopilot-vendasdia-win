import { useState, useEffect, useMemo } from 'react'
import D3GaugeChart from './charts/D3GaugeChart'

// Store type from code prefix
function storeType(filial) {
  if (filial.startsWith('SVG')) return 'SVG'
  if (filial.startsWith('PLT')) return 'PLT'
  if (filial.startsWith('PRT')) return 'PRT'
  if (filial.startsWith('CDS') || filial.startsWith('CDM')) return 'CDS'
  if (filial.startsWith('ADM')) return 'ADM'
  if (filial.startsWith('APS')) return 'APS'
  return null
}

// Mesmas = SVG 1-54, Novas = SVG 55+
function mesmasNovas(filial) {
  const m = filial.match(/^SVG(\d{4})/)
  if (!m) return null
  return parseInt(m[1], 10) <= 54 ? 'Total Mesmas' : 'Total Novas'
}

// City from filial (e.g. "SVG0001 - SERTAOZINHO" → "Sertãozinho")
function cityName(filial) {
  const parts = filial.split(' - ')
  if (parts.length < 2) return filial
  const c = parts.slice(1).join(' - ')
  return c
    .replace('RIBEIRAO PRETO', 'Ribeirão Preto')
    .replace('SERTAOZINHO', 'Sertãozinho')
    .replace('ARARAQUARA', 'Araraquara')
    .replace('PIRACICABA', 'Piracicaba')
    .replace('JABOTICABAL', 'Jaboticabal')
    .replace('HORTOLANDIA', 'Hortolândia')
    .replace('INDAIATUBA', 'Indaiatuba')
    .replace('CAMPINAS', 'Campinas')
    .replace('SUMARE', 'Sumaré')
    .replace('ARARAS', 'Araras')
    .replace('AMERICANA', 'Americana')
    .replace('LIMEIRA', 'Limeira')
    .replace('FRANCA', 'Franca')
    .replace('BEBEDOURO', 'Bebedouro')
    .replace('BARRETOS', 'Barretos')
    .replace('RIO CLARO', 'Rio Claro')
    .replace('MONTE ALTO', 'Monte Alto')
    .replace('MATAO', 'Matão')
    .replace('MOGI GUACU', 'Mogi Guaçu')
    .replace('SAO CARLOS', 'São Carlos')
    .replace('JARDINOPOLIS', 'Jardinópolis')
    .replace('CORDEIROPOLIS', 'Cordeirópolis')
    .replace("SANTA BARBARA D'OESTE", "Santa Bárbara d'Oeste")
    .replace('LEME', 'Leme')
    .split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
}

const CITY_REGION = {
  'SERTAOZINHO': 'Ribeirão Preto e Região', 'RIBEIRAO PRETO': 'Ribeirão Preto e Região',
  'JARDINOPOLIS': 'Ribeirão Preto e Região', 'BEBEDOURO': 'Ribeirão Preto e Região',
  'MONTE ALTO': 'Ribeirão Preto e Região', 'MATAO': 'Ribeirão Preto e Região',
  'JABOTICABAL': 'Ribeirão Preto e Região', 'BARRETOS': 'Franca e Região',
  'FRANCA': 'Franca e Região', 'ARARAQUARA': 'São Carlos / Araraquara',
  'SAO CARLOS': 'São Carlos / Araraquara', 'CAMPINAS': 'Campinas e Região',
  'SUMARE': 'Campinas e Região', 'HORTOLANDIA': 'Campinas e Região',
  'AMERICANA': 'Campinas e Região', 'INDAIATUBA': 'Campinas e Região',
  'PIRACICABA': 'Campinas e Região', 'LIMEIRA': 'Campinas e Região',
  'ARARAS': 'Campinas e Região', 'RIO CLARO': 'Campinas e Região',
  'LEME': 'Campinas e Região', 'MOGI GUACU': 'Campinas e Região',
  'CORDEIROPOLIS': 'Campinas e Região',
}

function storeRegion(filial) {
  const parts = filial.split(' - ')
  const c = parts.length > 1 ? parts.slice(1).join(' - ') : null
  return c ? (CITY_REGION[c] ?? 'Outras') : 'Outras'
}

// VISÃO: como agrupar os dados (por região, cidade, etc.) — Mesmas/Novas NÃO é visão, é filtro
const VIEW_MODES = [
  { key: 'regiao', label: 'Por Região' },
  { key: 'cidade', label: 'Por Cidade' },
  { key: 'filial', label: 'Por Filial' },
  { key: 'canal', label: 'Por Canal' },
  { key: 'categoria', label: 'Por Categoria' },
]

// MESMAS / NOVAS: filtro separado (não é visão)
const MESMAS_NOVAS_FILTER = [
  { key: 'mesmas', label: 'Mesmas Lojas' },
  { key: 'novas', label: 'Novas Lojas' },
  { key: 'total', label: 'Total Lojas' },
]

// PERÍODO: diário ou acumulado
const PERIODO_OPTIONS = [
  { key: 'diario', label: 'Diário' },
  { key: 'acumulado', label: 'Acumulado' },
]

// Filtros adicionais: % atingimento e % crescimento (separados de Período)
const METRICA_FILTER = [
  { key: 'atingimento', label: '% Atingimento' },
  { key: 'crescimento', label: '% Crescimento' },
]

const SECTION_DEFS = [
  { key: 'vendas', label: 'Desempenho de Vendas', color: '#c41e3a', valueKey: 'venda', targetKey: 'cota_mes', budgetKey: 'cota_mes', aaKey: 'venda_aa', title: 'VENDA LÍQUIDA (R$)', unit: 'R$' },
  { key: 'margem', label: 'Desempenho de Margem', color: '#0ea5e9', valueKey: 'margem_real', targetKey: 'margem_obj', budgetKey: 'margem_obj', aaKey: 'margem_aa', title: 'MARGEM REAL (%)', unit: '%', isPct: true },
  { key: 'estoque', label: 'Desempenho de Estoque', color: '#8b5cf6', valueKey: 'cobertura_proj', targetKey: 'cobertura_obj', budgetKey: 'cobertura_obj', aaKey: null, title: 'COBERTURA (dias)', unit: 'dias' },
  { key: 'perdas', label: '% Perdas', color: '#dc2626', valueKey: 'pct_perda_proj', targetKey: 'pct_perda_obj', budgetKey: 'pct_perda_obj', aaKey: null, title: '% PERDA', unit: '%', isPct: true, inverse: true },
  { key: 'fluxo', label: 'Fluxo & Ticket', color: '#22c55e', valueKey: 'fluxo_atual', targetKey: 'fluxo_aa', budgetKey: null, aaKey: 'fluxo_aa', title: 'FLUXO', unit: '' },
]

const GAUGE_GROUPS = [
  { key: 'SVG', label: 'SVG', filter: (r) => storeType(r.filial) === 'SVG' },
  { key: 'PLT', label: 'PLT', filter: (r) => storeType(r.filial) === 'PLT' },
  { key: 'PRT', label: 'PRT', filter: (r) => storeType(r.filial) === 'PRT' },
  { key: 'CDS', label: 'CDS', filter: (r) => storeType(r.filial) === 'CDS' },
  { key: 'Todos', label: 'Todos', filter: () => true },
]

function sumGroup(rows, fields) {
  const out = {}
  for (const f of fields) {
    const vals = rows.map(r => r[f]).filter(v => v != null)
    if (!vals.length) { out[f] = null; continue }
    if (f.includes('margem') || f.includes('pct_') || f.includes('cobertura')) {
      out[f] = vals.reduce((a, b) => a + b, 0) / vals.length
    } else {
      out[f] = vals.reduce((a, b) => a + b, 0)
    }
  }
  return out
}

const ALL_FIELDS = ['cota_mes', 'cota', 'venda', 'pct_ating_venda', 'venda_aa', 'margem_obj', 'margem_real', 'pct_ating_margem', 'cobertura_obj', 'cobertura_proj', 'pct_perda_obj', 'pct_perda_proj', 'fluxo_atual', 'fluxo_aa']

export default function DesempenhoGauges() {
  const [raw, setRaw] = useState(null)
  const [err, setErr] = useState(null)
  const [viewMode, setViewMode] = useState('regiao')
  const [periodoView, setPeriodoView] = useState('diario')
  const [mesmasNovasFilter, setMesmasNovasFilter] = useState('total')
  const [metricaFilter, setMetricaFilter] = useState(null)
  const [section, setSection] = useState('vendas')
  const [diaInicio, setDiaInicio] = useState(1)
  const [diaFim, setDiaFim] = useState(28)

  useEffect(() => {
    fetch('/data/acompanhamento_diario.json')
      .then(r => r.ok ? r.json() : Promise.reject(`HTTP ${r.status}`))
      .then(setRaw)
      .catch(e => setErr(String(e)))
  }, [])

  const allRows = useMemo(() => {
    if (!raw?.rows) return []
    return raw.rows.filter(r => storeType(r.filial) !== null)
  }, [raw])

  // Filtro MESMAS / NOVAS: aplica aos dados
  const filteredByMesmasNovas = useMemo(() => {
    if (mesmasNovasFilter === 'mesmas') {
      return allRows.filter(r => mesmasNovas(r.filial) === 'Total Mesmas' || (storeType(r.filial) !== 'SVG' && ['PLT', 'PRT', 'CDS'].includes(storeType(r.filial))))
    }
    if (mesmasNovasFilter === 'novas') {
      return allRows.filter(r => mesmasNovas(r.filial) === 'Total Novas')
    }
    return allRows
  }, [allRows, mesmasNovasFilter])

  // Filtros % Atingimento e % Crescimento (separados)
  const rows = useMemo(() => {
    let r = filteredByMesmasNovas
    if (metricaFilter === 'atingimento') {
      r = r.filter(x => (x.pct_ating_venda ?? 0) >= 0.9)
    }
    if (metricaFilter === 'crescimento') {
      r = r.filter(x => (x.pct_var_venda_aa ?? 0) >= 0)
    }
    return r
  }, [filteredByMesmasNovas, metricaFilter])

  // Sections for other view modes: [{ header, gauges: [{ key, label, ...fields }] }]
  const viewSections = useMemo(() => {
    if (!rows.length) return []

    if (viewMode === 'regiao') {
      const byReg = {}
      rows.forEach(r => {
        const reg = storeRegion(r.filial)
        if (!byReg[reg]) byReg[reg] = []
        byReg[reg].push(r)
      })
      return Object.entries(byReg)
        .sort((a, b) => (b[1].reduce((s, x) => s + (x.venda || 0), 0)) - (a[1].reduce((s, x) => s + (x.venda || 0), 0)))
        .map(([header, r]) => ({
          header,
          gauges: [
            { key: 'SVG', label: 'SVG', ...sumGroup(r.filter(x => storeType(x.filial) === 'SVG'), ALL_FIELDS) },
            { key: 'PLT', label: 'PLT', ...sumGroup(r.filter(x => storeType(x.filial) === 'PLT'), ALL_FIELDS) },
            { key: 'PRT', label: 'PRT', ...sumGroup(r.filter(x => storeType(x.filial) === 'PRT'), ALL_FIELDS) },
            { key: 'CDS', label: 'CDS', ...sumGroup(r.filter(x => storeType(x.filial) === 'CDS'), ALL_FIELDS) },
            { key: 'Todos', label: 'Todos', ...sumGroup(r, ALL_FIELDS) },
          ],
        }))
    }

    if (viewMode === 'cidade') {
      const byCity = {}
      rows.forEach(r => {
        const city = cityName(r.filial)
        if (!byCity[city]) byCity[city] = []
        byCity[city].push(r)
      })
      return Object.entries(byCity)
        .filter(([, r]) => r.reduce((s, x) => s + (x.venda || 0), 0) > 0)
        .sort((a, b) => (b[1].reduce((s, x) => s + (x.venda || 0), 0)) - (a[1].reduce((s, x) => s + (x.venda || 0), 0)))
        .slice(0, 8)
        .map(([header, r]) => ({
          header,
          gauges: [
            { key: 'SVG', label: 'SVG', ...sumGroup(r.filter(x => storeType(x.filial) === 'SVG'), ALL_FIELDS) },
            { key: 'PLT', label: 'PLT', ...sumGroup(r.filter(x => storeType(x.filial) === 'PLT'), ALL_FIELDS) },
            { key: 'PRT', label: 'PRT', ...sumGroup(r.filter(x => storeType(x.filial) === 'PRT'), ALL_FIELDS) },
            { key: 'CDS', label: 'CDS', ...sumGroup(r.filter(x => storeType(x.filial) === 'CDS'), ALL_FIELDS) },
            { key: 'Todos', label: 'Todos', ...sumGroup(r, ALL_FIELDS) },
          ],
        }))
    }

    if (viewMode === 'filial') {
      const TOP_N = 5
      return GAUGE_GROUPS.filter(g => g.key !== 'Todos').map(grp => {
        const r = rows.filter(grp.filter).sort((a, b) => (b.venda || 0) - (a.venda || 0)).slice(0, TOP_N)
        return {
          header: grp.label,
          gauges: r.map(x => ({
            key: x.filial.split(' - ')[0],
            label: x.filial.split(' - ')[0],
            ...x,
          })),
        }
      }).filter(s => s.gauges.length > 0)
    }

    if (viewMode === 'canal' && raw?.por_canal?.length) {
      let items = raw.por_canal.filter(r => (r.venda || 0) > 0 && r.canal !== 'Total Canal')
      if (metricaFilter === 'atingimento') items = items.filter(r => (r.pct_ating_venda ?? 0) >= 0.9)
      if (metricaFilter === 'crescimento') items = items.filter(r => (r.pct_var_venda_aa ?? 0) >= 0)
      return [{
        header: 'Por Canal',
        gauges: items.map(r => ({ key: r.canal, label: r.label || r.canal, ...r })),
      }]
    }

    if (viewMode === 'categoria' && raw?.por_categoria?.length) {
      let items = raw.por_categoria.filter(r => (r.venda || 0) > 0 && r.categoria !== 'Total Categoria')
      if (metricaFilter === 'atingimento') items = items.filter(r => (r.pct_ating_venda ?? 0) >= 0.9)
      if (metricaFilter === 'crescimento') items = items.filter(r => (r.pct_var_venda_aa ?? 0) >= 0)
      return [{
        header: 'Por Categoria',
        gauges: items.map(r => ({ key: r.categoria || r.col, label: r.label || r.categoria || r.col, ...r })),
      }]
    }

    return []
  }, [rows, viewMode, raw, metricaFilter])

  const def = SECTION_DEFS.find(s => s.key === section) || SECTION_DEFS[0]
  const valueKey = def.valueKey
  const targetKey = def.targetKey

  if (err) {
    return (
      <div style={S.empty}>
        <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⚠️</div>
        <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Dados não encontrados</p>
        <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
          Execute: <code style={S.code}>python3 scripts/parse_acompanhamento_diario.py</code>
        </p>
      </div>
    )
  }

  if (!raw) {
    return (
      <div style={S.empty}>
        <div style={S.spinner} />Carregando…
      </div>
    )
  }

  const ref = raw.reference

  function GaugeCard({ data }) {
    const value = data[def.valueKey]
    const target = data[def.targetKey]
    const budget = def.budgetKey ? data[def.budgetKey] : null
    const lastYear = def.aaKey ? data[def.aaKey] : null

    return (
      <div style={S.gaugeCard}>
        <D3GaugeChart
          value={value}
          target={target || 1}
          budget={budget}
          lastYear={lastYear}
          unit={def.unit}
          title={def.title}
          isPct={def.isPct}
          inverse={def.inverse}
        />
        <button style={{ ...S.regionBtn, background: def.color }}>{data.label}</button>
      </div>
    )
  }

  return (
    <div style={{ fontFamily: 'inherit' }}>
      <div style={S.header}>
        <div>
          <span style={S.headerTitle}>Desempenho por Gauges</span>
          {(mesmasNovasFilter !== 'total' || metricaFilter) && (
            <span style={S.filterActiveBadge}>
              {mesmasNovasFilter !== 'total' && MESMAS_NOVAS_FILTER.find(f => f.key === mesmasNovasFilter)?.label}
              {mesmasNovasFilter !== 'total' && metricaFilter && ' · '}
              {metricaFilter === 'atingimento' && '% Ating. ≥ 90%'}
              {metricaFilter === 'crescimento' && '% Crescimento ≥ 0'}
            </span>
          )}
        </div>
        <span style={S.headerBadge}>{ref?.month} {ref?.year}</span>
      </div>

      {/* 3 caixas de filtro no topo (mesmo tamanho) */}
      <div style={S.filterBar}>
        <div style={S.filterBox}>
          <div style={S.filterBoxLabel}>VISÃO</div>
          <div style={S.filterBoxBtns}>
            {VIEW_MODES.map(t => (
              <button
                key={t.key}
                style={{ ...S.filterBtn, ...(viewMode === t.key ? S.filterBtnActive : {}) }}
                onClick={() => setViewMode(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div style={S.filterBox}>
          <div style={S.filterBoxLabel}>PERÍODO</div>
          <div style={S.filterBoxBtns}>
            {PERIODO_OPTIONS.map(t => (
              <button
                key={t.key}
                style={{ ...S.filterBtn, ...(periodoView === t.key ? S.filterBtnActive : {}) }}
                onClick={() => setPeriodoView(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div style={S.dateRangeRow}>
            <label style={S.dateRangeLabel}>Dias:</label>
            <input type="number" min={1} max={31} value={diaInicio} onChange={e => setDiaInicio(Number(e.target.value) || 1)} style={S.dateInput} />
            <span>–</span>
            <input type="number" min={1} max={31} value={diaFim} onChange={e => setDiaFim(Number(e.target.value) || 28)} style={S.dateInput} />
          </div>
        </div>
        <div style={S.filterBox}>
          <div style={S.filterBoxLabel}>MESMAS / NOVAS</div>
          <div style={S.filterBoxBtns}>
            {MESMAS_NOVAS_FILTER.map(t => (
              <button
                key={t.key}
                style={{ ...S.filterBtn, ...(mesmasNovasFilter === t.key ? S.filterBtnActive : {}) }}
                onClick={() => setMesmasNovasFilter(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        <div style={S.filterBox}>
          <div style={S.filterBoxLabel}>FILTROS</div>
          <div style={S.filterBoxBtns}>
            {METRICA_FILTER.map(t => (
              <button
                key={t.key}
                style={{ ...S.filterBtn, ...(metricaFilter === t.key ? S.filterBtnActive : {}) }}
                onClick={() => setMetricaFilter(prev => prev === t.key ? null : t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <main style={S.main}>
        <div style={S.topMenu}>
          {SECTION_DEFS.map(s => (
            <button
              key={s.key}
              style={{
                ...S.topMenuBtn,
                background: section === s.key ? s.color : '#f8fafc',
                borderColor: section === s.key ? s.color : '#e2e8f0',
                color: section === s.key ? '#fff' : '#64748b',
              }}
              onClick={() => setSection(s.key)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {viewSections.map((sec, i) => (
          <div key={i} style={S.section}>
            <div style={S.sectionHeader}>{sec.header}</div>
            <div style={{ ...S.gaugesRow, gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))' }}>
              {sec.gauges.map(d => (
                <GaugeCard key={d.key} data={d} />
              ))}
            </div>
          </div>
        ))}

        {viewSections.length === 0 && (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8', fontSize: '0.9rem' }}>
            {viewMode === 'canal' || viewMode === 'categoria'
              ? `Dados por ${viewMode === 'canal' ? 'canal' : 'categoria'} não disponíveis. Gere com --por-canal ou --por-categoria.`
              : 'Sem dados para esta visão.'}
          </div>
        )}
      </main>

      <div style={S.footer}>
        Fonte: EPBCS VendaDia · {ref?.month} {ref?.year} · Cenário: {ref?.scenario}
      </div>
    </div>
  )
}

const S = {
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    padding: '4rem 2rem', color: '#334155', textAlign: 'center',
  },
  code: {
    background: '#1e293b', color: '#a5f3fc', padding: '0.6rem 1.2rem', borderRadius: 8,
    fontFamily: 'monospace', fontSize: '0.9rem', display: 'block',
  },
  spinner: {
    width: 28, height: 28, borderRadius: '50%', border: '3px solid #e2e8f0',
    borderTopColor: '#c41e3a', marginBottom: '0.75rem',
  },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    marginBottom: '1rem', paddingBottom: '0.75rem', borderBottom: '1px solid #e2e8f0',
  },
  headerTitle: { fontSize: '1rem', fontWeight: 700, color: '#1e293b' },
  filterActiveBadge: {
    marginLeft: '0.75rem', fontSize: '0.78rem', color: '#64748b',
    background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: 4,
  },
  headerBadge: {
    background: '#f1f5f9', color: '#64748b', padding: '0.25rem 0.65rem',
    borderRadius: 6, fontSize: '0.8rem', fontWeight: 600,
  },
  filterBar: {
    display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem',
    marginBottom: '1.5rem', alignItems: 'stretch',
  },
  filterBox: {
    background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
    padding: '0.85rem 1rem', boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
    display: 'flex', flexDirection: 'column', gap: '0.5rem', minHeight: 100, boxSizing: 'border-box',
  },
  filterBoxLabel: {
    fontSize: '0.7rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase',
    letterSpacing: '0.06em',
  },
  filterBoxBtns: { display: 'flex', flexWrap: 'wrap', gap: '0.35rem' },
  filterBtn: {
    padding: '0.35rem 0.7rem', border: '1px solid #e2e8f0', borderRadius: 6,
    background: '#f8fafc', color: '#64748b', fontFamily: 'inherit',
    fontSize: '0.78rem', cursor: 'pointer', fontWeight: 500,
  },
  filterBtnActive: {
    background: '#0ea5e9', borderColor: '#0ea5e9', color: '#fff',
  },
  dateRangeRow: {
    display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.25rem',
  },
  dateRangeLabel: { fontSize: '0.75rem', color: '#64748b' },
  dateInput: {
    width: 48, padding: '0.25rem 0.4rem', border: '1px solid #e2e8f0',
    borderRadius: 4, fontFamily: 'inherit', fontSize: '0.8rem',
  },
  main: { flex: 1, display: 'flex', flexDirection: 'column', gap: '1rem' },
  topMenu: {
    display: 'flex', gap: '0.4rem', flexWrap: 'wrap',
  },
  topMenuBtn: {
    padding: '0.4rem 0.9rem', border: '1px solid', borderRadius: 20,
    fontFamily: 'inherit', fontSize: '0.8rem', cursor: 'pointer', fontWeight: 500,
  },
  section: {
    background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10,
    padding: '1rem', boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
  },
  sectionHeader: {
    background: 'rgba(134, 239, 172, 0.5)', color: '#166534', fontWeight: 700,
    fontSize: '0.85rem', padding: '0.5rem 0.75rem', borderRadius: 8,
    marginBottom: '1rem', letterSpacing: '0.03em',
  },
  gaugesRow: {
    display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '1rem',
  },
  gaugeCard: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
    padding: '0.75rem', background: '#fafafa', borderRadius: 8, border: '1px solid #f1f5f9',
  },
  regionBtn: {
    padding: '0.25rem 0.6rem', borderRadius: 6, color: '#fff', fontSize: '0.72rem',
    fontWeight: 600, border: 'none', cursor: 'default',
  },
  footer: {
    fontSize: '0.72rem', color: '#94a3b8', padding: '0.75rem 0', marginTop: '1rem',
    borderTop: '1px solid #e2e8f0',
  },
}
