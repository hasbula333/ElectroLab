import AppliancePlan from './AppliancePlan'
import { householdAppliances } from './appliance-plan'
import LedPlan from './LedPlan'
import CableCalculator from '../CableCalculator'
import VoltageDropEstimate from './VoltageDropEstimate'
import { STANDARD_SECTIONS, type CableInput } from '../engineering'
import { sliderRange } from './controls'
import { useEffect, useState } from 'react'
import { ArrowRight, Cable, Calculator, ChevronLeft, Copy, Cpu, Download, History, Printer, RotateCcw, Search, Share2, ShieldCheck, SlidersHorizontal, Star, Zap } from 'lucide-react'
import { copyReport, createShareUrl, downloadCsv, downloadPdf, shareReport, type Report } from '../reports'
import { listFavorites, saveHistory, setFavorite } from '../storage/db'
import { Field, NumericSlider, numericChoices, QuickChoices } from '../ui'
import { equipmentPresets } from './general'
import { format, initialForm, type Calculator as CalculatorModule, type Calculation, type Field as FieldDefinition, type FormValues } from './model'
import { modules } from './registry'
import './modules.css'

export { modules } from './registry'

const icons = [Cable, ShieldCheck, Cpu, Zap, Calculator]
const groups = [...new Set(modules.map(({ group }) => group))]
const statuses = {
  calculated: 'Расчёт выполнен', passed: 'Условия расчёта выполнены',
  failed: 'Выявлено несоответствие', incomplete: 'Проверка не завершена',
}

function useFavorites() {
  const [values, setValues] = useState<string[]>([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState<string[]>([])

  useEffect(() => {
    let mounted = true
    void listFavorites().then((items) => { if (mounted) setValues(items) }).catch(() => {
      if (mounted) setError('Избранное недоступно в этом браузере.')
    })
    return () => { mounted = false }
  }, [])

  async function toggle(id: string) {
    const enable = !values.includes(id)
    setPending((items) => [...items, id])
    try {
      await setFavorite(id, enable)
      setValues((items) => enable ? [...items, id] : items.filter((item) => item !== id))
      setError('')
    } catch {
      setError('Не удалось изменить избранное.')
    } finally {
      setPending((items) => items.filter((item) => item !== id))
    }
  }

  return { values, error, pending, toggle }
}

function Favorite({ id, title, favorites }: { id: string; title: string; favorites: ReturnType<typeof useFavorites> }) {
  const active = favorites.values.includes(id)
  return <button className="icon-button module-favorite" aria-label={`Избранное — ${title}`}
    type="button" aria-pressed={active} disabled={favorites.pending.includes(id)} title={active ? 'Убрать из избранного' : 'Добавить в избранное'}
    onClick={() => { void favorites.toggle(id) }}><Star size={16} fill={active ? 'currentColor' : 'none'} /></button>
}

function searchText(value: string) {
  return value.toLocaleLowerCase('ru').replaceAll('ё', 'е')
}

const searchAliases: Partial<Record<string, string>> = {
  'appliance-total': householdAppliances.join(' '),
  'led-supply': 'LED лента светодиоды диммер источник 5 12 24 48',
  'motor-current': 'компрессор ЧПУ сварка сварочный инвертор шпиндель ПЧ VFD насосная станция',
  'low-voltage-wire': 'постоянный ток 12 24 48',
  'fault-loop': 'петля фаза ноль',
  'ohm-law': 'сила тока расчёт тока напряжения сопротивления',
  'rcbo': 'АВДТ дифавтомат',
  'rcd-rating': 'УЗО ВДТ',
}

function Catalog() {
  const [query, setQuery] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const favorites = useFavorites()
  const tokens = searchText(query).trim().split(/\s+/).filter(Boolean)
  const shown = modules.filter(({ id, title, description, group }) => {
    const match = searchText(`${title} ${description} ${group} ${id} ${searchAliases[id] ?? ''}`)
    return (!favoritesOnly || favorites.values.includes(id)) && tokens.every((token) => match.includes(token))
  })

  return <section className="module-catalog">
    <div className="page-intro"><div><h1>Калькуляторы</h1><p>Кабели, защита, оборудование и общие электрические расчёты.</p></div></div>
    <div className="panel module-search">
      <label className="field module-search-field"><span className="sr-only">Поиск по калькуляторам</span>
        <Search size={17} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.currentTarget.value)}
          type="search" placeholder="Поиск по калькуляторам" />
        {query && <button className="button small" type="button" onClick={() => setQuery('')}>Очистить</button>}
      </label>
      <button className="button" type="button" aria-pressed={favoritesOnly} onClick={() => setFavoritesOnly(!favoritesOnly)}>
        <Star size={16} fill={favoritesOnly ? 'currentColor' : 'none'} /> Избранное
      </button>
    </div>
    {favorites.error && <p className="module-feedback" role="status">{favorites.error}</p>}
    {groups.map((group, index) => {
      const entries = shown.filter((item) => item.group === group)
      const Icon = icons[index] ?? Calculator
      if (!entries.length) return null
      return <section key={group} className="module-group">
        <h2><Icon size={19} aria-hidden="true" />{group}</h2>
        <div className="module-card-grid">{entries.map((item) => <article className="panel module-card" key={item.id}>
          <div className="module-card-body">
            <h3><a href={`#/calculator/${item.id}`}>{item.title}</a></h3><p className="muted">{item.description}</p>
          </div>
          <div className="module-card-actions"><Favorite id={item.id} title={item.title} favorites={favorites} />
            <a href={`#/calculator/${item.id}`} className="icon-button" aria-label={`Открыть — ${item.title}`}><ArrowRight size={17} /></a>
          </div>
        </article>)}</div>
      </section>
    })}
    {shown.length === 0 && <div className="panel empty-panel"><Search size={24} /><h2>Калькуляторы не найдены</h2>
      <p>{favoritesOnly ? 'Попробуйте убрать фильтр избранного или изменить запрос.' : 'Попробуйте изменить поисковый запрос.'}</p>
    </div>}
  </section>
}

