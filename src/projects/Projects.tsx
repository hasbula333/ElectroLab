import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { DEFAULT_CABLE_INPUT } from '../engineering'
import type { CableInput } from '../engineering'
import { listHistory, listProjects, removeProject, saveProject } from '../storage/db'
import type { HistoryEntry } from '../storage/db'
import { decimal, groupCable, groupLoad, newDevice, newFloor, newGroup, newProject, newRoom, phaseLoads, projectGroups } from './model'
import type { Group, Phase, Project } from './model'
import './projects.css'

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 })
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB' })
const phases = ['L1', 'L2', 'L3'] as const

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="project-field"><span>{label}</span>{children}</label>
}

function DecimalField({ label, value, change }: { label: string; value: string; change: (value: string) => void }) {
  return <Field label={label}><input inputMode="decimal" value={value} onChange={(event) => change(event.target.value)} /></Field>
}

function DeleteButton({ label, remove }: { label: string; remove: () => void }) {
  return <button type="button" className="button project-delete" onClick={() => {
    if (window.confirm(`Удалить ${label}?`)) remove()
  }}>Удалить</button>
}

function isCableInput(data: unknown): data is CableInput {
  return typeof data === 'object' && data !== null
    && Object.keys(DEFAULT_CABLE_INPUT).every((key) => Object.hasOwn(data, key))
}

function GroupEditor({ group, history, change, remove }: {
  group: Group
  history: HistoryEntry[]
  change: (next: Group) => void
  remove: () => void
}) {
  const load = groupLoad(group)
  const chosenProfile = group.cableSettings
  const suggestedProfiles = history.filter((record) => record.calculatorId === 'cable' && isCableInput(record.input))

  return (
    <article className="project-group">
      <header className="project-row">
        <Field label="Название группы"><input value={group.name} onChange={(event) => change({ ...group, name: event.target.value })} /></Field>
        <DeleteButton label="группу" remove={remove} />
      </header>
      <div className="project-grid">
        <Field label="Фазность и подключение">
          <select value={group.phase} onChange={(event) => change({ ...group, phase: event.target.value as Phase })}>
            {phases.map((phase) => <option key={phase} value={phase}>{phase}</option>)}
            <option value="three">Три фазы, симметричная нагрузка</option>
          </select>
        </Field>
        <DecimalField label="Длина трассы, м в одну сторону" value={group.lengthM} change={(lengthM) => change({ ...group, lengthM })} />
        <DecimalField label="Коэффициент мощности группы, cos φ" value={group.powerFactor} change={(powerFactor) => change({ ...group, powerFactor })} />
        <DecimalField label="Коэффициент одновременности, от 0 до 1" value={group.diversity} change={(diversity) => change({ ...group, diversity })} />
      </div>
      <div className="project-devices">
        {group.devices.map((device, index) => {
          function patch(fields: Partial<typeof device>) {
            change({ ...group, devices: group.devices.map((item) => item.id === device.id ? { ...item, ...fields } : item) })
          }
          return (
            <div className="project-device" key={device.id}>
              <Field label={`Потребитель ${index + 1}`}><input value={device.name} onChange={(event) => patch({ name: event.target.value })} /></Field>
              <DecimalField label="Потребляемая мощность, Вт/шт." value={device.powerW} change={(powerW) => patch({ powerW })} />
              <DecimalField label="Количество, шт." value={device.count} change={(count) => patch({ count })} />
              <DeleteButton label="потребителя" remove={() => change({ ...group, devices: group.devices.filter((item) => item.id !== device.id) })} />
            </div>
          )
        })}
      </div>
      <div className="project-row project-row-wrap">
        <button type="button" className="button" onClick={() => change({ ...group, devices: [...group.devices, newDevice()] })}>Добавить оборудование</button>
        <span>{load
          ? `${number.format(load.installedW)} Вт установлено · ${number.format(load.powerW)} Вт расчётных`
          : 'Укажите потребителей и коэффициент одновременности'}</span>
      </div>
      <details className="project-cable-details">
        <summary>Условия прокладки и цены</summary>
        <p>Сохраните расчёт с условиями прокладки в <a href="#/cable">калькуляторе кабеля</a> и выберите его здесь. Мощность, фазность, cos φ, напряжение и длина берутся из объекта.</p>
        <div className="project-grid">
          <Field label="Данные из сохранённого расчёта">
            <select value={chosenProfile?.id ?? ''} onChange={(event) => {
              const record = suggestedProfiles.find(({ id }) => id === event.target.value)
              const cableSettings = record && isCableInput(record.input)
                ? { id: record.id, label: record.title, input: record.input }
                : null
              change({ ...group, cableSettings })
            }}>
              <option value="">Не выбраны</option>
              {chosenProfile && !suggestedProfiles.some((record) => record.id === chosenProfile.id)
                && <option value={chosenProfile.id}>{chosenProfile.label} (сохранено в объекте)</option>}
              {suggestedProfiles.map((record) => <option key={record.id} value={record.id}>
                {record.title} · {new Date(record.createdAt).toLocaleString('ru-RU')}
              </option>)}
            </select>
          </Field>
          <DecimalField label="Цена кабеля, ₽/м" value={group.cablePrice} change={(cablePrice) => change({ ...group, cablePrice })} />
          <DecimalField label="Цена автомата, ₽/шт." value={group.breakerPrice} change={(breakerPrice) => change({ ...group, breakerPrice })} />
        </div>
        {chosenProfile?.input.verifiedProfile && <p className="project-note">
          {chosenProfile.input.verifiedProfile.source} · {chosenProfile.input.verifiedProfile.conditions}
        </p>}
      </details>
    </article>
  )
}

