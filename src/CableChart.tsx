import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { format } from './ui'

export default function CableChart({ data, unit, label }: {
  data: { x: string; y: number | null }[]
  unit: string
  label: string
}) {
  return <ResponsiveContainer width="100%" height="100%">
    <LineChart data={data} margin={{ top: 10, right: 12, bottom: 5, left: 0 }}>
      <CartesianGrid stroke="var(--border)" strokeDasharray="3 5" />
      <XAxis dataKey="x" tick={{ fill: 'var(--muted)' }} />
      <YAxis width={47} tickFormatter={value => format(value)} tick={{ fill: 'var(--muted)' }} />
      <Tooltip contentStyle={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        formatter={(value: unknown) => format(typeof value === 'number' ? value : null, unit)} />
      <Line type="linear" dataKey="y" name={label} stroke="var(--chart-accent)" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
    </LineChart>
  </ResponsiveContainer>
}
