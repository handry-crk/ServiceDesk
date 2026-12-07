import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, useApp, useAsync, fmtDT, WRITERS, LEAD } from '../lib.jsx'
import { Btn, Card, Empty, ErrorBox, Sheet, Skeleton, LevelBadge, Field, inputCls } from '../ui.jsx'
import { CaseCard, Combo, useNow, levelItemBadge } from '../components.jsx'

const PAGE = 10

/** items + render: kartu ditampilkan 10 dulu, sisanya lewat tombol "Tampilkan lagi". */
function Section({ title, count, children, tone, defaultOpen = true, hint, items, render, extra }) {
  const [open, setOpen] = useState(defaultOpen)
  const [n, setN] = useState(PAGE)
  return (
    <section className="mb-6">
      <button className="flex flex-wrap items-center gap-2 mb-3 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
        <h2 className="text-lg font-bold">{title}</h2>
        <span className={`min-w-[28px] h-7 px-2 rounded-full text-sm font-bold flex items-center justify-center ${tone || 'bg-white border border-line'}`}>{count}</span>
        <span className="text-mute text-sm">{open ? '▾ tutup' : '▸ buka'}</span>
        {hint && !open && <span className="text-sm text-mute basis-full">{hint}</span>}
      </button>
      {open && <div className="grid gap-3 md:grid-cols-2">
        {extra}
        {children}
        {items && items.slice(0, n).map(render)}
        {items && items.length > n && <div className="md:col-span-2"><Btn kind="ghost" className="w-full" onClick={() => setN(n + PAGE)}>Tampilkan {Math.min(PAGE, items.length - n)} lagi ({items.length - n} belum tampil)</Btn></div>}
      </div>}
    </section>
  )
}

