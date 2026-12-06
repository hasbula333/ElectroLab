import { useState } from 'react'
import { Plus } from 'lucide-react'
import { INSTALLATION_METHODS } from '../engineering'
import { Field, format, NumberField } from '../ui'
import { householdAppliances, householdLine, type HouseholdLine, type HouseholdLoad } from './appliance-plan'

type Load = HouseholdLoad & { id: string }
const newLoad = (): Load => ({ id: crypto.randomUUID(), name: householdAppliances[0], mode: 'current', value: null, count: 1 })

export default function AppliancePlan() {
  const [loads, setLoads] = useState<Load[]>(() => [newLoad()])
  const [line, setLine] = useState<Omit<HouseholdLine, 'loads' | 'cooker' | 'protection'>>({
    powerFactor: null, distanceM: null, installation: 'open', confirmed: false,
  })
  const [cooker, setCooker] = useState(false)
  const [nominal, setNominal] = useState<number | null>(null)
  const [operating, setOperating] = useState<number | null>(null)
  const [deviceSource, setDeviceSource] = useState('')
  const dedicatedCooker = loads.length === 1 && loads[0]?.name === 'Электроплита' && loads[0]?.count === 1
  const result = householdLine({
    ...line, loads, cooker: dedicatedCooker && cooker,
    protection: nominal !== null && operating !== null ? { nominalA: nominal, operatingCurrentA: operating, source: deviceSource } : null,
  })
  function updateLoad(load: Load) {
    setLoads(previous => previous.map(item => item.id === load.id ? load : item))
  }
  return <div className="calculator-grid led-plan">
    <section className="panel parameters module-parameters control-stack" aria-label="Бытовые приборы">
      <h2>Одновременно работающие приборы</h2>
      <p className="small muted">Сценарий оценивает одну однофазную линию 230 В. Вводите потребляемую мощность или рабочий ток с таблички прибора.</p>
      {loads.map((load, index) => <fieldset className="led-fields" key={load.id}><legend>Прибор {index + 1}</legend>
        <Field label="Оборудование"><select value={load.name} onChange={event => {
          updateLoad({ ...load, name: event.target.value, value: null })
          setCooker(false)
        }}>{householdAppliances.map(name => <option key={name}>{name}</option>)}</select></Field>
        <div className="two-fields">
          <Field label="Что указано на табличке"><select value={load.mode} onChange={event => updateLoad({ ...load, mode: event.target.value as Load['mode'], value: null })}>
            <option value="current">Рабочий ток</option><option value="power">Входная мощность</option>
          </select></Field>
          <NumberField label="Количество" range={{ min: 1, max: 10, step: 1 }} value={load.count} onChange={count => updateLoad({ ...load, count })} />
          <NumberField key={load.mode} label={load.mode === 'current' ? 'Рабочий ток' : 'Входная мощность'}
            unit={load.mode === 'current' ? 'А' : 'Вт'}
            range={load.mode === 'current' ? { min: 0.5, max: 32, step: 0.5 } : { min: 50, max: 4000, step: 50 }} value={load.value} onChange={value => updateLoad({ ...load, value })} />
        </div>
        {loads.length > 1 && <button className="button small" onClick={() => setLoads(previous => previous.filter(item => item.id !== load.id))}>Убрать прибор {index + 1}</button>}
      </fieldset>)}
      <button className="button" onClick={() => setLoads(previous => [...previous, newLoad()])}><Plus size={16}/> Добавить прибор</button>
      {dedicatedCooker && <label className="catalogue-confirm small"><input type="checkbox" checked={cooker} onChange={event => setCooker(event.target.checked)} />Это отдельная линия однофазной электроплиты</label>}
      <div className="two-fields">
        <NumberField label="Длина от щита" unit="м" range={{ min: 1, max: 100, step: 1 }} value={line.distanceM} onChange={distanceM => setLine({ ...line, distanceM })} />
        <Field label="Способ прокладки"><select value={line.installation} onChange={event => setLine({ ...line, installation: event.target.value as HouseholdLine['installation'], confirmed: false })}>
          {INSTALLATION_METHODS.map(method => <option key={method.value} value={method.value}>{method.label}</option>)}
        </select></Field>
      </div>
      {(line.installation === 'open' || line.installation === 'pipe') && <label className="catalogue-confirm small"><input type="checkbox" checked={line.confirmed} onChange={event => setLine({ ...line, confirmed: event.target.checked })} />
        Один ККЗ ВВГ-Пнг(А)-LSLTx, 3 жилы, воздух до 30 °C, без теплоизоляции. {line.installation === 'open' ? 'Кабель закреплён прямо на стене без трубы.' : 'Кабель внутри трубы, закреплённой прямо на деревянной или кирпичной стене, без гофры и соседних цепей.'} Ток близок к синусоидальному и не опережает напряжение.</label>}
      <details className="parameter-details" open={!loads.every(load => load.mode === 'current') || undefined}>
        <summary>Коэффициент мощности и защита</summary>
        <NumberField label="Коэффициент мощности" hint="Один известный коэффициент для всех приборов. Для неодинаковых нагрузок используйте профессиональный расчёт." value={line.powerFactor} onChange={powerFactor => setLine({ ...line, powerFactor })} />
        <details className="parameter-details"><summary>Профессиональный · данные автомата</summary><div className="two-fields">
          <NumberField label="Номинал автомата In" unit="А" value={nominal} onChange={setNominal} />
          <NumberField label="Ток срабатывания автомата I₂" unit="А" value={operating} onChange={setOperating} />
        </div>
        <Field label="Документ на автомат"><input value={deviceSource} onChange={event => setDeviceSource(event.target.value)} /></Field></details>
      </details>
    </section>
    <section className="panel result-panel" aria-label="Результат бытовой линии" aria-live="polite">
      <div className="hero-result compact-result">
        <h3>Предварительное сечение</h3>
        <strong data-testid="household-section">{format(result.cable?.profileCandidateSection, 'мм²')}</strong>
      </div>
      {result.message && <p className="small guided-hint">{result.message}</p>}
      <dl className="result-list">
        <div><dt>Сумма рабочих токов</dt><dd data-testid="household-current">{format(result.current, 'А')}</dd></div>
        <div><dt>Длительно допустимый ток выбранного сечения</dt><dd>{format(result.cable?.profileCandidateSection != null ? result.cable.metrics?.ampacityA : null, 'А')}</dd></div>
        <div><dt>Номинал проверенного по перегрузке автомата</dt><dd>{format(result.cable?.breaker?.nominalA, 'А')}</dd></div>
      </dl>
      {result.cable?.profileSource && <details className="parameter-details"><summary>Подробнее о расчёте</summary>
        <p className="small"><a className="link-button" href={result.sourceUrl} target="_blank" rel="noreferrer">Сортамент ККЗ</a>. {result.cable.profileSource} {result.cable.minimumSource}.</p>
        <p className="small">{result.cable.profileConditions} Порог оценки падения напряжения 3%. Для иных условий используйте основной кабельный калькулятор.</p>
        <ul className="small">{result.cable.checks.map(check => <li key={check.id}>{check.label}. {check.detail}</li>)}</ul>
      </details>}
      <p className="warning-block">Пусковые токи, КЗ, отключение, необходимость отдельных линий и фактическую защиту проверяют отдельно. Перед монтажом нужна независимая инженерная проверка.</p>
    </section>
  </div>
}
