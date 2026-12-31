import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { Activity, ArrowRight, Cable, Check, ChevronDown, ChevronUp, CircleAlert, Clipboard, Download, Gauge, PlugZap, Printer, RotateCcw, Save, Share2, SlidersHorizontal, UtilityPole, Zap } from 'lucide-react'
import { calculateCable, cableProfileContextKey, DEFAULT_CABLE_INPUT, evaluateSection, INSTALLATION_METHODS, STANDARD_SECTIONS, type CableInput } from './engineering'
import { applyCatalogueCable, CATALOGUE_CABLES, CATALOGUE_DATA_VERSION, findCatalogueCable } from './engineering/catalogue'
import { estimateTrialDropPct } from './engineering/cable'
import { AUTOMATIC_INSTALLATIONS, prepareAutomaticCable } from './engineering/automatic'
import { copyReport, createShareUrl, downloadCsv, downloadPdf, shareReport, type Report } from './reports'
import { listHistory, saveHistory } from './storage/db'
import { Field, format, localGet, localSet, NumberField, numericChoices, QuickChoices } from './ui'

const CableChart = lazy(() => import('./CableChart'))

const purposes = [
  ['general', 'Стационарная силовая линия'], ['lighting', 'Освещение в жилом здании'],
  ['socket', 'Розетки в жилом здании'], ['cooker', 'Отдельная линия электроплиты'],
  ['appliance', 'Бытовая техника'], ['motor', 'Электродвигатель'],
  ['industrial', 'Силовая линия вне жилого здания'],
] as const
type AutomaticPurpose = NonNullable<CableInput['automaticPurpose']>

const voltages = [5, 12, 24, 36, 48, 110, 220, 230, 380, 400]
const presets = [
  ['Электрочайник', 2], ['Холодильник', 0.2], ['Стиральная машина', 2], ['Кондиционер', 1.2],
  ['Бойлер', 2], ['Электроплита', 7], ['Насос', 0.75], ['Компрессор', 1.5], ['Сварочный аппарат', 5],
  ['Электродвигатель', 2.2], ['ЧПУ-станок', 3], ['Лазерный станок', 1.5], ['Освещение', 0.1], ['Отопление', 2],
] as const
const cableTypes = ['ВВГ', 'ВВГнг', 'ВВГнг-LS', 'NYM', 'ПВС', 'ШВВП', 'КГ', 'СИП', 'АВВГ', 'ВБШв', 'ПуГВ']
const fields = [
  ['cores', 'Количество жил', 'Число жил всего, включая защитную жилу.'],
  ['loadedCores', 'Нагруженные жилы', 'Число жил, по которым протекает рабочий ток.'],
  ['maxConductorTempC', 'Предельная температура жилы', 'Допустимая температура по паспорту изоляции.', '°C'],
  ['conductorTempC', 'Принятая температура жилы', 'Исходная температура для расчёта сопротивления.', '°C'],
  ['ambientTempC', 'Температура среды', 'Условия, которым должен соответствовать допустимый ток.', '°C'],
  ['powerFactor', 'Коэффициент мощности', 'Отношение активной мощности к полной.'],
  ['efficiency', 'КПД', 'Применяется к полезной выходной мощности. 0 < η ≤ 1.'],
  ['simultaneity', 'Одновременность', 'Доля нагрузки, включённой одновременно.'],
  ['reserveFactor', 'Коэффициент запаса', 'Множитель расчётного тока для подбора.'],
  ['groupCount', 'Кабелей в группе', 'Допустимый ток должен учитывать совместную прокладку.'],
] as const

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function initialCable(value: unknown): CableInput {
  if (!isObject(value)) return { ...DEFAULT_CABLE_INPUT }
  const input = { ...DEFAULT_CABLE_INPUT }
  const catalogue = typeof value.catalogueId === 'string' ? findCatalogueCable(value.catalogueId) : undefined
  if (catalogue) {
    input.catalogueId = catalogue.id
    input.catalogueConditionsConfirmed = value.catalogueConditionsConfirmed === true
    if (value.residentialCircuit === 'lighting' || value.residentialCircuit === 'socket' || value.residentialCircuit === 'cooker') {
      input.residentialCircuit = value.residentialCircuit
    }
  }
  for (const key of Object.keys(DEFAULT_CABLE_INPUT) as (keyof CableInput)[]) {
    const field = value[key]
    if (isObject(field) && field.invalidNumber === true && (typeof input[key] === 'number' || input[key] === null)) {
      Object.assign(input, { [key]: Number.NaN })
      continue
    }
    if (typeof field === 'number' && Number.isFinite(field) && (typeof input[key] === 'number' || input[key] === null)
      || typeof field === 'string' && typeof input[key] === 'string' && field.length < 200
      || field === null && input[key] === null) Object.assign(input, { [key]: field })
  }
  input.automaticPurpose = purposes.find(([id]) => id === value.automaticPurpose)?.[0]
  input.automaticConditionsConfirmed = value.automaticConditionsConfirmed === true
  const profile = value.verifiedProfile
  if (isObject(profile) && typeof profile.source === 'string' && typeof profile.conditions === 'string'
      && typeof profile.contextKey === 'string' && typeof profile.minimumSectionMm2 === 'number'
      && Array.isArray(profile.entries) && profile.entries.length <= STANDARD_SECTIONS.length
      && profile.entries.every(row => isObject(row) && typeof row.sectionMm2 === 'number'
        && typeof row.ampacityA === 'number' && typeof row.resistance20OhmKm === 'number')) {
    input.verifiedProfile = {
      source: profile.source, conditions: profile.conditions, contextKey: profile.contextKey,
      minimumSectionMm2: profile.minimumSectionMm2,
      entries: profile.entries.map(row => ({ sectionMm2: row.sectionMm2, ampacityA: row.ampacityA,
        resistance20OhmKm: row.resistance20OhmKm, acResistanceFactor: typeof row.acResistanceFactor === 'number' ? row.acResistanceFactor : undefined })),
    }
  }
  const device = value.protection
  if (isObject(device) && typeof device.nominalA === 'number' && typeof device.operatingCurrentA === 'number' && typeof device.source === 'string') {
    input.protection = { nominalA: device.nominalA, operatingCurrentA: device.operatingCurrentA, source: device.source }
  }
  return input
}

function Segmented({ children, label }: { children: ReactNode; label: string }) {
  return <div className="segmented" role="group" aria-label={label}>{children}</div>
}

