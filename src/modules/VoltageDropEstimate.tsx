import { useState } from 'react'
import { Activity, CircleAlert, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { DEFAULT_CABLE_INPUT, STANDARD_SECTIONS, type CableInput } from '../engineering'
import { estimateTrialDropPct } from '../engineering/cable'
import { Field, format, NumberField, QuickChoices } from '../ui'
import { conductorChoices } from './controls'

const supplies = [{ value: 'dc', label: 'DC' }, { value: 'ac1', label: '1 фаза' }, { value: 'ac3', label: '3 фазы' }] as const
const initial: CableInput = { ...DEFAULT_CABLE_INPUT, supply: 'dc', voltageV: 24, loadMode: 'current' }

export default function VoltageDropEstimate() {
  const [input, setInput] = useState(initial)
  const percent = estimateTrialDropPct(input)
  const volts = percent === null ? null : percent * input.voltageV / 100
  const outside = percent !== null && Math.abs(percent) >= 100
  const change = <K extends keyof CableInput>(key: K) => (value: CableInput[K]) => setInput(previous => ({ ...previous, [key]: value }))
  const edit = (key: 'voltageV' | 'currentA' | 'lengthM' | 'powerFactor') => (value: number | null) => change(key)(value ?? Number.NaN)

  return <div className="calculator-grid">
    <section className="panel parameters module-parameters">
      <div className="panel-heading"><span className="leading-icon"><SlidersHorizontal size={18}/></span><h2>Параметры линии</h2>
        <button type="button" className="icon-button" aria-label="Сбросить параметры" onClick={() => setInput(initial)}><RotateCcw size={17}/></button>
      </div>
      <div className="control-stack">
        <QuickChoices label="Тип сети" value={input.supply} choices={supplies} onChange={(supply) => setInput(previous => ({
          ...previous, supply, voltageV: supply === 'dc' ? 24 : supply === 'ac1' ? 230 : 400,
          cores: supply === 'ac3' ? 5 : 3, loadedCores: supply === 'ac3' ? 3 : 2,
        }))}/>
        <NumberField label="Напряжение" unit="В" value={input.voltageV} onChange={edit('voltageV')}
          hint={input.supply === 'ac3' ? 'Линейное напряжение' : undefined}
          quick={input.supply === 'dc' ? [5, 12, 24, 48] : input.supply === 'ac1' ? [220, 230] : [380, 400]}/>
        <div className="two-fields">
          <NumberField label="Ток нагрузки" unit="А" value={input.currentA} onChange={edit('currentA')} range={{ min: 1, max: 100, step: 1 }}/>
          <NumberField label="Длина трассы" unit="м" hint="В одном направлении" value={input.lengthM} onChange={edit('lengthM')} range={{ min: 1, max: 100, step: 1 }}/>
        </div>
        <QuickChoices label="Материал жилы" value={input.material} choices={conductorChoices} onChange={change('material')}/>
        <Field label="Сечение для оценки"><select value={input.trialSectionMm2} onChange={event => change('trialSectionMm2')(Number(event.target.value))}>
          {STANDARD_SECTIONS.map(section => <option key={section} value={section}>{format(section, 'мм²')}</option>)}
        </select></Field>
        {input.supply !== 'dc' && <NumberField label="Коэффициент мощности" hint="Для активной нагрузки — 1. Для остальных укажите известный cos φ."
          value={input.powerFactor} onChange={edit('powerFactor')} range={{ min: 0.1, max: 1, step: 0.01 }}/>}
      </div>
    </section>
    <section className="panel result-panel" aria-live="polite">
      <div className="panel-heading"><span className="leading-icon"><Activity size={18}/></span><h2>Результат</h2></div>
      <div className="hero-result compact-result"><h3>Оценка падения напряжения</h3>
        <strong data-testid="simple-drop">{format(volts, 'В')}</strong>
      </div>
      <dl className="result-list">
        <div><dt>Относительное падение</dt><dd>{format(percent, '%')}</dd></div>
        <div><dt>Напряжение на нагрузке</dt><dd>{format(!outside && volts !== null ? input.voltageV - volts : null, 'В')}</dd></div>
      </dl>
      {percent === null && <p className="inline-hint">Проверьте напряжение, ток, длину и коэффициент мощности.</p>}
      {outside && <p className="warning-block">Падение достигает напряжения питания. Проверьте исходные данные.</p>}
      <p className="warning-block"><CircleAlert size={18}/> Оценка для выбранного сечения. Нагрев, защита и допустимость кабеля не проверены.</p>
      <details className="result-details"><summary>Формулы и источники</summary>
        <p className="small">DC: ΔU = 2 × I × R для сопротивления одной жилы при принятой температуре 70 °C. AC: ΔU ≈ k × I × L × (r cos φ + x sin φ), где k равно 2 для одной фазы и √3 для трёх симметричных фаз.</p>
        <p className="small">Для AC используется приложение G ГОСТ Р 50571.5.52-2011. Допущения — синусоидальная активная или индуктивная нагрузка без значимых гармоник. Для DC сопротивление оценено по материалу жилы.</p>
        <a className="link-button small" href="https://files.stroyinf.ru/Data/524/52467.pdf#page=64" target="_blank" rel="noreferrer">Текст ГОСТ, приложение G</a>
      </details>
    </section>
  </div>
}
