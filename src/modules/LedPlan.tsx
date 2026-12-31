import { useState } from 'react'
import { ArrowRight, Cable, Lightbulb, Plug, Plus, Zap } from 'lucide-react'
import { INSTALLATION_METHODS } from '../engineering'
import { Field, format, NumberField, numericChoices, QuickChoices } from '../ui'
import { calculateLedMains, calculateLedSupply, ledVoltages, type calculateLedBranch, type LedBranch, type LedFeed, type LedMains, type LedVoltage } from './led-plan'
import { conductorChoices } from './controls'
import './led-plan.css'

type Branch = LedBranch & { id: string }
interface Supply {
  id: string
  voltage: LedVoltage
  reservePct: number | null
  branches: Branch[]
  mains: LedMains | null
}

const newFeed = (): LedFeed => ({ distanceM: null, material: 'copper', installation: 'open', confirmed: false, dropLimitPct: 3 })
const newBranch = (): Branch => ({ id: crypto.randomUUID(), lengthM: null, wattsPerMetre: null, feed: newFeed() })
const newSupply = (): Supply => ({ id: crypto.randomUUID(), voltage: 12, reservePct: 25, branches: [newBranch()], mains: null })

function FeedFields({ value, change, mains = false }: { value: LedFeed; change: (feed: LedFeed) => void; mains?: boolean }) {
  return <>
    <div className="two-fields">
      <NumberField label={mains ? 'От щита до блока' : 'От блока до ленты'} unit="м" hint="В одном направлении" range={{ min: 0.5, max: 30, step: 0.5 }} value={value.distanceM} onChange={distanceM => change({ ...value, distanceM })} />
      <Field label="Условия прокладки">
        <select value={value.installation} onChange={event => change({ ...value, installation: event.target.value as LedFeed['installation'], confirmed: false })}>
          {INSTALLATION_METHODS.map(method => <option value={method.value} key={method.value}>{method.value === 'open' ? 'Открыто на стене' : method.label}</option>)}
        </select>
      </Field>
    </div>
    <QuickChoices label="Материал питающего провода" value={value.material} choices={conductorChoices}
      onChange={material => change({ ...value, material, confirmed: false })}/>
    {value.installation === 'open' && value.material === 'copper' && <label className="catalogue-confirm small led-confirm">
      <input type="checkbox" checked={value.confirmed} onChange={event => change({ ...value, confirmed: event.target.checked })} />
      <span>{mains ? 'ККЗ ВВГ-Пнг(А)-LSLTx' : 'ККЗ ВВГ-П'}, 3 жилы. Один кабель на стене, воздух до 30 °C, без трубы и теплоизоляции.</span>
    </label>}
    <details className="parameter-details"><summary>Подробнее о расчёте линии</summary>
      <NumberField label="Предел падения напряжения" unit="%" value={value.dropLimitPct} onChange={dropLimitPct => change({ ...value, dropLimitPct })} />
      <p className="small muted">Начальный порог 3% используется для оценки. Уточните допустимое напряжение по документации оборудования.</p>
    </details>
  </>
}

type Cable = NonNullable<ReturnType<typeof calculateLedBranch>>['cable']

function CableSource({ cable }: { cable: Cable }) {
  return cable.source && <p className="small"><a className="link-button" href={cable.url} target="_blank" rel="noreferrer">Источник профиля</a> · {cable.source} {cable.minimumSource} {cable.conditions}</p>
}

