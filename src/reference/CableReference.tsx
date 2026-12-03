import { useState } from 'react'
import {
  referenceAccessCheck,
  searchCableReferences,
  standardsCatalog,
  type CableProperties,
} from './data'
import './reference.css'

const properties: [keyof CableProperties, string][] = [
  ['conductor', 'Материал и класс жилы'],
  ['insulation', 'Изоляция'],
  ['sheath', 'Оболочка'],
  ['voltage', 'Рабочее напряжение'],
  ['temperature', 'Допустимая температура жилы'],
  ['sections', 'Доступные сечения'],
  ['application', 'Область применения'],
  ['limitations', 'Ограничения использования'],
  ['installation', 'Допустимые способы прокладки'],
]

function ProfileProperties({ values }: { values?: CableProperties }) {
  return (
    <dl className="cable-reference__properties">
      {properties.map(([key, label]) => (
        <div key={key}>
          <dt>{label}</dt>
          <dd>{values?.[key] ?? 'Требуется паспорт изделия'}</dd>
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
        <strong>Доступ к техническим источникам ограничен</strong>
        <p>При проверке {referenceAccessCheck} среда не получила доступ к каталогам производителей
          и Федеральному информационному фонду стандартов. Паспортные параметры показаны только
          для проверенных исполнений. Указанные обозначения документов служат для поиска.</p>
      </aside>

      <div className="cable-reference__filters">
        <label htmlFor="cable-reference-search">Поиск по марке или документу</label>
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
              {cable.profiles.length === 0 && (
                <>
                  <p className="cable-reference__status">Паспортные данные не подтверждены</p>
                  <ProfileProperties />
                </>
              )}
              {cable.profiles.map((profile) => (
                <section key={profile.url} className="cable-reference__profile">
                  <h2>{profile.edition}</h2>
                  <p>{profile.scope}</p>
                  <ProfileProperties values={profile.properties} />
                  <p>Проверено {profile.checkedAt}.{' '}
                    <a href={profile.url} target="_blank" rel="noreferrer">Технический источник</a>
                  </p>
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
