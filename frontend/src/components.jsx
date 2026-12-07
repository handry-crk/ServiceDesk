import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { fmtDT, fmtMin, fmtD, api, useApp, compressImage, toLocalInput } from './lib.jsx'
import { LevelBadge, StatusBadge, inputCls, Btn } from './ui.jsx'

export function useNow(ms = 30000) {
  const [n, setN] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setN(Date.now()), ms); return () => clearInterval(t) }, [ms])
  return n
}

export function SlaChip({ c, now, quiet }) {
  const age = (now - new Date(c.waktuMasuk).getTime()) / 60000
  // quiet: case tertunggak lama, tidak lagi diberi alarm merah
  const cls = (bad, warn) => `text-xs font-semibold px-2 py-0.5 rounded-md ${quiet ? 'bg-[#E9E5DF] text-mute' : bad ? 'bg-brick text-white' : warn ? 'bg-[#F6E6C6] text-[#7A5410]' : 'bg-[#E9E5DF]'}`
  if (c.status === 'Open') {
    const due = c.frtDueAt ? new Date(c.frtDueAt).getTime() : new Date(c.waktuMasuk).getTime() + (c.targetFrtMin || 5) * 6e4
    const over = now > due
    const closed = !over && due - now > (c.targetFrtMin || 5) * 6e4 + 6e4
    return <span className={cls(over, true)}>
      {over ? `Lewat target balas · ${fmtMin(age)} sejak masuk` : closed ? `CS libur/tutup · target balas ${fmtDT(c.frtDueAt)}` : `${fmtMin(age)} sejak masuk`}
    </span>
  }
  if (c.status === 'Responded' && c.targetResolutionMin) {
    const left = c.resolutionDueAt ? (new Date(c.resolutionDueAt).getTime() - now) / 6e4 : c.targetResolutionMin - age
    return <span className={cls(left < 0, left < 240)}>{left < 0 ? `Lewat SLA ${fmtMin(-left)}` : `Sisa ${fmtMin(left)}`}</span>
  }
  return null
}