function ProjectReport({ project }: { project: Project }) {
  const groups = projectGroups(project)
  const balance = phaseLoads(groups)
  const validGroups = groups.filter(({ load }) => load !== null)
  const demandW = validGroups.reduce((total, { load }) => total + (load?.powerW ?? 0), 0)
  const items = groups.map(({ path, group, load }) => {
    const calculation = groupCable(group, project, load)
    const rawLength = decimal(group.lengthM)
    const length = rawLength !== null && rawLength > 0 ? rawLength : null
    const section = calculation?.recommendedSection ?? null
    const breaker = calculation?.breaker?.nominalA ?? null
    const cable = group.cableSettings?.input.cableType.trim()
    const cablePrice = decimal(group.cablePrice)
    const breakerPrice = decimal(group.breakerPrice)
    const cableCost = length !== null && cable && section !== null && cablePrice !== null && cablePrice >= 0
      ? length * cablePrice : null
    const breakerCost = breaker !== null && breakerPrice !== null && breakerPrice >= 0 ? breakerPrice : null
    const voltage = decimal(group.phase === 'three' ? project.voltage3V : project.voltage1V)
    const currentA = load && load.apparentVA !== null && voltage !== null && voltage > 0
      ? load.apparentVA / voltage / (group.phase === 'three' ? Math.sqrt(3) : 1)
      : null
    const diagnostics = calculation?.errors.length ? calculation.errors : calculation?.warnings
    return { path, id: group.id, length, currentA, section, breaker, cable, cableCost, breakerCost, diagnostics }
  })
  const totalCableM = items.reduce((total, item) => total + (item.length ?? 0), 0)
  const total = items.reduce((sum, item) => sum + (item.cableCost ?? 0) + (item.breakerCost ?? 0), 0)
  const complete = items.every((item) => item.cableCost !== null && item.breakerCost !== null)
  const anyPrice = items.some((item) => item.cableCost !== null || item.breakerCost !== null)
  const cableTotals = new Map<string, number>()
  for (const { cable, length, section } of items) {
    if (!cable || length === null || section === null) continue
    const key = `${cable}, ${number.format(section)} мм²`
    cableTotals.set(key, (cableTotals.get(key) ?? 0) + length)
  }
  const specifiedBreakers = items.filter(({ breaker }) => breaker !== null).length

  return (
    <section className="panel project-panel">
      <h2>Нагрузки и предварительная спецификация</h2>
      {groups.length === 0 ? <p>Добавьте хотя бы одну группу, чтобы увидеть расчёт.</p> : <>
        <p>Расчётная активная мощность заполненных групп — <strong>{number.format(demandW)} Вт</strong>.</p>
        {validGroups.length < groups.length && <p className="project-note">Групп без полного перечня нагрузки — {groups.length - validGroups.length}.</p>}
        <div className="project-phases" role="group" aria-label="Сумма полных мощностей групп по фазам">
          {phases.map((phase) => <div key={phase}><span>{phase}</span><strong>{number.format(balance.apparentVA[phase])} ВА</strong></div>)}
        </div>
        <p>Для баланса фазы сравниваются по сумме полных мощностей групп. Симметричная трёхфазная нагрузка делится на три.</p>
        {balance.incomplete > 0 && <p className="project-note">Частичная сумма. Групп с неизвестной полной мощностью — {balance.incomplete}.</p>}
        {balance.spreadPercent !== null && <p>Разброс полной мощности по фазам — {number.format(balance.spreadPercent)}% от среднего.</p>}
        <div className="project-table-wrap">
          <table>
            <thead><tr><th>Группа</th><th>Ток нагрузки</th><th>Трасса</th><th>Кабель</th><th>Автомат</th><th>Известная стоимость</th></tr></thead>
            <tbody>{items.map((item) => <tr key={item.id}>
              <th scope="row">
                {item.path}
                {!!item.diagnostics?.length && <details><summary>Примечания</summary><ul>
                  {item.diagnostics.map((message) => <li key={message}>{message}</li>)}
                </ul></details>}
              </th>
              <td>{item.currentA !== null ? `${number.format(item.currentA)} А` : '—'}</td>
              <td>{item.length !== null ? `${number.format(item.length)} м` : 'Укажите длину'}</td>
              <td>{item.section !== null && item.cable ? `${item.cable}, ${number.format(item.section)} мм²` : 'Нужны данные для подбора'}</td>
              <td>{item.breaker !== null ? `${number.format(item.breaker)} А · 1 шт.` : 'Нужны данные для подбора'}</td>
              <td>{item.cableCost === null && item.breakerCost === null ? '—' : money.format((item.cableCost ?? 0) + (item.breakerCost ?? 0))}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p>Сумма указанных длин трасс — <strong>{number.format(totalCableM)} м</strong>.</p>
        {cableTotals.size > 0 && <ul>
          {[...cableTotals].map(([cable, length]) => <li key={cable}>{cable} — {number.format(length)} м</li>)}
        </ul>}
        {specifiedBreakers > 0 && <p>Автоматов с предварительно проверенным номиналом — <strong>{specifiedBreakers} шт.</strong></p>}
        {anyPrice && <p>{complete ? 'Предварительная смета' : 'Частичная смета'} — <strong>{money.format(total)}</strong>.</p>}
        <p className="project-note">Спецификация и цены предварительные. Для монтажа требуется независимая инженерная проверка, включая защиту от короткого замыкания и автоматическое отключение питания.</p>
      </>}
    </section>
  )
}

export default function Projects() {
  const [projects, setProjects] = useState<Project[]>([])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [projectId, setProjectId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const writeNumber = useRef(0)
  const project = projects.find(({ id }) => id === projectId)

  useEffect(() => {
    let active = true
    Promise.allSettled([listProjects(), listHistory()]).then(([saved, calculations]) => {
      if (!active) return
      if (saved.status === 'fulfilled') {
        setProjects(saved.value)
        setProjectId(saved.value[0]?.id ?? '')
      }
      if (calculations.status === 'fulfilled') setHistory(calculations.value)
      if (saved.status === 'rejected' || calculations.status === 'rejected') setError('Браузер ограничил доступ к локальному хранилищу.')
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  function write(action: () => Promise<void>) {
    const revision = ++writeNumber.current
    void action().then(
      () => { if (revision === writeNumber.current) setError('') },
      () => { if (revision === writeNumber.current) setError('Локальное сохранение не удалось. Повторите изменение.') },
    )
  }

  function update(next: Project) {
    const stamped = { ...next, updatedAt: new Date().toISOString() }
    setProjects((saved) => saved.some(({ id }) => id === stamped.id)
      ? saved.map((item) => item.id === stamped.id ? stamped : item)
      : [...saved, stamped])
    write(() => saveProject(stamped))
  }

  function deleteProject() {
    if (!project) return
    const remaining = projects.filter(({ id }) => id !== project.id)
    setProjects(remaining)
    setProjectId(remaining[0]?.id ?? '')
    write(() => removeProject(project.id))
  }

  return (
    <div className="project-page">
      <header className="project-header">
        <div><h1>Мой объект</h1><p>Группы потребителей, нагрузки по фазам и предварительная смета.</p></div>
        <button type="button" className="button primary" disabled={loading} onClick={() => {
          const created = newProject()
          update(created)
          setProjectId(created.id)
        }}>Создать объект</button>
      </header>
      {error && <p role="alert" className="project-note">{error}</p>}
      {loading && <p role="status">Загрузка объектов…</p>}
      {!loading && !project && <p className="panel project-panel">Создайте объект, чтобы добавить этажи, помещения и группы потребителей.</p>}
      {project && <>
        <section className="panel project-panel">
          <div className="project-row">
            <Field label="Открытый объект">
              <select value={project.id} onChange={(event) => setProjectId(event.target.value)}>
                {projects.map(({ id, name }) => <option key={id} value={id}>{name.trim() || 'Без названия'}</option>)}
              </select>
            </Field>
            <DeleteButton label="объект со всеми этажами и группами" remove={deleteProject} />
          </div>
          <div className="project-grid">
            <Field label="Название объекта"><input value={project.name} onChange={(event) => update({ ...project, name: event.target.value })} /></Field>
            <DecimalField label="Фазное напряжение, В" value={project.voltage1V} change={(voltage1V) => update({ ...project, voltage1V })} />
            <DecimalField label="Линейное напряжение, В" value={project.voltage3V} change={(voltage3V) => update({ ...project, voltage3V })} />
          </div>
        </section>
        <section className="panel project-panel">
          <div className="project-row project-row-wrap">
            <h2>Структура объекта</h2>
            <button type="button" className="button" onClick={() => update({ ...project, floors: [...project.floors, newFloor()] })}>Добавить этаж</button>
          </div>
          {project.floors.map((floor, index) => {
            function changeFloor(next: typeof floor) {
              if (!project) return
              update({ ...project, floors: project.floors.map((item) => item.id === next.id ? next : item) })
            }
            return <details className="project-floor" key={floor.id} open>
              <summary>{floor.name.trim() || `Этаж ${index + 1}`}</summary>
              <div className="project-row">
                <Field label="Название этажа"><input value={floor.name} onChange={(event) => changeFloor({ ...floor, name: event.target.value })} /></Field>
                <DeleteButton label="этаж со всеми помещениями" remove={() => update({ ...project, floors: project.floors.filter(({ id }) => id !== floor.id) })} />
              </div>
              {floor.rooms.map((room) => {
                function changeRoom(next: typeof room) {
                  changeFloor({ ...floor, rooms: floor.rooms.map((item) => item.id === next.id ? next : item) })
                }
                return <section className="project-room" key={room.id}>
                  <div className="project-row">
                    <Field label="Название помещения"><input value={room.name} onChange={(event) => changeRoom({ ...room, name: event.target.value })} /></Field>
                    <DeleteButton label="помещение со всеми группами" remove={() => changeFloor({ ...floor, rooms: floor.rooms.filter(({ id }) => id !== room.id) })} />
                  </div>
                  {room.groups.map((group) => <GroupEditor key={group.id} group={group} history={history}
                    change={(next) => changeRoom({ ...room, groups: room.groups.map((item) => item.id === next.id ? next : item) })}
                    remove={() => changeRoom({ ...room, groups: room.groups.filter(({ id }) => id !== group.id) })} />)}
                  <button type="button" className="button" onClick={() => changeRoom({ ...room, groups: [...room.groups, newGroup()] })}>Добавить группу</button>
                </section>
              })}
              <button type="button" className="button" onClick={() => changeFloor({ ...floor, rooms: [...floor.rooms, newRoom()] })}>Добавить помещение</button>
            </details>
          })}
        </section>
        <ProjectReport project={project} />
      </>}
    </div>
  )
}
