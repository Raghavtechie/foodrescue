import { useState } from 'react'
import { cx } from '../lib/format'

// Single-series bar charts in plain HTML/CSS (no chart library, nothing heavy to load).
// One hue (brand) for magnitude; 4px rounded data ends; 2px gaps between bars; recessive grid;
// a hover/focus tooltip on every bar; and a table view so no value depends on seeing the bars.

export type BarDatum = { key: string; label: string; value: number; display: string; detail?: string }

function Tooltip({ d }: { d: BarDatum }) {
  return (
    <span role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden -translate-x-1/2 rounded-lg bg-ink px-2.5 py-1.5 text-xs whitespace-nowrap text-white shadow-lift group-hover:block group-focus-visible:block">
      <span className="font-semibold">{d.label}</span>: {d.display}
      {d.detail && <span className="block text-white/75">{d.detail}</span>}
    </span>
  )
}

function TableView({ data, labelHead, valueHead }: { data: BarDatum[]; labelHead: string; valueHead: string }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b border-line text-left text-muted"><th className="py-2 font-medium">{labelHead}</th><th className="py-2 text-right font-medium">{valueHead}</th></tr></thead>
      <tbody>
        {data.map((d) => (
          <tr key={d.key} className="border-b border-line/60">
            <td className="py-2">{d.label}{d.detail && <span className="block text-xs text-muted">{d.detail}</span>}</td>
            <td className="py-2 text-right tabular-nums">{d.display}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ViewSwitch({ table, setTable, chartLabel, tableLabel }: { table: boolean; setTable: (v: boolean) => void; chartLabel: string; tableLabel: string }) {
  return (
    <div className="inline-flex rounded-full bg-canvas p-0.5 text-xs font-medium ring-1 ring-line">
      {[false, true].map((v) => (
        <button key={String(v)} type="button" aria-pressed={table === v} onClick={() => setTable(v)}
          className={cx('rounded-full px-2.5 py-1', table === v ? 'bg-white text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          {v ? tableLabel : chartLabel}
        </button>
      ))}
    </div>
  )
}

type ChartProps = {
  title: string
  data: BarDatum[]
  labelHead: string
  valueHead: string
  chartLabel?: string
  tableLabel?: string
  empty?: string
}

/** Horizontal bars, for categories (labels read easily, values sit at the bar end). */
export function HBarChart({ title, data, labelHead, valueHead, chartLabel = 'Chart', tableLabel = 'Table', empty }: ChartProps) {
  const [table, setTable] = useState(false)
  const max = Math.max(0, ...data.map((d) => d.value))
  return (
    <figure>
      <figcaption className="mb-4 flex items-center justify-between gap-3">
        <span className="font-semibold">{title}</span>
        <ViewSwitch table={table} setTable={setTable} chartLabel={chartLabel} tableLabel={tableLabel} />
      </figcaption>
      {data.length === 0 || max === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{empty}</p>
      ) : table ? (
        <TableView data={data} labelHead={labelHead} valueHead={valueHead} />
      ) : (
        <ul className="space-y-[2px]">
          {data.map((d) => (
            <li key={d.key} className="grid grid-cols-[minmax(6rem,9rem)_1fr] items-center gap-3 py-1 text-sm">
              <span className="truncate text-muted">{d.label}</span>
              <span className="flex items-center gap-2">
                <span tabIndex={0} aria-label={`${d.label}: ${d.display}`} className="group relative block h-3 min-w-[4px] rounded-r-[4px] bg-brand-600 outline-none hover:bg-brand-700 focus-visible:ring-2 focus-visible:ring-brand-300"
                  style={{ width: `${(d.value / max) * 100}%` }}>
                  <Tooltip d={d} />
                </span>
                <span className="shrink-0 font-medium tabular-nums">{d.display}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

/** Vertical bars over time (weeks). Labels only on every few bars to avoid crowding. */
export function ColumnChart({ title, data, labelHead, valueHead, chartLabel = 'Chart', tableLabel = 'Table', empty, labelEvery = 3 }: ChartProps & { labelEvery?: number }) {
  const [table, setTable] = useState(false)
  const max = Math.max(0, ...data.map((d) => d.value))
  return (
    <figure>
      <figcaption className="mb-4 flex items-center justify-between gap-3">
        <span className="font-semibold">{title}</span>
        <ViewSwitch table={table} setTable={setTable} chartLabel={chartLabel} tableLabel={tableLabel} />
      </figcaption>
      {data.length === 0 || max === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{empty}</p>
      ) : table ? (
        <TableView data={data} labelHead={labelHead} valueHead={valueHead} />
      ) : (
        <div>
          <div className="relative flex h-44 items-end gap-[2px] border-b border-line">
            {/* recessive gridlines at half and full scale */}
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line/70" />
            <span aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-line/70" />
            <span aria-hidden className="absolute -top-5 right-0 text-xs text-muted tabular-nums">{data.reduce((a, d) => (d.value === max ? d.display : a), '')}</span>
            {data.map((d) => (
              // The whole column is the hit target, wider and taller than the bar itself.
              <span key={d.key} tabIndex={0} aria-label={`${d.label}: ${d.display}`} className="group relative flex h-full flex-1 items-end outline-none focus-visible:bg-brand-50">
                <span className="block w-full min-h-[2px] rounded-t-[4px] bg-brand-600 group-hover:bg-brand-700" style={{ height: `${(d.value / max) * 100}%` }} />
                <Tooltip d={d} />
              </span>
            ))}
          </div>
          <div className="mt-1.5 flex gap-[2px] text-[11px] text-muted">
            {data.map((d, i) => <span key={d.key} className="flex-1 truncate text-center">{i % labelEvery === 0 ? d.label : ''}</span>)}
          </div>
        </div>
      )}
    </figure>
  )
}
