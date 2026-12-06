import { ArrowDown, LayoutGrid } from 'lucide-react'
import { format } from '../ui'
import { decimal, type Project } from './model'
import { boardLayout, boardNote, boardPosition, type ProjectLine } from './report'

export default function DistributionBoard({ project, lines, update }: {
  project: Project
  lines: ProjectLine[]
  update: (next: Project) => void
}) {
  const layout = boardLayout(project, lines)
  const board = project.board ?? { rails: '', modulesPerRail: '', inletModules: '' }
  const voltage1 = decimal(project.voltage1V)
  const voltage3 = decimal(project.voltage3V)
  const positions = new Map<number, typeof layout.placements>()
  for (const placement of layout.placements) {
    const rail = positions.get(placement.rail) ?? []
    rail.push(placement)
    positions.set(placement.rail, rail)
  }

  return (
    <section className="panel project-panel project-board" aria-labelledby="project-board-title">
      <h2 id="project-board-title" tabIndex={-1}><LayoutGrid size={18} aria-hidden="true" /> Схема и компоновка щита</h2>
      {lines.length > 0 ? <>
        <div className="project-single-line" role="group" aria-label="Структура щита">
          <div className="project-board-inlet">
            <strong>Ввод → распределение</strong>
            <small>{[
              voltage1 !== null && voltage1 > 0 && `${format(voltage1, 'В')} фазное`,
              voltage3 !== null && voltage3 > 0 && `${format(voltage3, 'В')} линейное`,
            ].filter(Boolean).join(' · ') || 'Укажите напряжение объекта'}</small>
          </div>
          <ArrowDown size={18} aria-hidden="true" />
          <ul className="project-board-branches">
            {lines.map((line) => <li key={line.id}>
              <span className="project-board-phase">{line.phaseLabel}</span>
              <div><strong>{line.path}</strong><small>Нагрузка {format(line.currentA, 'А')} · автомат {format(line.breakerA, 'А')}</small></div>
            </li>)}
          </ul>
        </div>
        <h3>Размещение на DIN-рейках</h3>
        <div className="project-grid">
          {([
            ['rails', 'Реек в корпусе'],
            ['modulesPerRail', 'Мест на рейке'],
            ['inletModules', 'Ввод и общие аппараты, мод.'],
          ] as const).map(([field, label]) => <label className="project-field" key={field}>
            <span>{label}</span>
            <input inputMode="numeric" value={board[field]} onChange={(event) => update({
              ...project,
              board: { ...board, [field]: event.currentTarget.value },
            })} />
          </label>)}
        </div>
        <p>Укажите целое число модулей по паспорту каждого аппарата в соответствующей группе. Если вводные и общие аппараты размещены за пределами этого щита, укажите 0.</p>
        {!layout.configured ? <p className="project-note">
          Требуются данные о вместимости корпуса и ширине аппаратов.
          {layout.missingWidths > 0 && ` Групп без ширины аппаратов — ${layout.missingWidths}.`}
        </p> : <>
          <p>Введённая вместимость — <strong>{layout.capacity} мод.</strong> Занято в этой компоновке — <strong>{layout.occupied} мод.</strong></p>
          {[...positions].map(([rail, items]) => <div className="project-board-rail" key={rail}>
            <strong>Рейка {rail}</strong>
            <ul>{items.map((item) => <li key={item.id}>{item.label} · {boardPosition(item)}</li>)}</ul>
          </div>)}
          {layout.unplaced.length > 0 && <div className="project-note">
            <p>При текущем порядке размещения не поместились:</p>
            <ul>{layout.unplaced.map((item) => <li key={item.id}>{item.label} · {item.modules} мод.</li>)}</ul>
          </div>}
        </>}
      </> : <p>Добавьте группы потребителей, чтобы увидеть структуру щита.</p>}
      <p className="project-note">{boardNote}</p>
    </section>
  )
}