function goToSection(id: string) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    block: 'start',
  })
}

function DeferredChart(props: Parameters<typeof CableChart>[0]) {
  const container = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const element = container.current
    if (!element || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true)
        observer.disconnect()
      }
    }, { rootMargin: '200px' })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <div ref={container} className="chart" aria-hidden="true">
    {(visible || typeof IntersectionObserver === 'undefined') && <Suspense fallback={null}><CableChart {...props} /></Suspense>}
  </div>
}

function ProfileEditor({ input, onApply, onClear }: { input: CableInput; onApply: (value: CableInput['verifiedProfile']) => void; onClear: () => void }) {
  const current = input.verifiedProfile
  const [source, setSource] = useState(current?.source ?? '')
  const [conditions, setConditions] = useState(current?.conditions ?? '')
  const [minimum, setMinimum] = useState<number | null>(current?.minimumSectionMm2 ?? null)
  const [rows, setRows] = useState(current?.entries.map(row => ({ ...row } as {sectionMm2: number; ampacityA: number | null; resistance20OhmKm: number | null; acResistanceFactor?: number})) ?? [
    { sectionMm2: 2.5, ampacityA: null, resistance20OhmKm: null },
  ])
  const [notice, setNotice] = useState('')
  const active = current?.contextKey === cableProfileContextKey(input)
  function apply() {
    if (!source.trim() || !conditions.trim() || minimum === null || !Number.isFinite(minimum) || minimum <= 0 ||
      !rows.length || new Set(rows.map(row => row.sectionMm2)).size !== rows.length ||
      rows.some(row => row.ampacityA === null || !Number.isFinite(row.ampacityA) || row.ampacityA <= 0 ||
        row.resistance20OhmKm === null || !Number.isFinite(row.resistance20OhmKm) || row.resistance20OhmKm <= 0)) {
      setNotice('Укажите источник, условия, минимум и уникальные сечения с положительными Iz и R20.')
      return
    }
    onApply({ source: source.trim(), conditions: conditions.trim(), minimumSectionMm2: minimum,
      contextKey: cableProfileContextKey(input), entries: rows.map(row => ({
        sectionMm2: row.sectionMm2, ampacityA: row.ampacityA!, resistance20OhmKm: row.resistance20OhmKm!, acResistanceFactor: row.acResistanceFactor,
      })) })
    setNotice('Паспортные данные применены к текущим условиям.')
  }
  return <details className="parameter-details" id="passport">
    <summary><span>Паспортные данные кабеля</span><ChevronDown size={16} /></summary>
    <p className="muted small">Укажите выпускаемые сечения выбранного кабеля. Для каждого внесите длительный ток с уже учтёнными поправками на условия трассы и сопротивление одной жилы при 20 °C.</p>
    {current && !active && <p className="small status-amber">Условия изменились. Уточните и повторно примените данные.</p>}
    <Field label="Документ, редакция, таблица или паспорт"><input value={source} maxLength={300} onChange={event => setSource(event.target.value)} /></Field>
    <Field label="Условия применимости"><input value={conditions} maxLength={500} onChange={event => setConditions(event.target.value)} /></Field>
    <NumberField label="Применимый нормативный минимум" value={minimum} onChange={setMinimum} unit="мм²" />
    {rows.map((row, index) => <div className="profile-row" key={index}>
      <Field label={`Сечение ${index + 1}, мм²`}><select value={row.sectionMm2} onChange={event => setRows(rows.map((item, i) => i === index ? { ...item, sectionMm2: Number(event.target.value) } : item))}>{STANDARD_SECTIONS.map(s => <option key={s}>{s}</option>)}</select></Field>
      <NumberField label={`Iz ${index + 1}`} value={row.ampacityA} unit="А" onChange={ampacityA => setRows(rows.map((item, i) => i === index ? { ...item, ampacityA } : item))} />
      <NumberField label={`R20 ${index + 1}`} value={row.resistance20OhmKm} unit="Ом/км" onChange={resistance20OhmKm => setRows(rows.map((item, i) => i === index ? { ...item, resistance20OhmKm } : item))} />
      {input.supply !== 'dc' && <NumberField label={`Rac/Rdc ${index + 1}`} value={row.acResistanceFactor ?? null} onChange={value => setRows(rows.map((item, i) => i === index ? { ...item, acResistanceFactor: value ?? undefined } : item))} />}
      <button className="button small" onClick={() => setRows(rows.filter((_, i) => i !== index))} aria-label={`Убрать сечение ${index + 1}`}>×</button>
    </div>)}
    <div className="action-row">
      <button className="button small" disabled={rows.length >= STANDARD_SECTIONS.length} onClick={() => setRows([...rows, { sectionMm2: STANDARD_SECTIONS.find(section => !rows.some(row => row.sectionMm2 === section)) ?? 2.5, ampacityA: null, resistance20OhmKm: null }])}>Добавить сечение</button>
      <button className="button primary small" onClick={apply}>Применить данные</button>
      {current && <button className="button small" onClick={() => { onClear(); setNotice('Данные отключены.') }}>Отключить</button>}
    </div>
    {notice && <p className="small" role="status">{notice}</p>}
  </details>
}

function readDraft() {
  try { return JSON.parse(localGet('cable-draft') ?? 'null') as unknown } catch { return undefined }
}

