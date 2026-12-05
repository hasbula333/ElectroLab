import { useState } from 'react'
import {
  searchCableReferences,
  standardsCatalog,
  type CableProperties,
} from './data'
import { referenceAccessCheck } from './profiles'
import './reference.css'

const properties: [keyof CableProperties, string][] = [
  ['conductor', 'Материал и класс жилы'],
  ['insulation', 'Изоляция'],
  ['sheath', 'Оболочка'],
  ['voltage', 'Рабочее напряжение'],
  ['temperature', 'Допустимая температура жилы'],
  ['sections', 'Жилы и сечение'],
  ['dcResistance', 'Сопротивление жилы постоянному току при 20 °C'],
  ['currentRating', 'Токовая нагрузка в условиях источника'],
  ['application', 'Область применения'],
  ['limitations', 'Ограничения использования'],
  ['installation', 'Допустимые способы прокладки'],
]

function ProfileProperties({ values }: { values: CableProperties }) {
  return (
    <dl className="cable-reference__properties">
      {properties.filter(([key]) => values[key]).map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{values[key]}</dd>
        </div>
      ))}
    </dl>
  )
}

export default function CableReference() {
  const [query, setQuery] = useState('')
  const cables = searchCableReferences(query)

  return (
    <section className="cable-reference" aria-labelledby="cable-reference-title">
      <header className="cable-reference__header">
        <h1 id="cable-reference-title">Справочник кабелей</h1>
        <p>Марки кабелей и проводов, параметры для проверки и источники паспортных данных.</p>
      </header>

      <aside className="cable-reference__notice">
        <strong>Данные по конкретным исполнениям</strong>
        <p>Источники проверены {referenceAccessCheck} Перед применением сверьте изготовителя,
          маркировку, число жил и условия прокладки с паспортом вашего изделия.</p>
      </aside>

      <div className="cable-reference__filters">
        <label htmlFor="cable-reference-search">Поиск по марке, изготовителю или документу</label>
        <input
          id="cable-reference-search"
          value={query}
          type="search"
          placeholder="Например, ВВГнг-LS"
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      {cables.length === 0 && <p role="status">По этому запросу марки не найдены.</p>}

      <div className="cable-reference__list">
        {cables.map((cable) => (
          <details className="cable-reference__entry" key={cable.id}>
            <summary>
              <span className="cable-reference__heading">
                <strong>{cable.label}</strong>
                <span>{cable.description}</span>
              </span>
              <span className="cable-reference__chevron" aria-hidden="true" />
            </summary>
            <div className="cable-reference__entry-body">
              {cable.profiles.length === 0 && <p>Для характеристик нужен паспорт изделия.</p>}
              {cable.profiles.map((profile) => (
                <section key={profile.label + profile.manufacturer} className="cable-reference__profile">
                  <h2>{profile.label}</h2>
                  <p className="cable-reference__manufacturer">{profile.manufacturer}</p>
                  <ProfileProperties values={profile.properties} />
                  <div className="cable-reference__sources">
                    <a href={profile.url} target="_blank" rel="noreferrer">{profile.edition}</a>
                    <span>{profile.locator}</span>
                    {profile.supplementarySource && (
                      <a href={profile.supplementarySource.url} target="_blank" rel="noreferrer">
                        {profile.supplementarySource.title}
                      </a>
                    )}
                  </div>
                  {profile.calculationProfiles && (
                    <div className="cable-reference__calculator-links">
                      {profile.calculationProfiles.map(({ id, label }) => (
                        <a key={id} className="cable-reference__calculator" href={`#/cable?catalogue=${id}`}>
                          {label ?? 'Выбрать в калькуляторе'}
                        </a>
                      ))}
                    </div>
                  )}
                </section>
              ))}
              <p>{cable.verify}</p>
              <div className="cable-reference__sources">
                <strong>Где искать паспорт и документ</strong>
                <span>{cable.standards.join(' · ')}</span>
                <div>
                  <a href={cable.catalog.url} target="_blank" rel="noreferrer">{cable.catalog.title}</a>
                  {cable.standards.some((standard) => standard.startsWith('ГОСТ')) && (
                    <a href={standardsCatalog} target="_blank" rel="noreferrer">Фонд стандартов</a>
                  )}
                  {cable.standards.some((standard) => standard.startsWith('DIN VDE')) && (
                    <a href="https://www.vde-verlag.de/" target="_blank" rel="noreferrer">Каталог VDE</a>
                  )}
                </div>
              </div>
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