export default function Inbox() {
  const { can, notify, masters } = useApp()
  const nav = useNavigate()
  const now = useNow()
  const [desk, setDesk] = useState('')
  const { data, loading, error, reload } = useAsync(() => api('/inbox', { params: { desk } }), [desk])
  const [triage, setTriage] = useState(null)
  const [sub, setSub] = useState('')
  const [bulk, setBulk] = useState(null)
  const writer = can(...WRITERS)
  const lead = can(...LEAD)
  const bulkCheck = async () => {
    try { setBulk(await api('/cases-close-stale', { method: 'POST', body: { dryRun: true } })) } catch (e) { notify(e.message, 'err') }
  }
  const bulkClose = async () => {
    try {
      const r = await api('/cases-close-stale', { method: 'POST', body: {} })
      setBulk(null); notify(`${r.closed.length} case ditutup (Closed)`); reload()
    } catch (e) { notify(e.message, 'err') }
  }

  const respond = async (c) => {
    try { await api(`/cases/${c.caseId}/respond`, { method: 'POST' }); notify(`${c.caseId} ditandai sudah dibalas`); reload() }
    catch (e) { notify(e.message, 'err') }
  }
  const csatAction = async (id, action, subJenis) => {
    try {
      const r = await api(`/csat/${id}/triage`, { method: 'POST', body: { action, subJenis } })
      setTriage(null); reload()
      if (r.caseId) { notify(`Case ${r.caseId} dibuat dari CSAT`, 'ok', { label: 'Buka', fn: () => nav('/case/' + r.caseId) }) }
    } catch (e) { notify(e.message, 'err') }
  }
  const reviewAction = async (r, action) => {
    try {
      if (action === 'case') {
        const x = await api(`/reviews/${r.id}/to-case`, { method: 'POST' })
        notify(`Case ${x.caseId} dibuat dari review`, 'ok', { label: 'Buka', fn: () => nav('/case/' + x.caseId) })
      } else await api(`/reviews/${r.id}`, { method: 'PATCH', body: { triage: 'tidak_perlu' } })
      reload()
    } catch (e) { notify(e.message, 'err') }
  }

  if (loading && !data) return <div className="space-y-3"><Skeleton /><Skeleton /><Skeleton /></div>
  if (error) return <ErrorBox error={error} />
  const openNow = data.open.filter((c) => !c.stale)
  const respNow = data.responded.filter((c) => !c.stale)
  const stale = [...data.open, ...data.responded].filter((c) => c.stale)
  const openAction = (c) => writer && <div className="flex gap-2">
    <Btn kind="ok" className="flex-1" onClick={() => respond(c)}>Sudah dibalas</Btn>
    <Btn kind="ghost" title="Sudah dibalas lebih awal, isi jam balasan sebenarnya" onClick={() => nav(`/case/${c.caseId}?aksi=respond`)}>Jam lain…</Btn>
  </div>
  const respAction = (c) => writer && <Btn kind="soft" className="w-full" onClick={() => nav(`/case/${c.caseId}?aksi=resolve`)}>Selesai (Resolved)…</Btn>
  const drafts = data.caseDrafts || []
  const subItems = (masters?.subJenis || []).map((s) => ({ value: s.name, label: s.name, sub: s.contoh, keywords: s.keywords, level: s.level }))
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div><h1 className="text-2xl font-extrabold">Inbox</h1><p className="text-sm text-mute">Diurutkan: Critical dulu, lalu yang paling dekat batas SLA.</p></div>
        {writer && <Link to="/catat"><Btn>+ Catat komplain</Btn></Link>}
      </div>

      <div className="flex flex-wrap gap-1 mb-4 bg-white border border-line rounded-xl p-1 w-fit">
        {[['Online', 'CS Online / Marketplace'], ['Offline', 'CS Offline'], ['all', 'Semua']].map(([k, l]) => (
          <button key={k} onClick={() => setDesk(k)} className={`px-3 min-h-[36px] rounded-lg text-sm font-semibold ${data.desk === k ? 'bg-brick text-white' : 'hover:bg-cream'}`}>
            {l}{k !== 'all' && data.openByDesk?.[k] ? <span className={`ml-1.5 text-xs px-1.5 rounded-full ${data.desk === k ? 'bg-white text-brick' : 'bg-brick text-white'}`}>{data.openByDesk[k]}</span> : null}
          </button>))}
      </div>
      {data.timeRequests > 0 && <Link to="/integritas"><div className="mb-4 rounded-xl border-2 border-warn bg-[#FBF1DC] p-3 text-sm font-semibold">{data.timeRequests} pengajuan jam dibalas menunggu persetujuan Anda →</div></Link>}
      <Section title="Belum dibalas" count={openNow.length} tone={openNow.length ? 'bg-brick text-white' : ''}
        items={openNow} render={(c) => <CaseCard key={c.caseId} c={c} now={now} action={openAction(c)} />}>
        {openNow.length === 0 && <Empty>Semua chat sudah dibalas. 👍</Empty>}
      </Section>

      <Section title="Menunggu penyelesaian" count={respNow.length}
        items={respNow} render={(c) => <CaseCard key={c.caseId} c={c} now={now} action={respAction(c)} />}>
        {respNow.length === 0 && <Empty>Tidak ada.</Empty>}
      </Section>

      {stale.length > 0 && <Section title="Tertunggak" count={stale.length} defaultOpen={false}
        hint={`Lewat SLA lebih dari ${data.staleDays || 7} hari. Selesaikan atau tutup supaya tidak menumpuk.`}
        items={stale} render={(c) => <CaseCard key={c.caseId} c={c} now={now} quiet action={c.status === 'Open' ? openAction(c) : respAction(c)} />}
        extra={<p className="md:col-span-2 text-sm text-mute">Case di sini sudah lewat SLA lebih dari {data.staleDays || 7} hari, jadi tidak lagi diberi tanda merah. Urutannya tetap: Critical dulu.</p>} />}

      <Section title="Menunggu konfirmasi customer" count={data.resolved.length + (data.resolvedOlder || 0)} defaultOpen={false}
        hint={data.resolvedOlder > 0 ? `${data.resolvedOlder} case sudah Resolved lebih dari 14 hari dan belum di-Closed.` : 'Sudah Resolved, menunggu customer konfirmasi.'}
        items={data.resolved} render={(c) => <CaseCard key={c.caseId} c={c} now={now}
          action={writer && <Btn kind="ghost" className="w-full" onClick={() => nav(`/case/${c.caseId}?aksi=close`)}>Closed (customer confirm)…</Btn>} />}
        extra={data.resolvedOlder > 0 && <div className="md:col-span-2 rounded-xl bg-cream p-3 text-sm flex flex-wrap items-center gap-3">
          <span className="flex-1 min-w-[220px]">{data.resolvedOlder} case Resolved lebih dari 14 hari belum di-Closed. <Link to="/case?status=Resolved" className="text-brick underline">Lihat di menu Case</Link></span>
          {lead && <Btn size="sm" kind="soft" onClick={bulkCheck}>Close semua yang &gt; 14 hari…</Btn>}
        </div>}>
        {data.resolved.length === 0 && <Empty>Tidak ada yang Resolved dalam 14 hari terakhir.</Empty>}
      </Section>

      <Section title="Draft dari CSAT & Review" count={drafts.length + data.csatDrafts.length + data.reviewDrafts.length}>
        {drafts.length + data.csatDrafts.length + data.reviewDrafts.length === 0 && <Empty>Tidak ada CSAT/review jelek yang menunggu.</Empty>}
        {drafts.map((c) => (
          <Card key={c.caseId} className="p-4">
            <div className="flex items-center gap-2 mb-1 text-sm"><span className="font-bold">{c.caseId}</span><span className="px-2 rounded-md bg-[#FBF1DC] text-[#7A5410] text-xs font-bold">Sub jenis belum dipilih</span></div>
            <div className="text-sm font-semibold">{c.outletName}</div>
            <div className="text-sm text-mute line-clamp-3">{c.ringkasan}</div>
            <div className="text-xs text-mute mt-1">{c.channel} · {fmtDT(c.waktuMasuk)}</div>
            {writer && <div className="mt-3"><Btn size="sm" onClick={() => nav(`/case/${c.caseId}?aksi=edit`)}>Pilih sub jenis</Btn></div>}
          </Card>
        ))}
        {data.csatDrafts.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex items-center gap-2 mb-1 text-sm"><span className="font-bold">CSAT</span>
              <span className="px-2 rounded-md bg-brick-soft text-brick text-xs font-bold">Rating {r.ratingKeseluruhan} · Pelayanan {r.puasPelayanan}</span>
              {r.beliLagi === 'Tidak' && <span className="text-xs text-brick font-semibold">Tidak mau beli lagi</span>}</div>
            <div className="text-sm font-semibold">{r.outletName || <span className="text-warn">Outlet belum cocok: “{r.outletText}”</span>}</div>
            <div className="text-sm text-mute line-clamp-3">{r.kritikSaran || '(tanpa komentar)'}</div>
            <div className="text-xs text-mute mt-1">{fmtDT(r.timestamp)}</div>
            {writer && <div className="flex gap-2 mt-3">
              {r.outletId ? <Btn size="sm" onClick={() => { setTriage(r); setSub('') }}>Jadikan case</Btn> : <Link to="/csat"><Btn size="sm" kind="soft">Cocokkan outlet</Btn></Link>}
              <Btn size="sm" kind="ghost" onClick={() => csatAction(r.id, 'tidak_perlu')}>Tidak perlu</Btn>
            </div>}
          </Card>
        ))}
        {data.reviewDrafts.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex items-center gap-2 mb-1 text-sm"><span className="font-bold">{r.platform}</span><span>★{r.rating}</span><LevelBadge level={r.level} /></div>
            <div className="text-sm font-semibold">{r.subJenis} · {r.outletName}</div>
            <div className="text-sm text-mute line-clamp-3">{r.review}</div>
            <div className="text-xs text-mute mt-1">{fmtDT(r.tanggal)} · {r.statusTindakLanjut}</div>
            {writer && <div className="flex gap-2 mt-3">
              <Btn size="sm" onClick={() => reviewAction(r, 'case')}>Jadikan case</Btn>
              <Btn size="sm" kind="ghost" onClick={() => reviewAction(r, 'skip')}>Tidak perlu</Btn>
            </div>}
          </Card>
        ))}
      </Section>

      <Sheet open={!!bulk} onClose={() => setBulk(null)} title="Close case lama sekaligus">
        {bulk && <div className="space-y-4 text-sm">
          <p><b>{bulk.closed.length} case</b> sudah Resolved lebih dari 14 hari tanpa kabar lanjutan dari customer. Semuanya akan diubah menjadi <b>Closed</b> dengan catatan "customer tidak follow-up ulang".</p>
          {bulk.skipped.length > 0 && <p className="rounded-xl bg-[#FBF1DC] p-3">{bulk.skipped.length} case Critical dilewati karena cost center final belum diisi: {bulk.skipped.join(', ')}.</p>}
          <p className="text-mute">Case yang sudah Closed masih bisa dibuka ulang satu per satu dari halaman case.</p>
          <div className="flex gap-2"><Btn className="flex-1" disabled={!bulk.closed.length} onClick={bulkClose}>Close {bulk.closed.length} case</Btn><Btn kind="ghost" onClick={() => setBulk(null)}>Batal</Btn></div>
        </div>}
      </Sheet>

      <Sheet open={!!triage} onClose={() => setTriage(null)} title="Jadikan case dari CSAT">
        {triage && <div className="space-y-4">
          <div className="text-sm bg-cream rounded-xl p-3">“{triage.kritikSaran || 'tanpa komentar'}” — {triage.outletName}</div>
          <Field label="Sub Jenis Komplain" required>
            <Combo items={subItems} value={sub} onChange={setSub} placeholder="Ketik: lama, kembalian, kasar…" renderBadge={levelItemBadge} />
          </Field>
          <Btn className="w-full" disabled={!sub} onClick={() => csatAction(triage.id, 'jadi_case', sub)}>Buat case</Btn>
        </div>}
      </Sheet>
    </div>
  )
}