export default function CableCalculator({ initialInput, catalogueId, example, title = 'Подбор сечения кабеля' }: {
  initialInput?: unknown; catalogueId?: string; example?: Partial<CableInput>; title?: string
}) {
  const [input, setInput] = useState(() => {
    const restored = initialCable(initialInput ?? (example ? { ...DEFAULT_CABLE_INPUT, ...example } : readDraft()))
    return catalogueId && restored.catalogueId !== catalogueId && initialInput === undefined
      ? applyCatalogueCable(restored, catalogueId) : restored
  })
  const [profiles, setProfiles] = useState<CableInput[]>([])
  useEffect(() => {
    if (example) return
    localSet('cable-draft', JSON.stringify(input, (_key, value: unknown) =>
      typeof value === 'number' && !Number.isFinite(value) ? { invalidNumber: true } : value))
  }, [input, example])
  const [professional, setProfessional] = useState(() => {
    if (isObject(initialInput) && initialInput.viewMode === 'automatic') return false
    if (isObject(initialInput) && initialInput.viewMode === 'professional') return true
    return Boolean(catalogueId || input.catalogueId || input.verifiedProfile) || (!example && localGet('mode') === 'pro')
  })
  const purpose = input.automaticPurpose ?? 'general'
  const guided = !professional && (purpose === 'lighting' || purpose === 'socket')
  const [notice, setNotice] = useState('')
  const [resetCount, setResetCount] = useState(0)
  const [preset, setPreset] = useState('')
  const [chart, setChart] = useState<'drop' | 'loss' | 'sections' | 'conditions'>('drop')
  function loadSavedProfiles() {
    void listHistory().then(entries => setProfiles(entries.filter(entry => entry.calculatorId === 'cable').map(entry => initialCable(entry.input)))).catch(() => setProfiles([]))
  }
  const automatic = professional ? null : prepareAutomaticCable(input)
  const calculationInput = automatic?.input ?? input
  const result = calculateCable(calculationInput)
  const catalogue = findCatalogueCable(input.catalogueId)
  const computedProfile = findCatalogueCable(calculationInput.catalogueId)
  const activeCatalogue = computedProfile && result.profileSource === computedProfile.source ? computedProfile : undefined
  const autoSection = automatic && activeCatalogue && result.normativeSection !== null
    ? result.recommendedSection ?? result.profileCandidateSection : null
  const preliminarySection = automatic ? autoSection : result.recommendedSection
  const metrics = automatic && autoSection === null ? null : result.metrics
  const trialDrop = automatic && autoSection === null ? estimateTrialDropPct(calculationInput) : null
  const automaticHint = automatic?.issue || 'В проверенном диапазоне сечений ни один вариант не прошёл все условия. Уточните нагрузку, длину и допустимое падение напряжения.'
  const savedInput = automatic
    ? { ...input, viewMode: 'automatic', catalogueId: '', verifiedProfile: null, protection: null,
      cableType: activeCatalogue?.name ?? 'Профиль не подтверждён' }
    : { ...input, viewMode: 'professional' }
  const dataVersion = activeCatalogue ? CATALOGUE_DATA_VERSION : 'user-profile-v1'
  const set = <K extends keyof CableInput>(key: K, value: CableInput[K]) => setInput(previous => ({ ...previous, [key]: value }))
  const numeric = (key: typeof fields[number][0] | 'voltageV' | 'power' | 'currentA' | 'lengthM' | 'maxDropPct') => (value: number | null) => set(key, value ?? Number.NaN)
  const toggleProfessional = (next: boolean) => {
    if (next && !professional) set('automaticConditionsConfirmed', false)
    setProfessional(next)
    if (!example) localSet('mode', next ? 'pro' : 'simple')
  }
  function selectPurpose(next: AutomaticPurpose) {
    const residential = next === 'lighting' || next === 'socket' || next === 'cooker'
    setInput(previous => ({
      ...previous, automaticPurpose: next, automaticConditionsConfirmed: false,
      powerFactor: next === 'motor' ? Number.NaN : 1,
      ...(residential ? {
        supply: 'ac1', voltageV: 230, loadMode: next === 'socket' ? 'current' : 'power',
        powerUnit: 'W', power: Number.NaN, currentA: Number.NaN, lengthM: Number.NaN,
      } as const : {}),
    }))
  }
  const report: Report = {
    title: 'Расчёт сечения кабеля',
    groups: [
      { title: 'Исходные данные', rows: [
        { label: 'Напряжение', value: format(input.voltageV, 'В') },
        { label: 'Длина в одном направлении', value: format(input.lengthM, 'м') },
        { label: 'Кабель', value: automatic ? activeCatalogue?.name ?? 'Профиль не подтверждён' : input.cableType },
        { label: 'Прокладка', value: INSTALLATION_METHODS.find(method => method.value === calculationInput.installation)?.label ?? '—' },
        { label: 'Источник данных профиля', value: result.profileSource ?? 'Отсутствует' },
        ...(result.profileConditions ? [{ label: 'Условия профиля', value: result.profileConditions }] : []),
      ] },
      { title: 'Результаты', rows: [
        { label: 'Расчётный ток', value: format(result.designCurrentA, 'А') },
        { label: 'Предварительное сечение', value: format(preliminarySection, 'мм²') },
        { label: 'Кандидат по доступным данным', value: format(automatic ? autoSection : result.profileCandidateSection, 'мм²') },
        { label: 'Сечение по нагреву', value: format(result.thermalSection, 'мм²') },
        { label: 'Сечение по отклонению', value: format(result.voltageSection, 'мм²') },
        { label: 'Сечение по оценке приложения G', value: format(result.estimatedVoltageSection, 'мм²') },
        { label: 'Нормативный минимум', value: format(result.normativeSection, 'мм²') },
        { label: 'Сечение в оценке', value: format(metrics?.sectionMm2, 'мм²') },
        { label: 'Падение напряжения', value: format(metrics?.voltageDropPct, '%') },
        ...(trialDrop != null ? [{ label: `Падение напряжения при пробном сечении ${format(input.trialSectionMm2, 'мм²')}`, value: format(trialDrop, '%') }] : []),
        { label: 'Потери мощности', value: format(metrics?.powerLossW, 'Вт') },
        { label: 'Версии', value: `ЭлектроLab ${__APP_VERSION__} · ${dataVersion}` },
      ] },
      { title: 'Проверки', rows: result.checks.map(check => ({ label: check.label, value: check.detail })) },
    ],
    notes: [...(automatic && autoSection === null ? [automaticHint] : []), ...result.warnings, 'Для реального проектирования требуется независимая инженерная проверка.'],
  }
  async function action(run: () => unknown, done: string) {
    try { await run(); setNotice(done) } catch { setNotice('Действие не выполнено. Проверьте разрешения браузера или повторите попытку.') }
  }
  const displayedSections = activeCatalogue ? activeCatalogue.entries.map(entry => entry.sectionMm2)
    : metrics ? STANDARD_SECTIONS.slice(Math.max(0, STANDARD_SECTIONS.findIndex(section => section === metrics.sectionMm2) - 2),
      STANDARD_SECTIONS.findIndex(section => section === metrics.sectionMm2) + 3) : []
  const comparable = metrics && chart === 'conditions' ? [calculationInput, ...profiles.map(saved => saved.catalogueId || saved.verifiedProfile ? saved : prepareAutomaticCable(saved).input)].flatMap(candidate => {
    if (cableProfileContextKey({ ...candidate, installation: calculationInput.installation }) !== cableProfileContextKey(calculationInput)) return []
    const value = evaluateSection(candidate, metrics.sectionMm2)?.ampacityA
    const label = INSTALLATION_METHODS.find(method => method.value === candidate.installation)?.label
    return value != null && label ? [{ x: label, y: value }] : []
  }) : []
  const conditions = [...new Map(comparable.map(point => [point.x, point])).values()]
  const chartData = chart === 'conditions' ? conditions.length >= 2 ? conditions : [] : metrics ? chart === 'drop'
    ? [0.2, 0.4, 0.6, 0.8, 1, 1.2].map(ratio => {
      const length = input.lengthM * ratio
      return { x: format(length), y: evaluateSection({ ...calculationInput, lengthM: length }, metrics.sectionMm2)?.voltageDropPct ?? null }
    })
    : displayedSections.map(section => {
      const candidate = evaluateSection(calculationInput, section)
      return { x: format(section), y: chart === 'loss' ? candidate?.powerLossW ?? null : candidate?.voltageDropPct ?? null }
    }) : []
  const selectedIndex = autoSection === null ? -1 : displayedSections.indexOf(autoSection)
  const neighbours = selectedIndex < 0 ? [] : displayedSections.slice(Math.max(0, selectedIndex - 1), selectedIndex + 2)
  const checksLabels = { passed: 'Выполнена', failed: 'Не пройдена', pending: 'Недостаточно данных' }
  const valid = result.status !== 'invalid'
  const incompleteChecks = result.checks.filter(check => check.id !== 'short-circuit' && check.status !== 'passed')

  return <div className="calculator-workspace cable-workspace">
    <article className="print-report"><h1>{report.title}</h1>{report.groups.map(group => <section key={group.title}><h2>{group.title}</h2><table className="chart-table"><tbody>{group.rows.map(row => <tr key={row.label}><th scope="row">{row.label}</th><td>{row.value}</td></tr>)}</tbody></table></section>)}{report.notes?.map((note, index) => <p key={index}>{note}</p>)}</article>
    <div className="page-intro">
      <div><p className="breadcrumb">Инструменты <span>/</span> Электрические кабели</p><h1>{title}</h1></div>
      <Segmented label="Режим калькулятора">
        <button aria-pressed={!professional} onClick={() => toggleProfessional(false)}>Автоматический</button>
        <button aria-pressed={professional} onClick={() => toggleProfessional(true)}><SlidersHorizontal size={15} /> Профессиональный</button>
      </Segmented>
    </div>
    <div className="calculator-grid">
      <section className="panel parameters cable-section module-parameters" id="cable-parameters" tabIndex={-1} aria-labelledby="parameters-heading" key={resetCount}>
        <div className="panel-heading"><span className="leading-icon"><SlidersHorizontal size={18}/></span><div><h2 id="parameters-heading">Параметры линии</h2></div>
          <button className="icon-button" title="Сбросить параметры" aria-label="Сбросить параметры" onClick={() => { setInput({ ...DEFAULT_CABLE_INPUT, ...example }); setPreset(''); setResetCount(resetCount + 1); setNotice('Параметры сброшены.') }}><RotateCcw size={17} /></button></div>
        <div className="control-stack">
          {!professional && <Field label="Назначение линии"><select value={purpose} onChange={event => selectPurpose(event.target.value as AutomaticPurpose)}>
            {purposes.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select></Field>}
          <div className="field"><span>Тип сети</span><Segmented label="Тип сети">
            {([['dc', 'Постоянный ток'], ['ac1', '1 фаза'], ['ac3', '3 фазы']] as const).map(([id, label]) => <button key={id} aria-pressed={input.supply === id} onClick={() => setInput({
              ...input, automaticConditionsConfirmed: false, supply: id, voltageV: id === 'dc' ? 24 : id === 'ac1' ? 230 : 400, cores: id === 'ac3' ? 5 : 3, loadedCores: id === 'ac3' ? 3 : 2,
              powerUnit: id === 'dc' && (input.powerUnit === 'VA' || input.powerUnit === 'kVA') ? 'kW' : input.powerUnit,
            })}>{label}</button>)}
          </Segmented></div>
          <NumberField label="Напряжение" value={input.voltageV} onChange={numeric('voltageV')} unit="В"
            hint={input.supply === 'ac3' ? 'Линейное напряжение' : undefined}
            quick={!professional ? input.supply === 'dc' ? [5, 12, 24, 48] : input.supply === 'ac1' ? [220, 230] : [380, 400] : undefined} />
          {professional && <Field label="Типовое напряжение"><select value={voltages.includes(input.voltageV) ? input.voltageV : ''}
            onChange={event => { if (event.target.value) set('voltageV', Number(event.target.value)) }}><option value="">Ручной ввод</option>{voltages.map(v => <option key={v} value={v}>{v} В</option>)}</select></Field>}
          <div className="field"><span>Нагрузка</span><Segmented label="Способ ввода нагрузки">
            <button aria-pressed={input.loadMode === 'power'} onClick={() => set('loadMode', 'power')}>По мощности</button>
            <button aria-pressed={input.loadMode === 'current'} onClick={() => set('loadMode', 'current')}>По току</button>
          </Segmented></div>
          {input.loadMode === 'power' ? <div className="two-fields">
            <NumberField label={guided ? 'Суммарная мощность' : 'Мощность'} value={input.power} onChange={numeric('power')}
              range={professional ? undefined : input.powerUnit === 'W' || input.powerUnit === 'VA' ? { min: 10, max: 5000, step: 10 } : { min: 0.1, max: 20, step: 0.1 }} />
            <Field label="Единица мощности"><select value={input.powerUnit} onChange={event => set('powerUnit', event.target.value as CableInput['powerUnit'])}>
              <option value="W">Вт</option><option value="kW">кВт</option>{input.supply !== 'dc' && <><option value="VA">ВА</option><option value="kVA">кВА</option></>}
            </select></Field>
          </div> : <NumberField label={guided ? 'Расчётный ток линии' : 'Ток нагрузки'} value={input.currentA} onChange={numeric('currentA')} unit="А"
            range={professional ? undefined : { min: 1, max: 100, step: 1 }} />}
          {!professional && input.loadMode === 'power' && <QuickChoices label="Быстрый выбор мощности"
            value={input.powerKind === 'input' ? input.powerUnit === 'W' ? input.power / 1000 : input.powerUnit === 'kW' ? input.power : null : null}
            choices={numericChoices(input.supply === 'dc' ? [0.05, 0.1, 0.25, 0.5] : [0.5, 1, 2, 3.5], 'кВт')}
            onChange={power => setInput(previous => ({ ...previous, power, powerUnit: 'kW', powerKind: 'input' }))} />}
          <NumberField label="Длина трассы" value={input.lengthM} onChange={numeric('lengthM')} unit="м" hint="В одном направлении"
            range={professional ? undefined : { min: 1, max: 100, step: 1 }} />
          <div className="field"><span>Материал жилы</span><Segmented label="Материал жилы">
            <button aria-pressed={input.material === 'copper'} onClick={() => setInput({ ...input, automaticConditionsConfirmed: false, material: 'copper', cableType: 'ВВГнг-LS' })}><span className="material-dot copper" /> Медь</button>
            <button aria-pressed={input.material === 'aluminium'} onClick={() => setInput({ ...input, automaticConditionsConfirmed: false, material: 'aluminium', cableType: 'АВВГ' })}><span className="material-dot aluminium" /> Алюминий</button>
          </Segmented></div>
          <Field label="Способ прокладки"><select value={input.installation} onChange={event => {
            const installation = event.target.value as CableInput['installation']
            setInput(previous => ({ ...previous, installation, automaticConditionsConfirmed: false }))
          }}>
            {INSTALLATION_METHODS.map(method => <option key={method.value} value={method.value}>{automatic
              ? AUTOMATIC_INSTALLATIONS[method.value as keyof typeof AUTOMATIC_INSTALLATIONS] ?? method.label : method.label}</option>)}
          </select></Field>
          {automatic && <>
            {input.supply !== 'dc' && purpose === 'motor' && <NumberField label="Коэффициент мощности" hint={purpose === 'motor'
              ? 'Укажите cos φ для рабочего режима. Введите рабочий ток или потребляемую мощность двигателя.' : 'Для активной нагрузки — 1. Для остальных используйте паспортный cos φ.'}
              value={input.powerFactor} onChange={value => setInput(previous => ({ ...previous, powerFactor: value ?? Number.NaN, automaticConditionsConfirmed: false }))} />}
            <details className="parameter-details">
              <summary>Условия и дополнительные параметры</summary>
              <NumberField label="Предел падения" value={input.maxDropPct} onChange={numeric('maxDropPct')} unit="%" hint="Порог для этой линии" range={{ min: 1, max: 10, step: 0.5 }} />
            <div className="two-fields">
              <Field label="Температура воздуха"><select value={input.ambientTempC} onChange={event => set('ambientTempC', Number(event.target.value))}>
                {![25, 30, 35, 40, 45, 50].includes(input.ambientTempC) && <option value={input.ambientTempC}>{format(input.ambientTempC, '°C')} · вне таблицы</option>}
                {[25, 30, 35, 40, 45, 50].map(value => <option key={value} value={value}>{value} °C</option>)}
              </select></Field>
              <Field label="Кабелей рядом"><select value={input.groupCount} onChange={event => {
                const groupCount = Number(event.target.value)
                setInput(previous => ({ ...previous, groupCount, automaticConditionsConfirmed: false }))
              }}>
                {Array.from(new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, input.groupCount])).filter(Number.isFinite).map(value =>
                  <option value={value} key={value}>{value === 1 ? 'Один кабель' : value}</option>)}
              </select></Field>
            </div>
            {input.supply !== 'dc' && purpose !== 'motor' && <NumberField label="Коэффициент мощности"
              hint="Для активной нагрузки — 1. Для остальных используйте паспортный cos φ."
              value={input.powerFactor} onChange={value => setInput(previous => ({ ...previous, powerFactor: value ?? Number.NaN, automaticConditionsConfirmed: false }))} />}
              <p className="small muted">Ползунки охватывают типовые диапазоны. Любое точное значение можно ввести в поле.</p>
            </details>
            {automatic.profile && <div className="catalogue-conditions">
              <p className="small"><strong>{format(input.ambientTempC, '°C')} · кабелей: {input.groupCount}{input.supply !== 'dc' && ` · cos φ ${format(input.powerFactor)}`}</strong></p>
              <p className="small">{input.installation === 'open' ? 'Кабель закреплён на поверхности стены, без трубы и теплоизоляции. Соседние кабели одинаково нагружены и лежат вплотную в один слой.'
                : input.installation === 'pipe' ? 'В трубе на деревянной или кирпичной стене лежит один кабель. Рядом нет других кабелей и теплоизоляции. Труба без прямого нагрева солнцем и непроветриваемых вертикальных участков.'
                : 'Один кабель в трубе внутри теплоизолированной стены. Тепло отводится только через внутреннюю обшивку с теплопередачей от 10 Вт/(м²·К).'}
                {' '}Стационарный многожильный силовой кабель с ПВХ-изоляцией на 70 °C, без брони, жилы класса 1 или 2.{input.supply !== 'dc' && ' 50 Гц, без значимых гармоник, нагрузка активная или индуктивная.'}
                {input.supply === 'ac3' && ' Нагрузка по фазам симметрична, тока в нейтрали нет.'}
                {input.material === 'aluminium' && ' Электротехнический алюминий вне жилого здания. Оконцеватели испытаны для алюминиевых жил.'}</p>
              <label className="catalogue-confirm small"><input type="checkbox" checked={input.automaticConditionsConfirmed === true}
                onChange={event => set('automaticConditionsConfirmed', event.target.checked)} /> Эти условия подходят моей линии</label>
            </div>}
          </>}
          {input.loadMode === 'power' && <details className="parameter-details"><summary>Примеры нагрузки</summary>
            <Field label="Пример нагрузки" hint="Примерная потребляемая мощность. Сверьте с паспортом."><select value={preset} onChange={event => {
              const found = presets.find(([name]) => name === event.target.value)
              setPreset(event.target.value)
              if (found) setInput({ ...input, power: found[1], powerUnit: 'kW', powerKind: 'input' })
            }}><option value="">Выбрать оборудование</option>{presets.map(([name]) => <option key={name}>{name}</option>)}</select></Field>
          </details>}
          {professional && <>
          <NumberField label="Предел падения" value={input.maxDropPct} onChange={numeric('maxDropPct')} unit="%" />
          <Field label="Исполнение из справочника">
            <select value={catalogue?.id ?? ''} onChange={event => {
              const id = event.target.value
              setInput(previous => applyCatalogueCable(previous, id))
            }}>
              <option value="">Ручной выбор параметров</option>
              {CATALOGUE_CABLES.map(cable => <option value={cable.id} key={cable.id}>{cable.name}</option>)}
            </select>
          </Field>
          {catalogue && <div className="catalogue-conditions">
            <p className="small">{catalogue.conditions}</p>
            <label className="catalogue-confirm small"><input type="checkbox" checked={input.catalogueConditionsConfirmed === true}
              onChange={event => set('catalogueConditionsConfirmed', event.target.checked)} /> Условия моей трассы совпадают</label>
            {catalogue.usesGostWiringStandard && catalogue.material === 'copper' && catalogue.supply !== 'dc' && <Field label="Тип сети жилого здания">
              <select value={input.residentialCircuit ?? 'general'} onChange={event => set('residentialCircuit', event.target.value as CableInput['residentialCircuit'])}>
                <option value="general">Общий базовый минимум</option>
                <option value="lighting">Групповая линия освещения</option>
                <option value="socket">Розеточная групповая линия</option>
                {input.supply === 'ac1' && <option value="cooker">Отдельная линия однофазной электроплиты</option>}
              </select>
            </Field>}
            <p className="small muted"><a href={catalogue.url} target="_blank" rel="noreferrer">Документ по исполнению</a>{catalogue.usesGostWiringStandard && <> · <a href="https://protect.gost.ru/gost/details/9ad936e3-1370-4745-a211-ad1c7737bb68" target="_blank" rel="noreferrer">ГОСТ по прокладке</a></>}</p>
          </div>}
            <div className="two-fields">
              <Field label="Марка кабеля"><select value={input.cableType} onChange={event => set('cableType', event.target.value)}>{[...new Set([input.cableType, ...cableTypes])].map(type => <option key={type}>{type}</option>)}</select></Field>
              <Field label="Изоляция"><select value={input.insulation} onChange={event => set('insulation', event.target.value as CableInput['insulation'])}>
                <option value="pvc">ПВХ</option><option value="xlpe">СПЭ</option><option value="rubber">Резина</option><option value="other">Другая</option></select></Field>
              {input.loadMode === 'power' && <Field label="Вид активной мощности"><select value={input.powerKind} onChange={event => set('powerKind', event.target.value as CableInput['powerKind'])}><option value="input">Потребляемая</option><option value="output">Полезная выходная</option></select></Field>}
              <Field label="Назначение цепи"><select value={input.circuitUse} onChange={event => set('circuitUse', event.target.value as CableInput['circuitUse'])}><option value="fixed-power">Стационарная силовая</option><option value="lighting">Освещение</option><option value="other">Другая</option></select></Field>
              {fields.filter(([key]) => input.supply !== 'dc' || key !== 'powerFactor').map(([key, label, hint, unit]) => <NumberField key={key} label={label} value={input[key]} onChange={numeric(key)} hint={key === 'simultaneity' && input.loadMode === 'current' ? 'К введённому току коэффициент не применяется.' : hint} unit={unit} />)}
              {input.supply !== 'dc' && <>
                <NumberField label="Реактивное сопротивление" hint="Одной жилы на частоте сети" value={input.reactanceOhmKm} onChange={value => set('reactanceOhmKm', value)} unit="Ом/км" />
                <Field label="Характер нагрузки"><select value={input.powerFactorKind} onChange={event => set('powerFactorKind', event.target.value as CableInput['powerFactorKind'])}><option value="lagging">Индуктивная</option><option value="leading">Ёмкостная</option></select></Field>
              </>}
              <Field label="Заземление"><select value={input.earthing} onChange={event => set('earthing', event.target.value as CableInput['earthing'])}><option value="unknown">Не указано</option><option>TN</option><option>TT</option><option>IT</option></select></Field>
              {input.installation === 'ground' && <><NumberField label="Тепловое сопротивление грунта" value={input.soilResistivity} onChange={value => set('soilResistivity', value)} unit="К·м/Вт" /><NumberField label="Глубина прокладки" value={input.burialDepthM} onChange={value => set('burialDepthM', value)} unit="м" /></>}
            </div>
            <details className="parameter-details" id="breaker-passport"><summary><span>Паспорт автомата</span><ChevronDown size={16}/></summary><p className="muted small">Проверка перегрузки для введённого автомата. Характеристика и условия отключения требуют отдельных данных.</p>
              <NumberField label="Номинал In" unit="А" value={input.protection?.nominalA ?? null} onChange={value => set('protection', { operatingCurrentA: input.protection?.operatingCurrentA ?? Number.NaN, source: input.protection?.source ?? '', nominalA: value ?? Number.NaN })} />
              <NumberField label="Ток срабатывания I₂" unit="А" value={input.protection?.operatingCurrentA ?? null} onChange={value => set('protection', { nominalA: input.protection?.nominalA ?? Number.NaN, source: input.protection?.source ?? '', operatingCurrentA: value ?? Number.NaN })} />
              <Field label="Паспорт защитного устройства"><input value={input.protection?.source ?? ''} onChange={event => set('protection', { nominalA: input.protection?.nominalA ?? Number.NaN, operatingCurrentA: input.protection?.operatingCurrentA ?? Number.NaN, source: event.target.value })} /></Field>
            </details>
          <ProfileEditor input={input} onApply={value => set('verifiedProfile', value)} onClear={() => set('verifiedProfile', null)} />
          </>}
          {professional && <Field label="Пробное сечение" hint="Только для оценки падения напряжения при отсутствии подбора.">
            <select value={input.trialSectionMm2} onChange={event => set('trialSectionMm2', Number(event.target.value))}>
              {STANDARD_SECTIONS.map(section => <option key={section} value={section}>{format(section, 'мм²')}</option>)}
            </select>
          </Field>}
        </div>
      </section>

      <div className="results-stack">
        <section className="panel result-panel cable-section" id="cable-result" tabIndex={-1} aria-labelledby="cable-result-title" aria-live="polite">
          <div className="panel-heading"><span className="leading-icon"><Activity size={18}/></span><div><h2 id="cable-result-title">Результаты расчёта</h2></div></div>
          <div className="hero-result">
            <div><div className="hero-label">Предварительное сечение</div><strong data-testid="recommended-section">{format(preliminarySection)}</strong> <span className="hero-unit">мм²</span></div>
            <div className="hero-side"><span className="status-pill"><CircleAlert size={14} />{preliminarySection !== null ? 'Предварительный расчёт' : result.status === 'invalid' ? 'Проверьте ввод' : result.status === 'no-fit' ? 'Сечение не найдено' : 'Частичный расчёт'}</span>
            <p>{automatic ? autoSection !== null ? 'По нагреву, нормативному минимуму и падению напряжения' : 'Сечение не подобрано'
              : result.limitingFactors.length ? result.limitingFactors.join(', ') : result.profileCandidateSection !== null
                ? `Кандидат по доступным данным — ${format(result.profileCandidateSection, 'мм²')}`
                : metrics?.sectionMm2 ? `Оценка параметров для ${format(metrics.sectionMm2, 'мм²')}` : 'Укажите данные кабеля и трассы'}</p></div>
          </div>
          {automatic && autoSection === null && <div className="guided-hint small">
            <p>{automaticHint}</p>
            {valid && trialDrop != null && <p><strong>Оценка падения напряжения:</strong> {format(trialDrop, '%')} при пробном сечении {format(input.trialSectionMm2, 'мм²')}. {input.supply === 'dc' ? 'Использовано расчётное сопротивление материала.' : 'Использованы справочные параметры приложения G.'} Допустимость этого сечения не подтверждена.</p>}
            {valid && <Field label="Пробное сечение"><select value={input.trialSectionMm2} onChange={event => set('trialSectionMm2', Number(event.target.value))}>
              {STANDARD_SECTIONS.map(section => <option key={section} value={section}>{format(section, 'мм²')}</option>)}
            </select></Field>}
            {valid && trialDrop == null && <p>Для оценки падения напряжения с таким коэффициентом мощности нужны параметры линии. Уточните их в профессиональном режиме.</p>}
          </div>}
          {result.profileSource && <dl className="result-list selection-minima">
            <div><dt>По нагреву</dt><dd>{format(result.thermalSection, 'мм²')}</dd></div>
            <div><dt>{result.voltageSection === null && result.estimatedVoltageSection !== null ? 'По падению, оценка' : 'По падению'}</dt><dd>{format(result.voltageSection ?? result.estimatedVoltageSection, 'мм²')}</dd></div>
            <div><dt>Нормативный минимум</dt><dd>{format(result.normativeSection, 'мм²')}</dd></div>
          </dl>}
          <div className="metric-grid">
            {[
              ['Расчётный ток', format(result.designCurrentA, 'А'), Zap],
              ...(metrics ? [
                ['Падение напряжения', format(metrics.voltageDropPct, '%'), Activity],
                ['Ток кабеля Iz', format(metrics.ampacityA, 'А'), Gauge],
                ['Потери мощности', format(metrics.powerLossW, 'Вт'), PlugZap],
              ] as const : []),
            ].map(([label, value, Icon]) => {
              const ItemIcon = Icon as typeof Zap
              return <div className="metric" key={String(label)}><span><ItemIcon size={15}/>{String(label)}</span><strong>{String(value)}</strong></div>
            })}
          </div>
          {result.errors.length > 0 && <div className="warning-block error-block" role="alert"><CircleAlert size={18}/><div><strong>Проверьте параметры</strong><ul>{result.errors.map(error => <li key={error}>{error}</li>)}</ul></div></div>}
          {valid && <div className="warning-block"><CircleAlert size={18}/><div><strong>Предварительная инженерная оценка</strong><p>Проверка КЗ не выполнена. Для проектирования требуется независимая проверка.</p>
            {!automatic && result.recommendedSection === null && incompleteChecks.length > 0 &&
              <ul>{incompleteChecks.map(check => <li key={check.id}>{check.detail}</li>)}</ul>}
          </div></div>}
          {neighbours.length > 0 && <div className="selection-minima">
            <h3>Сравнение соседних сечений</h3>
            <table className="chart-table"><thead><tr><th scope="col">Сечение</th><th scope="col">Допустимый ток</th><th scope="col">Падение</th></tr></thead>
              <tbody>{neighbours.map(section => {
                const neighbour = evaluateSection(calculationInput, section)
                return <tr key={section} aria-current={section === autoSection ? 'true' : undefined}>
                  <th scope="row">{format(section, 'мм²')}{section === autoSection && ' · выбрано'}</th>
                  <td>{format(neighbour?.ampacityA, 'А')}</td><td>{format(neighbour?.voltageDropPct, '%')}</td>
                </tr>
              })}</tbody>
            </table>
          </div>}
          <details className="result-details" open={professional}><summary><span>Подробнее о расчёте</span><ChevronDown size={16}/></summary>
            {automatic && activeCatalogue && <>
              <p className="small"><strong>Профиль:</strong> {activeCatalogue.name}. Напряжение {format(input.voltageV, 'В')}, жил всего: {activeCatalogue.cores}, длина в одну сторону. {input.supply !== 'dc' && `50 Гц, cos φ = ${format(input.powerFactor)}. Падение напряжения оценено по приложению G.`}</p>
              <p className="small">Падение DC рассчитывается как 2 × I × R × L. Для однофазной AC применяется 2 × I × L × (R cos φ + X sin φ), для симметричной трёхфазной — √3 вместо 2. Здесь R и X приведены к единице длины.</p>
              <p className="small">Температура жилы 70 °C принята для оценки сопротивления. Предел падения относится к этой линии, допустимое отклонение от ввода до нагрузки проверяется отдельно.</p>
              <p className="small"><a href={activeCatalogue.url} target="_blank" rel="noreferrer">Карточка Росстандарта</a> · <a href="https://files.stroyinf.ru/Data/524/52467.pdf#page=5" target="_blank" rel="noreferrer">Текст ГОСТ</a></p>
              <p className="small">Ещё нужны проверки: пригодность конкретного кабеля и оконцевателей, защита от перегрузки, КЗ и автоматическое отключение.{purpose === 'motor' && ' Проверьте пусковой режим двигателя.'}</p>
            </>}
            {result.minimumSource && <p className="small">Нормативный минимум: {result.minimumSource}.</p>}
            <dl className="result-list">{[
              ['Ток нагрузки без запаса', format(result.loadCurrentA, 'А')], ['Сечение по нагреву', format(result.thermalSection, 'мм²')],
              ['Сечение по падению', format(result.voltageSection, 'мм²')], ['Нормативный минимум', format(result.normativeSection, 'мм²')],
              ['Оценка сечения по приложению G', format(result.estimatedVoltageSection, 'мм²')],
              ['Падение напряжения', format(metrics?.voltageDropV, 'В')], ['Напряжение на нагрузке', format(metrics?.endVoltageV, 'В')],
              ['Сопротивление одной жилы', format(metrics?.conductorResistanceOhm, 'Ом')], ['Загрузка кабеля', format(metrics?.utilizationPct, '%')],
              ['Макс. длина по падению', format(metrics?.maxLengthM, 'м')], ['Номинал по проверке перегрузки', format(result.breaker?.nominalA, 'А')],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
            {result.checks.map(check => <div className="check-result" data-status={check.status} key={check.id}><strong>{check.label} · {checksLabels[check.status] ?? check.status}</strong><p>{check.detail}</p></div>)}
            {result.profileSource && <p className="small muted">{result.profileSource} {result.profileConditions}</p>}
            {result.warnings.length > 0 && <ul className="small muted">{result.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
          </details>
        </section>

        <section className="panel line-panel">
          <div className="panel-heading"><span className="leading-icon"><Cable size={18}/></span><div><h2>Схема линии</h2><p>Нажмите на элемент, чтобы перейти к параметрам</p></div></div>
          <div className="line-diagram">
            {([
              [UtilityPole, 'Источник', format(input.voltageV, 'В'), '#parameters-heading'],
              [SlidersHorizontal, 'Автомат', format(result.breaker?.nominalA, 'А'), '#breaker-passport'],
              [Cable, 'Кабель', `${format(input.lengthM, 'м')} · ${format(metrics?.sectionMm2, 'мм²')}`, professional ? '#passport' : '#parameters-heading'],
              [PlugZap, 'Нагрузка', `${format(result.loadCurrentA, 'А')} · ΔU ${format(metrics?.voltageDropPct, '%')}`, '#parameters-heading'],
            ] as const).map(([Icon, name, value, target], index) => <div className="diagram-cell" key={name}>
              {index > 0 && <ArrowRight className="diagram-arrow" size={16} aria-hidden="true"/>}
              <button onClick={() => {
                if (target === '#breaker-passport') toggleProfessional(true)
                requestAnimationFrame(() => {
                  const element = document.querySelector(target)
                  if (element instanceof HTMLDetailsElement) element.open = true
                  element?.scrollIntoView({ block: 'center', behavior: 'smooth' })
                })
              }}><span className="diagram-icon"><Icon size={20}/></span><strong>{name}</strong><small>{value}</small></button>
            </div>)}
          </div>
        </section>

        <section className="panel chart-panel">
          <div className="panel-heading"><span className="leading-icon"><Activity size={18}/></span><div><h2>Графики линии</h2><p>Зависимости при текущих параметрах</p></div></div>
          <Segmented label="График">
            {([['drop', 'Падение по длине'], ['loss', 'Потери'], ['sections', 'Сечения'], ['conditions', 'Прокладка']] as const).map(([id, label]) => <button key={id} aria-pressed={chart === id} onClick={() => { setChart(id); if (id === 'conditions') loadSavedProfiles() }}>{label}</button>)}
          </Segmented>
          {chartData.some(point => point.y !== null) ? <>
            <DeferredChart data={chartData} unit={chart === 'conditions' ? 'А' : chart === 'loss' ? 'Вт' : '%'}
              label={chart === 'conditions' ? 'Допустимый ток' : chart === 'loss' ? 'Потери' : 'Падение'} />
            <details className="result-details"><summary>Значения графика</summary><table className="chart-table"><thead><tr><th>{chart === 'conditions' ? 'Способ прокладки' : chart === 'drop' ? 'Длина, м' : 'Сечение, мм²'}</th><th>{chart === 'conditions' ? 'Допустимый ток, А' : chart === 'loss' ? 'Потери, Вт' : 'Падение, %'}</th></tr></thead><tbody>{chartData.map((point, index) => <tr key={index}><td>{point.x}</td><td>{format(point.y)}</td></tr>)}</tbody></table></details>
          </> : <p className="chart-empty">{chart === 'conditions' ? 'Сохраните в истории варианты того же кабеля с паспортными токами для двух или более способов прокладки.' : 'График появится, когда будут доступны расчётные параметры линии.'}</p>}
        </section>

        <section className="panel actions-panel">
          <h2>Отчёт и сохранение</h2>
          <div className="action-row">
            <button className="button primary" disabled={!valid} onClick={() => action(() => saveHistory({ calculatorId: 'cable', title: 'Подбор сечения кабеля', input: savedInput, snapshot: { version: __APP_VERSION__, dataVersion, result }, summary: preliminarySection !== null ? format(preliminarySection, 'мм²') : `Оценка · ${format(result.designCurrentA, 'А')}` }), 'Расчёт сохранён в истории.')}><Save size={16}/> Сохранить</button>
            <button className="button" disabled={!valid} onClick={() => action(() => copyReport(report), 'Отчёт скопирован.')}><Clipboard size={16}/> Копировать</button>
            <button className="button" disabled={!valid} onClick={async () => {
              try {
                const state = await shareReport(report, createShareUrl('cable', savedInput))
                setNotice(state === 'cancelled' ? '' : state === 'copied' ? 'Ссылка скопирована.' : 'Расчёт отправлен.')
              } catch { setNotice('Не удалось подготовить ссылку. Проверьте разрешения браузера или выгрузите PDF.') }
            }}><Share2 size={16}/> Поделиться</button>
            <button className="button" disabled={!valid} onClick={() => action(() => downloadPdf(report), 'PDF подготовлен.')}><Download size={16}/> PDF</button>
            <button className="button" disabled={!valid} onClick={() => action(() => downloadCsv(report), 'CSV подготовлен.')}>CSV</button>
            <button className="button" disabled={!valid} onClick={() => window.print()}><Printer size={16}/> Печать</button>
          </div>
          <p role="status" className="small action-notice">{notice && <><Check size={14}/> {notice}</>}</p>
        </section>
      </div>
    </div>
    <nav className="cable-mobile-jump" aria-label="Разделы расчёта">
      <button className="button" onClick={() => goToSection('cable-parameters')}><ChevronUp size={16}/> Параметры</button>
      <button className="button primary" onClick={() => goToSection('cable-result')}><ChevronDown size={16}/> Результаты</button>
    </nav>
  </div>
}

declare const __APP_VERSION__: string
