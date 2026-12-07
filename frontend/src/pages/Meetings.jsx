import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, useApp, useAsync, fmtD, fmtPeriod, presets, todayWIB, MEETING_EDITORS, LEAD } from '../lib.jsx'
import { Btn, Card, Empty, ErrorBox, Field, Sheet, Skeleton, PeriodPicker, inputCls, DateInput } from '../ui.jsx'

export default function Meetings() {
  const { can, notify } = useApp()
  const nav = useNavigate()
  const { data, loading, error, reload } = useAsync(() => api('/meetings'), [])
  const [del, setDel] = useState(null)
  const remove = async (m) => {
    try { await api('/meetings/' + m.id, { method: 'DELETE' }); notify('Meeting dihapus'); setDel(null); reload() } catch (e) { notify(e.message, 'err') }
  }
  const samePeriod = (m) => (data || []).filter((x) => x.periodStart === m.periodStart && x.periodEnd === m.periodEnd).length
  const lw = presets().find((p) => p.key === 'lastweek')
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ date: todayWIB(), periodStart: lw.from, periodEnd: lw.to, attendees: '' })
  const create = async () => {
    try { const m = await api('/meetings', { method: 'POST', body: f }); nav('/meeting/' + m.id) } catch (e) { notify(e.message, 'err') }
  }
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div><h1 className="text-2xl font-extrabold">Meeting Service Excellence</h1><p className="text-sm text-mute">Mode presentasi: headline, VoC Top 5, action tracker, insight untuk management.</p></div>
        {can(...MEETING_EDITORS) && <Btn onClick={() => setOpen(true)}>+ Buat meeting</Btn>}
      </div>
      <ErrorBox error={error} />
      {loading ? <Skeleton /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.length === 0 && <Empty>Belum ada meeting. Buat meeting pertama untuk periode minggu lalu.</Empty>}
          {data?.map((m) => (
            <Card key={m.id} className="p-4 hover:border-brick">
              <Link to={'/meeting/' + m.id} className="block">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="font-bold text-lg">{fmtPeriod(m.periodStart, m.periodEnd)}</div>
                  {m.locked ? <span className="text-xs px-2 py-0.5 rounded bg-[#DCEBDD] text-ok font-bold">Terkunci</span> : <span className="text-xs px-2 py-0.5 rounded bg-cream text-mute font-semibold">Draft</span>}
                  {samePeriod(m) > 1 && <span className="text-xs px-2 py-0.5 rounded bg-[#FBF1DC] text-[#7A5410] font-semibold">{samePeriod(m)} meeting untuk periode ini</span>}
                </div>
                <div className="text-sm text-mute">Meeting {fmtD(m.date)}{m.createdBy ? ` · dibuat ${m.createdBy}` : ''}{m.lockedBy ? ` · dikunci ${m.lockedBy}` : ''}</div>
              </Link>
              {can(...LEAD) && !m.locked && (del === m.id
                ? <div className="flex flex-wrap items-center gap-2 mt-3 text-sm"><span className="flex-1">Hapus meeting ini beserta insight dan keputusannya?</span><Btn size="sm" onClick={() => remove(m)}>Ya, hapus</Btn><Btn size="sm" kind="ghost" onClick={() => setDel(null)}>Batal</Btn></div>
                : <button className="text-xs text-mute underline mt-2" onClick={() => setDel(m.id)}>Hapus</button>)}
            </Card>
          ))}
        </div>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="Buat meeting">
        <div className="space-y-4">
          <Field label="Tanggal meeting"><DateInput type="date" className={inputCls} value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <Field label="Periode data"><PeriodPicker value={{ from: f.periodStart, to: f.periodEnd }} onChange={(v) => setF({ ...f, periodStart: v.from, periodEnd: v.to })} /></Field>
          <Field label="Peserta (opsional)"><input className={inputCls} value={f.attendees} onChange={(e) => setF({ ...f, attendees: e.target.value })} /></Field>
          <Btn className="w-full" onClick={create}>Buat & buka</Btn>
        </div>
      </Sheet>
    </div>
  )
}