function SupplyPanel({ supply, index, change, remove }: { supply: Supply; index: number; change: (supply: Supply) => void; remove?: () => void }) {
  const values = calculateLedSupply(supply.voltage, supply.branches, supply.reservePct)
  const mains = supply.mains
  const mainsResult = mains ? calculateLedMains(values.requiredW, mains, values.lossesComplete) : null
  const supplyTitle = `Блок питания ${index + 1}`
  return <section className="led-supply" aria-label={supplyTitle}>
    <div className="led-title"><h2>{supplyTitle}</h2>{remove && <button className="button small" onClick={remove}>Удалить блок {index + 1}</button>}</div>
    <div className="calculator-grid">
      <div className="panel parameters module-parameters control-stack">
        <div className="field"><span>Напряжение ленты</span>
          <QuickChoices label="Напряжение ленты" value={supply.voltage} choices={numericChoices(ledVoltages, 'В')}
            onChange={voltage => change({ ...supply, voltage: voltage as LedVoltage })}/>
        </div>
        <details className="parameter-details"><summary>Запас мощности · {format(supply.reservePct, '%')}</summary>
          <NumberField label="Запас мощности" unit="%" value={supply.reservePct} onChange={reservePct => change({ ...supply, reservePct })}
            range={{ min: 0, max: 50, step: 1 }}/>
        </details>
        {supply.branches.map((branch, n) => {
          const setBranch = (updated: Branch) => change({ ...supply, branches: supply.branches.map(item => item.id === branch.id ? updated : item) })
          return <fieldset key={branch.id} className="led-fields"><legend>Участок {n + 1}</legend>
            <div className="two-fields">
              <NumberField label="Длина ленты" unit="м" range={{ min: 0.5, max: 20, step: 0.5 }} value={branch.lengthM} onChange={lengthM => setBranch({ ...branch, lengthM })} />
              <NumberField label="Мощность одного метра" unit="Вт/м" range={{ min: 1, max: 30, step: 0.1 }} value={branch.wattsPerMetre} onChange={wattsPerMetre => setBranch({ ...branch, wattsPerMetre })} />
            </div>
            <FeedFields value={branch.feed} change={feed => setBranch({ ...branch, feed })} />
            {supply.branches.length > 1 && <button className="button small" onClick={() => change({ ...supply, branches: supply.branches.filter(item => item.id !== branch.id) })}>Удалить участок {n + 1}</button>}
          </fieldset>
        })}
        <button className="button" onClick={() => change({ ...supply, branches: [...supply.branches, newBranch()] })}><Plus size={16}/> Добавить участок</button>
        {!mains ? <button className="button" onClick={() => change({ ...supply, mains: { efficiencyPct: null, powerFactor: null, sinusoidalLagging: false, feed: newFeed() } })}>Рассчитать линию 230 В</button>
          : <fieldset className="led-fields"><legend>Входная линия 230 В</legend>
            <p className="small muted">Отдельная линия от щита до этого блока питания.</p>
            <div className="two-fields">
              <NumberField label="КПД блока питания" unit="%" value={mains.efficiencyPct} onChange={efficiencyPct => change({ ...supply, mains: { ...mains, efficiencyPct } })} />
              <NumberField label="Коэффициент мощности блока" value={mains.powerFactor} onChange={powerFactor => change({ ...supply, mains: { ...mains, powerFactor } })} />
            </div>
            <FeedFields mains value={mains.feed} change={feed => change({ ...supply, mains: { ...mains, feed } })} />
            <label className="catalogue-confirm small led-confirm"><input type="checkbox" checked={mains.sinusoidalLagging}
              onChange={event => change({ ...supply, mains: { ...mains, sinusoidalLagging: event.target.checked } })} />
              <span>По данным блока входной ток близок к синусоидальному и отстаёт по фазе либо совпадает с напряжением.</span>
            </label>
            <button className="button small" onClick={() => change({ ...supply, mains: null })}>Убрать расчёт 230 В</button>
          </fieldset>}
      </div>
      <div className="results-stack">
        <section className="panel result-panel" aria-live="polite">
          <div className="hero-result compact-result">
            <h3>Мощность блока с запасом</h3>
            <strong data-testid="led-required">{format(values.requiredW, 'Вт')}</strong>
          </div>
          <p>Ленты суммарно: {format(values.powerW, 'Вт')}</p>
          {values.requiredW !== null && !values.lossesComplete && <p className="small status-amber">Нижняя оценка. Потери непроверенных линий не учтены.</p>}
        </section>
        {mains && <section className="panel result-panel" aria-label="Результат линии 230 В">
          <h3>Входная линия 230 В</h3>
          <dl className="result-list">
            <div><dt>Входная мощность</dt><dd>{format(mainsResult?.activeW, 'Вт')}</dd></div>
            <div><dt>Входной ток</dt><dd data-testid="led-mains-current">{format(mainsResult?.currentA, 'А')}</dd></div>
            <div><dt>Предварительное сечение</dt><dd>{format(mainsResult?.cable?.section, 'мм²')}</dd></div>
            <div><dt>Оценка падения на линии</dt><dd>{format(mainsResult?.cable?.metrics?.voltageDropV, 'В')}</dd></div>
          </dl>
          <p className="small muted">{mainsResult ? mainsResult.cable?.reason ?? (!mains.sinusoidalLagging ? 'Для оценки сечения нужны данные о форме входного тока.' : !values.lossesComplete ? 'Показана нижняя оценка тока. Для подбора входной линии сначала уточните потери на выходных линиях.' : '')
            : 'Укажите КПД, коэффициент мощности и нагрузку блока. Для провода также нужны длина и условия прокладки.'}</p>
        </section>}
        {values.segments.map((result, n) => {
          const branch = supply.branches[n]!
          return <section className="panel result-panel" aria-label={`Результат участка ${n + 1}`} key={branch.id}>
            <div className="hero-result compact-result">
              <h3>Участок {n + 1} · предварительное сечение</h3>
              <strong data-testid="led-section">{format(result?.cable.section, 'мм²')}</strong>
            </div>
            <p className="small">{result?.cable.reason ?? (result ? '' : 'Укажите длину ленты и мощность одного метра.')}</p>
            <dl className="result-list">
              <div><dt>Мощность ленты</dt><dd>{format(result?.powerW, 'Вт')}</dd></div>
              <div><dt>Ток нагрузки</dt><dd>{format(result?.currentA, 'А')}</dd></div>
              <div><dt>Падение в питающем проводе</dt><dd>{format(result?.cable.metrics?.voltageDropV, 'В')}</dd></div>
              <div><dt>Потери в питающем проводе</dt><dd>{format(result?.cable.metrics?.powerLossW, 'Вт')}</dd></div>
              <div><dt>Напряжение на входе ленты</dt><dd>{format(result?.cable.metrics?.endVoltageV, 'В')}</dd></div>
            </dl>
            <details className="result-details"><summary>Схема питания</summary><div className="led-diagram" aria-label={`Схема питания участка ${n + 1}`}>
              <span><Zap size={18}/>Сеть 230 В<small>{format(mains?.feed.distanceM, 'м')} · {format(mainsResult?.cable?.section, 'мм²')}</small></span><ArrowRight size={14} aria-hidden="true"/>
              <span><Plug size={18}/>Блок питания<small>{supply.voltage} В · {format(values.requiredW, 'Вт')}</small></span><ArrowRight size={14} aria-hidden="true"/>
              <span><Cable size={18}/>Провод<small>{format(branch.feed.distanceM, 'м')} · {format(result?.cable.section, 'мм²')}</small></span><ArrowRight size={14} aria-hidden="true"/>
              <span><Lightbulb size={18}/>Лента<small>{format(branch.lengthM, 'м')} · {format(result?.powerW, 'Вт')}</small></span>
            </div></details>
          </section>
        })}
        <details className="panel result-panel led-details"><summary>Подробнее о расчёте</summary>
          <p className="small">Номинальный ток участка — мощность ленты, делённая на её напряжение. Блок рассчитан на сумму нагрузок и известных потерь проводов с указанным запасом. Каждый участок питается отдельной парой жил от своего блока. При общей трассе нескольких кабелей нужен отдельный учёт группировки.</p>
          <p className="small">Входной ток рассчитан при 230 В из требуемой выходной мощности, КПД и коэффициента мощности. Максимальный паспортный ток, пуск и защиту проверяют отдельно. Для AC падение оценивается по приложению G.</p>
          {values.segments.map((item, n) => item?.cable.source && <div key={supply.branches[n]?.id}><strong>Участок {n + 1}</strong><CableSource cable={item.cable}/></div>)}
          {mainsResult?.cable && <CableSource cable={mainsResult.cable}/>}
        </details>
      </div>
    </div>
  </section>
}

export default function LedPlan() {
  const [supplies, setSupplies] = useState<Supply[]>(() => [newSupply()])
  return <div className="led-plan">
    <p className="warning-block">Предварительный расчёт. Предельная длина непрерывной ленты, защита и пригодность для монтажа требуют паспортных данных и независимой инженерной проверки.</p>
    {supplies.map((supply, index) => <SupplyPanel key={supply.id} supply={supply} index={index}
      change={updated => setSupplies(current => current.map(item => item.id === supply.id ? updated : item))}
      remove={supplies.length > 1 ? () => setSupplies(current => current.filter(item => item.id !== supply.id)) : undefined}/>)}
    <button className="button primary" onClick={() => setSupplies(current => [...current, newSupply()])}><Plus size={16}/> Добавить блок питания</button>
  </div>
}