const automaticCableExamples: Partial<Record<string, Partial<CableInput>>> = {
  'section-by-power': { loadMode: 'power' },
  'section-by-current': { loadMode: 'current' },
  'section-by-length': { loadMode: 'current' },
  'low-voltage-wire': { supply: 'dc', voltageV: 24, loadMode: 'current' },
}

function InputField({ definition, value, onChange, engineering }: {
  definition: FieldDefinition; value: string; onChange: (value: string) => void; engineering: boolean
}) {
  const essential = /коэффициент мощности|кпд|пуск|паспорт|цепи кз|отключ|срабатыван|допустим/i.test(definition.label)
  const help = definition.kind !== 'number' || engineering || essential ? definition.help : undefined
  if (definition.kind === 'select') {
    return <Field label={definition.label} hint={help}>
      <select value={value} onChange={(event) => onChange(event.currentTarget.value)}>
        {definition.options.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
      </select>
    </Field>
  }
  const exact = <Field label={definition.label} hint={help}>
    {definition.kind === 'table'
      ? <textarea rows={4} maxLength={20_000} value={value} onChange={(event) => onChange(event.currentTarget.value)} />
      : <input type="text" inputMode={definition.kind === 'number' ? 'decimal' : 'text'} maxLength={definition.kind === 'number' ? 45 : 2000}
          value={value} onChange={(event) => onChange(event.currentTarget.value)} />}
  </Field>
  if (definition.kind !== 'number') return exact
  const numeric = value.trim() === '' ? null : Number(value.replace(',', '.'))
  const range = sliderRange(definition)
  const choices = definition.name === 'voltage' ? numericChoices([12, 24, 230, 400], 'В')
    : definition.name === 'power' && definition.label.endsWith(', Вт') ? numericChoices([100, 500, 1000, 2000], 'Вт') : undefined
  const standard = definition.name === 'section' && definition.label.includes('мм²')
  if (!range && !choices && !standard) return exact
  return <div className="numeric-control">{exact}
    {range && <NumericSlider label={definition.label} value={numeric} range={range} onChange={number => onChange(String(number).replace('.', ','))}/>}
    {choices && <QuickChoices label={`Быстрый выбор · ${definition.label}`} value={numeric} choices={choices} onChange={number => onChange(String(number))}/>}
    {standard && <Field label="Стандартное сечение"><select value={STANDARD_SECTIONS.find(section => section === numeric) ?? ''}
      onChange={event => { if (event.target.value) onChange(event.target.value.replace('.', ',')) }}>
      <option value="">Ручной ввод</option>
      {STANDARD_SECTIONS.map(section => <option value={section} key={section}>{format(section)} мм²</option>)}
    </select></Field>}
  </div>
}

function evaluate(module: CalculatorModule, values: FormValues) {
  try {
    return { calculated: module.calculate(values), problem: '' }
  } catch (error) {
    return { calculated: null, problem: error instanceof Error ? error.message : 'Проверьте параметры расчёта.' }
  }
}

function readingText(reading: Calculation['values'][number]) {
  return [format(reading.value), reading.unit].filter(Boolean).join(' ')
}

function ModulePage({ module, initialInput }: { module: CalculatorModule; initialInput?: unknown }) {
  const [values, setValues] = useState(() => initialForm(module.fields, initialInput))
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState(false)
  const favorites = useFavorites()
  const { calculated, problem } = evaluate(module, values)
  const report: Report | null = calculated ? {
    title: module.title,
    groups: [
      { title: 'Исходные данные', rows: module.fields.filter((item) => !item.visible || item.visible(values)).map((item) => ({
        label: item.label,
        value: item.kind === 'select'
          ? item.options.find((choice) => choice.value === values[item.name])?.label ?? ''
          : values[item.name] ?? '',
      })) },
      { title: 'Результаты расчёта', rows: [{ label: 'Статус', value: statuses[calculated.status] },
        ...calculated.values.map((reading) => ({ label: reading.label, value: readingText(reading) }))] },
    ],
    notes: calculated.notes,
  } : null

  async function run(action: 'save' | 'copy' | 'csv' | 'pdf' | 'share') {
    if (!calculated || !report) return
    setBusy(true)
    setFeedback('')
    try {
      if (action === 'save') {
        await saveHistory({ calculatorId: module.id, title: module.title, input: values,
          summary: calculated.values[0] ? readingText(calculated.values[0]) : statuses[calculated.status] })
        setFeedback('Расчёт сохранён в истории.')
      }
      if (action === 'copy') {
        await copyReport(report)
        setFeedback('Результат скопирован.')
      }
      if (action === 'csv') downloadCsv(report)
      if (action === 'pdf') await downloadPdf(report)
      if (action === 'share') {
        const outcome = await shareReport(report, createShareUrl(module.id, values))
        if (outcome === 'copied') setFeedback('Ссылка и результат скопированы.')
      }
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Не удалось подготовить результат.')
    } finally {
      setBusy(false)
    }
  }

  const visibleFields = module.fields.filter(item => !item.visible || item.visible(values))
  const optionalFields = visibleFields.filter(item => 'optional' in item && item.optional)
  const requiredFields = visibleFields.filter(item => !optionalFields.includes(item))
  const renderField = (item: FieldDefinition) => <InputField key={item.name} definition={item}
    engineering={module.group === 'Электрическая защита'}
    value={values[item.name] ?? ''} onChange={(value) => {
      setValues((current) => ({ ...current, [item.name]: value }))
      setFeedback('')
    }} />
  const methods = calculated?.notes.filter(note =>
    /^(?:Документ:|Условия:)/.test(note) || (/^[\dA-Za-zΣ√Δ /]+ = /.test(note) && !note.includes('. '))) ?? []
  const warnings = calculated?.notes.filter(note => !methods.includes(note)) ?? []
  const mainReading = calculated?.values[0]
  const example = automaticCableExamples[module.id]
  const dropEstimate = module.id === 'voltage-drop'
  const manualTitle = example ? 'Профессиональный расчёт по сортаменту' : 'Профессиональный расчёт по R и X'
  const originalForm = <div className="calculator-grid">
      <section className="panel parameters module-parameters">
        <div className="panel-heading"><span className="leading-icon"><SlidersHorizontal size={19} /></span><div><h2>Параметры</h2></div>
          <button type="button" className="icon-button" aria-label="Сбросить параметры" onClick={() => {
            setValues(initialForm(module.fields)); setFeedback('')
          }}><RotateCcw size={17} /></button>
        </div>
        <div className="control-stack">
          {(module.number === 46 || module.number === 47) && <Field label="Добавить из предустановок" hint="Мощности примерные. Замените их значениями из паспортов.">
            <select value="" onChange={(event) => {
              const row = equipmentPresets.find(([name]) => name === event.currentTarget.value)
              if (!row) return
              const name = module.number === 46 ? 'appliances' : 'groups'
              const entry = `${row[0]};${row[1]};1${module.number === 47 ? ';1;1' : ''}`
              setValues((previous) => ({ ...previous, [name]: [previous[name]?.trim(), entry].filter(Boolean).join('\n') }))
            }}><option value="">Выберите оборудование</option>
              {equipmentPresets.map(([name, power]) => <option key={name} value={name}>{name} · {format(power)} Вт</option>)}
            </select>
          </Field>}
          {requiredFields.map(renderField)}
          {(visibleFields.some(item => item.kind === 'number' && item.help) || methods.length > 0) &&
            <details className="parameter-details"><summary>Справка по параметрам</summary>
              <dl className="result-list">{visibleFields.filter(item => item.kind === 'number' && item.help).map(item =>
                <div key={item.name}><dt>{item.label}</dt><dd>{item.help}</dd></div>)}</dl>
            </details>}
          {optionalFields.length > 0 && <details className="parameter-details"><summary>Дополнительные данные</summary>
            {optionalFields.map(renderField)}
          </details>}
        </div>
      </section>
      <div className="results-stack">
        <section className="panel result-panel module-result" aria-live="polite">
          <div className="panel-heading"><span className="leading-icon"><Calculator size={19} /></span><div><h2>Результат</h2></div></div>
          {calculated ? <>
            {mainReading && <div className="hero-result compact-result"><h3>{mainReading.label}</h3><strong>{readingText(mainReading)}</strong></div>}
            {calculated.status !== 'calculated' && <p className="module-status" data-status={calculated.status}>{statuses[calculated.status]}</p>}
            {calculated.values.length > 1 && <dl className="module-readings">{calculated.values.slice(1).map((reading, index) =>
              <div key={index}><dt>{reading.label}</dt><dd>{readingText(reading)}</dd></div>)}</dl>}
            {warnings.length > 0 && <ul className="module-notes">{warnings.map((note) => <li key={note}>{note}</li>)}</ul>}
            {methods.length > 0 && <details className="result-details"><summary>Формулы и источники</summary>
              <ul className="module-notes">{methods.map(note => <li key={note}>{note}</li>)}</ul>
            </details>}
          </> : <p className="inline-hint">{problem}</p>}
        </section>
        {report && <section className="panel actions-panel module-actions">
          <h2>Сохранение и экспорт</h2>
          <div className="action-row">
            <button type="button" className="button primary" disabled={busy} onClick={() => { void run('save') }}><History size={15} /> Сохранить</button>
            <button type="button" className="button" disabled={busy} onClick={() => { void run('copy') }}><Copy size={15} /> Копировать</button>
            <button type="button" className="button" disabled={busy} onClick={() => { void run('share') }}><Share2 size={15} /> Поделиться</button>
            <button type="button" className="button" disabled={busy} onClick={() => { void run('pdf') }}><Download size={15} /> PDF</button>
            <button type="button" className="button" disabled={busy} onClick={() => { void run('csv') }}><Download size={15} /> CSV</button>
            <button type="button" className="button" onClick={() => window.print()}><Printer size={15} /> Печать</button>
          </div>
        </section>}
        {(feedback || favorites.error) && <p className="module-feedback" role="status">{feedback || favorites.error}</p>}
      </div>
    </div>
  return <section className="module-page calculator-workspace">
    <div className="page-intro"><div>
      <a className="module-back" href="#/calculators"><ChevronLeft size={16} /> Все калькуляторы</a>
      {(!example || initialInput !== undefined) && <h1>{module.title}</h1>}
    </div><Favorite id={module.id} title={module.title} favorites={favorites} /></div>
    {example || dropEstimate ? <>
      {initialInput === undefined
        ? example ? <CableCalculator example={example} title={module.title}/> : <VoltageDropEstimate/>
        : <a className="button" href={`#/calculator/${module.id}`}>Новый простой расчёт</a>}
      <details className="parameter-details calculator-manual" open={initialInput !== undefined || undefined}>
        <summary>{manualTitle}</summary>
        {originalForm}
      </details>
    </> : module.id === 'led-supply' || module.id === 'appliance-total' ? <>
      {module.id === 'led-supply' ? <LedPlan /> : <AppliancePlan />}
      <details className="parameter-details" open={initialInput !== undefined}>
        <summary>{module.id === 'led-supply' ? 'Отдельный быстрый расчёт мощности и экспорт' : 'Список нагрузок и экспорт'}</summary>
        {originalForm}
      </details>
    </> : originalForm}
  </section>
}

export default function Modules({ id, initialInput }: { id?: string; initialInput?: unknown }) {
  if (!id) return <Catalog />
  const module = modules.find((item) => item.id === id)
  if (module) return <ModulePage key={module.id} module={module} initialInput={initialInput} />
  return <section className="panel empty-panel"><h1>Калькулятор не найден</h1><a className="button primary" href="#/calculators">В каталог</a></section>
}