export function CaseCard({ c, now, action, quiet }) {
  const issues = (c.dataIssues || []).filter((i) => !i.startsWith('Info:'))
  return (
    <div className={`bg-white rounded-2xl border p-4 ${c.level === 'Critical' ? 'border-brick border-l-4' : 'border-line'}`}>
      <Link to={`/case/${c.caseId}`} className="block">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          <span className="font-bold">{c.caseId}</span><LevelBadge level={c.level} /><StatusBadge status={c.status} />
          <SlaChip c={c} now={now} quiet={quiet} />
          {c.desk && <span className="text-[11px] px-1.5 py-0.5 rounded-md bg-cream text-mute font-semibold">{c.desk === 'Online' ? 'Online' : 'Offline'}</span>}
        </div>
        <div className="text-sm font-semibold">{c.subJenis || 'Sub jenis belum dipilih'} · {c.outletName}</div>
        <div className="text-sm text-mute line-clamp-2">{c.ringkasan}</div>
        <div className="text-xs text-mute mt-1">{c.channel} · {fmtDT(c.waktuMasuk)} · PJ {c.penanggungJawab}</div>
        {!c.dataOk && issues.length > 0 && <div className="text-xs text-warn font-semibold mt-1" title={issues.join('; ')}>⚠ Cek data: {issues[0]}{issues.length > 1 ? ` (+${issues.length - 1} lagi)` : ''}</div>}
      </Link>
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

/** Combobox dengan pencarian fuzzy sederhana. items: [{value,label,sub,badge,keywords}] */
export function Combo({ items, value, onChange, placeholder, recent = [], renderBadge }) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef()
  useEffect(() => {
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', h); return () => document.removeEventListener('mousedown', h)
  }, [])
  const sel = items.find((i) => i.value === value)
  const list = useMemo(() => {
    const t = q.trim().toLowerCase()
    if (!t) {
      const rec = recent.map((r) => items.find((i) => i.value === r)).filter(Boolean)
      return [...rec.map((r) => ({ ...r, recent: true })), ...items.filter((i) => !recent.includes(i.value))]
    }
    const words = t.split(/\s+/)
    return items
      .map((i) => {
        const hay = (i.label + ' ' + (i.keywords || '') + ' ' + (i.sub || '')).toLowerCase()
        const score = words.reduce((s, w) => {
          const st = w.replace(/^(ke|ber|ter|di)(?=.{4,})/, '').replace(/(nya|an)$/, '')   // kekurangan → kurang
          return s + (i.label.toLowerCase().includes(w) ? 2 : hay.includes(w) ? 1.5 : st.length >= 4 && hay.includes(st) ? 0.5 : -100)
        }, 0)
        return { ...i, score }
      })
      .filter((i) => i.score > 0).sort((a, b) => b.score - a.score)
  }, [q, items, recent])
  return (
    <div className="relative" ref={ref}>
      <input className={inputCls} placeholder={sel ? sel.label : placeholder} value={open ? q : sel ? sel.label : ''}
        onFocus={() => { setOpen(true); setQ('') }} onChange={(e) => { setQ(e.target.value); setOpen(true) }} />
      {open && (
        <div className="absolute z-30 mt-1 w-full max-h-72 overflow-y-auto bg-white border border-line rounded-xl shadow-lg">
          {list.length === 0 && <div className="p-3 text-sm text-mute">Tidak ketemu. Coba kata lain.</div>}
          {list.slice(0, 60).map((i) => (
            <button type="button" key={i.value} className={`w-full text-left px-3 py-2.5 hover:bg-cream border-b border-line/50 last:border-0 ${i.value === value ? 'bg-brick-soft' : ''}`}
              onClick={() => { onChange(i.value); setOpen(false); setQ('') }}>
              <div className="flex items-center gap-2"><span className="font-medium">{i.label}</span>{renderBadge?.(i)}{i.recent && <span className="text-[10px] text-mute">terakhir</span>}</div>
              {i.sub && <div className="text-xs text-mute">{i.sub}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export const levelItemBadge = (i) => <>{i.level ? <LevelBadge level={i.level} /> : null}{i.priority ? <span className="text-[10px] px-1.5 py-0.5 rounded bg-cream text-mute font-semibold">{i.priority}</span> : null}</>

export function PhotoPick({ value, onChange, label = 'Upload screenshot' }) {
  const { notify } = useApp()
  const ref = useRef()
  const [busy, setBusy] = useState(false)
  const pick = async (f) => {
    if (!f) return
    setBusy(true)
    try {
      const blob = await compressImage(f)
      const fd = new FormData(); fd.append('file', blob, 'bukti.jpg')
      const r = await api('/uploads', { method: 'POST', form: fd })
      onChange(r.url)
    } catch (e) { notify(e.message, 'err') } finally { setBusy(false) }
  }
  return (
    <div className="flex items-center gap-3">
      {value && <a href={value} target="_blank" rel="noreferrer"><img src={value} className="w-16 h-16 object-cover rounded-lg border border-line" alt="bukti" /></a>}
      <Btn kind="ghost" size="sm" type="button" disabled={busy} onClick={() => ref.current.click()}>{busy ? 'Mengunggah…' : value ? 'Ganti screenshot' : label}</Btn>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files[0])} />
    </div>
  )
}

export function KodeLookup({ onDone }) {
  const { notify, masters } = useApp()
  const [kode, setKode] = useState('')
  const [v, setV] = useState(null)
  const [err, setErr] = useState(null)
  const [outlet, setOutlet] = useState('')
  const cek = async () => {
    setErr(null); setV(null)
    try { const r = await api('/vouchers/lookup/' + encodeURIComponent(kode.trim().toUpperCase())); setV(r); setOutlet(r.case?.outletName || '') }
    catch (e) { setErr(e.message) }
  }
  const pakai = async () => {
    try { await api(`/vouchers/${v.kode}/status`, { method: 'POST', body: { status: 'Terpakai', outlet } }); notify(`${v.kode} ditandai terpakai / diterima`); setV(null); setKode(''); onDone?.() }
    catch (e) { notify(e.message, 'err') }
  }
  const expired = v?.kadaluarsa && v.kadaluarsa < new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className={inputCls + ' font-mono uppercase'} value={kode} onChange={(e) => setKode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && kode.trim() && cek()} placeholder="Ketik kode, mis. CMP-RP-2611-0007" />
        <Btn onClick={cek} disabled={!kode.trim()}>Cek</Btn>
      </div>
      {err && <div className="text-sm text-brick">{err}</div>}
      {v && <div className="rounded-xl border border-line p-3 text-sm space-y-1">
        <div className="flex flex-wrap items-center gap-2"><span className="font-mono font-bold text-base">{v.kode}</span>
          <span className={`text-xs px-2 py-0.5 rounded-md font-semibold ${v.status === 'Diterbitkan' ? 'bg-[#FBF1DC] text-[#7A5410]' : v.status === 'Terpakai' ? 'bg-[#E3F1E6] text-[#1F6B3A]' : 'bg-[#F3E1DF] text-brick'}`}>{v.status === 'Diterbitkan' ? 'Belum dipakai' : v.status}</span></div>
        <div><b>{v.label || v.jenis}</b>{v.nilai ? ` · Rp${Number(v.nilai).toLocaleString('id-ID')}` : ''}</div>
        {v.case && <div className="text-mute">Case <Link className="underline" to={'/case/' + v.case.caseId}>{v.case.caseId}</Link> · {v.case.outletName} · {v.case.subJenis}{v.case.customerName ? ` · ${v.case.customerName}` : ''}</div>}
        <div className="text-mute">Diterbitkan {fmtDT(v.tanggalDiterbitkan)} · {v.kadaluarsa ? <span className={expired ? 'text-brick font-semibold' : ''}>berlaku s/d {fmtD(v.kadaluarsa)}{expired ? ' (sudah lewat)' : ''}</span> : 'tanpa batas waktu'}</div>
        {v.status === 'Terpakai' && <div>Dipakai {fmtDT(v.tanggalDipakai)}{v.outletPemakaian ? ` di ${v.outletPemakaian}` : ''}{v.dipakaiOleh ? ` · dicatat ${v.dipakaiOleh}` : ''}</div>}
        {v.status === 'Diterbitkan' && !expired && <div className="flex flex-wrap gap-2 items-center pt-2">
          <select className={inputCls + ' !min-h-[40px] !w-auto max-w-[220px]'} value={outlet} onChange={(e) => setOutlet(e.target.value)}>
            <option value="">Outlet pemakaian…</option>{(masters?.outlets || []).map((o) => <option key={o.id}>{o.name}</option>)}</select>
          <Btn kind="ok" onClick={pakai}>Tandai terpakai / sudah diterima</Btn>
        </div>}
      </div>}
    </div>
  )
}

// Daftar sub jenis untuk Combo; outlet frozen → kategori frozen di urutan atas
export function subJenisItems(masters, frozen) {
  const all = (masters?.subJenis || []).filter((s) => s.active !== false && s.name !== 'Lainnya: Rasa / Porsi')
  const list = frozen ? [...all].sort((a, b) => (a.frozen ? a.frozenOrder ?? 0 : 99) - (b.frozen ? b.frozenOrder ?? 0 : 99)) : all
  return list.map((s) => ({ value: s.name, label: s.name, sub: `${s.jenis} · ${s.contoh || ''}`, keywords: (s.keywords || '') + ' ' + (s.jenis || ''), level: s.level, priority: s.priority }))
}

const PRIO_CLS = { Critical: 'bg-brick text-white', 'High/Critical': 'bg-brick text-white', High: 'bg-[#FBE3C8] text-[#8A4B00]', Medium: 'bg-[#E9E5DF] text-mute' }
export const PriorityBadge = ({ p }) => p ? <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold whitespace-nowrap ${PRIO_CLS[p] || 'bg-cream'}`}>Prioritas {p}</span> : null

export function FrozenSubChips({ masters, value, onChange }) {
  const list = (masters?.subJenis || []).filter((s) => s.frozen && s.active !== false).sort((a, b) => (a.frozenOrder ?? 0) - (b.frozenOrder ?? 0))
  if (!list.length) return null
  const groups = [...new Set(list.map((s) => s.jenis))]
  return (
    <div className="mb-2 rounded-xl border border-line bg-white p-3 space-y-2">
      {groups.map((g) => (
        <div key={g}><div className="text-xs text-mute font-semibold mb-1">{g}</div>
          <div className="flex flex-wrap gap-1.5">{list.filter((s) => s.jenis === g).map((s) => (
            <button type="button" key={s.name} title={s.contoh} onClick={() => onChange(s.name)}
              className={`px-2.5 min-h-[34px] rounded-lg border text-[13px] font-semibold ${value === s.name ? 'border-brick bg-brick text-white' : 'border-line bg-white hover:bg-cream'}`}>{s.name.replace(' (Frozen)', '')}</button>))}</div>
        </div>))}
    </div>
  )
}

// Sales channel = tempat customer membeli. Terisi otomatis; bisa diganti bila berbeda.
export function deriveSalesChannel(outlet, channel, reviewPlatform) {
  if (channel === 'Review Online' && reviewPlatform) return reviewPlatform
  if (outlet?.type === 'online_frozen') return /shopee/i.test(outlet.name) ? 'Shopee' : 'TikTok Tokopedia'
  return 'Outlet / Kios'
}
export function SalesChannelPick({ masters, auto, value, onChange }) {
  const list = masters?.salesChannels || []
  const cur = value || auto
  const groups = [...new Set(list.map((x) => x.group))]
  return (
    <div className="space-y-1.5">
      {groups.map((g) => (
        <div key={g} className="flex flex-wrap items-center gap-1.5"><span className="text-xs text-mute w-full sm:w-36">{g}</span>
          {list.filter((x) => x.group === g).map((x) => (
            <button type="button" key={x.name} onClick={() => onChange(x.name === auto ? '' : x.name)}
              className={`px-2.5 min-h-[34px] rounded-lg border text-[13px] font-semibold ${cur === x.name ? 'border-brick bg-brick text-white' : 'border-line bg-white hover:bg-cream'}`}>{x.name}</button>))}
        </div>))}
    </div>
  )
}

// Jam customer membeli di gerobak / kios (ditanyakan CS). Cukup isi jam; tanggal mengikuti hari komplain masuk.
export function OrderTimeInput({ masuk, value, onChange }) {
  const base = (masuk || toLocalInput()).slice(0, 10)
  const prevDay = new Date(new Date(base + 'T00:00:00Z').getTime() - 864e5).toISOString().slice(0, 10)
  const time = value ? value.slice(11, 16) : ''
  const yesterday = !!value && value.slice(0, 10) !== base
  const put = (t, y) => onChange(t ? `${y ? prevDay : base}T${t}` : '')
  const gap = value ? Math.round((new Date((masuk || toLocalInput()) + ':00+07:00') - new Date(value + ':00+07:00')) / 60000) : null
  const chip = (on) => `px-3 h-9 rounded-lg border text-sm font-semibold ${on ? 'border-brick bg-brick-soft text-brick' : 'border-line bg-white'}`
  return (
    <div>
      <div className="flex flex-wrap gap-2 items-center">
        <input type="time" className={inputCls + ' !w-auto !min-h-[40px]'} value={time} onChange={(e) => put(e.target.value, yesterday)} />
        <button type="button" className={chip(!yesterday)} onClick={() => put(time, false)}>Hari yang sama</button>
        <button type="button" className={chip(yesterday)} onClick={() => put(time, true)}>Kemarin</button>
        {value && <button type="button" className="text-xs text-brick underline" onClick={() => onChange('')}>Hapus</button>}
      </div>
      {value && (gap < 0 ? <div className="text-xs text-brick font-semibold mt-1">Jam beli tidak boleh setelah komplain masuk. Bila belinya kemarin, pilih "Kemarin".</div>
        : <div className="text-xs text-mute mt-1">Komplain masuk {fmtMin(gap)} setelah beli</div>)}
    </div>
  )
}

// Pilihan kompensasi sesuai level. Sub jenis tanpa level: semua pilihan digabung (label kembar disatukan),
// hanya Apologize yang tidak ditandai di luar standard.
export function kompOptions(masters, level) {
  const all = (masters?.kompensasi || []).filter((k) => !level || k.level === level || k.level === 'Semua')
  const seen = new Set()
  return all.filter((k) => { if (level) return true; if (seen.has(k.label)) return false; seen.add(k.label); return true })
    .map((k) => ({ ...k, outside: !k.standard || (!level && k.jenis !== 'Apologize') }))
    .sort((a, b) => (a.outside ? 1 : 0) - (b.outside ? 1 : 0))
}
export const KOMP_NO_LEVEL = 'Sub jenis ini belum punya level di standard (CRM.STD.001), jadi belum ada kompensasi bakunya. Pilih yang benar-benar diberikan ke customer; selain Apologize akan tercatat "di luar standard" untuk direview di meeting.'
