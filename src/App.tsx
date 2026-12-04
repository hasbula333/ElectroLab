import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { BookOpen, Cable, Calculator, ChevronRight, CircleHelp, Clock3, Download, FolderOpen, Menu, Monitor, Moon, Scale, Star, Sun, WifiOff, X, Zap } from 'lucide-react'
import CableCalculator from './CableCalculator'
import { usePwa } from './pwa/usePwa'
import { readShareUrl } from './reports'
import { listFavorites, listHistory, removeHistory, setFavorite, type HistoryEntry } from './storage/db'
import { localGet, localSet } from './ui'

const Modules = lazy(() => import('./modules'))
const Projects = lazy(() => import('./projects/Projects'))
const CableReference = lazy(() => import('./reference/CableReference'))

const navigation = [
  { path: '/cable', title: 'Подбор сечения', icon: Cable },
  { path: '/calculators', title: 'Калькуляторы', icon: Calculator },
  { path: '/reference', title: 'Справочник кабелей', icon: BookOpen },
  { path: '/projects', title: 'Мой объект', icon: FolderOpen },
  { path: '/history', title: 'История расчётов', icon: Clock3 },
  { path: '/method', title: 'Методика расчётов', icon: CircleHelp },
]
const themeNames = { system: 'Системная', light: 'Светлая', dark: 'Тёмная' } as const
type Theme = keyof typeof themeNames
const availableThemes: Theme[] = ['system', 'light', 'dark']
const themeIcons = { system: Monitor, light: Sun, dark: Moon }

function currentRoute() {
  const hash = window.location.hash
  const path = hash.split('?')[0]?.slice(1) || '/cable'
  return { hash, path }
}

function Method() {
  return <section className="document-page">
    <div className="page-intro"><div><p className="breadcrumb">Справочные материалы</p><h1>Методика расчётов</h1><p>Формулы, исходные данные и границы расчётов.</p></div></div>
    <div className="panel document-panel">
      <h2>Расчёт тока</h2><p>Для DC используется I = P/U. Для однофазной сети I = P/(U × cos φ), для симметричной трёхфазной — I = P/(√3 × U × cos φ), где U — линейное напряжение. Для полной мощности множитель cos φ в знаменателе отсутствует. КПД применяется при пересчёте полезной мощности.</p>
      <h2>Сопротивление и потери</h2><p>R(T) = R20 × [1 + α × (T − 20)]. Если паспортное R20 отсутствует, расчёт ρ × L/S даёт ориентировочную оценку. Потери равны I²R на каждую нагруженную жилу. Расчётная температура жилы вводится пользователем.</p>
      <h2>Падение напряжения</h2><p>Для DC ΔU ≈ 2IR, для однофазного переменного тока ΔU ≈ 2I(R cos φ + X sin φ), для симметричного трёхфазного — √3I(R cos φ + X sin φ). R и X приведены к длине трассы одной жилы. Знак реактивной составляющей зависит от характера нагрузки.</p>
      <h2>Сечение и защита</h2><p>Предварительный выбор учитывает длительный допустимый ток, падение напряжения и применимый минимум. Условия перегрузки, отключения при КЗ, отключающей способности и термостойкости проверяются отдельно.</p>
      <h2>Статус нормативных данных</h2><p>Встроенные профили охватывают конкретные кабели и условия. Для прокладки C используются строки ГОСТ Р 50571.5.52-2011, а приложение G даёт справочную оценку отклонения. Для других условий можно ввести данные паспорта и применимого документа вручную.</p>
      <ul><li><a href="https://protect.gost.ru/">Федеральный информационный фонд стандартов</a></li><li><a href="https://webstore.iec.ch/">Каталог IEC</a></li><li><a href="https://minenergo.gov.ru/">Минэнерго России</a></li></ul>
      <div className="warning-block"><CircleHelp size={18}/><p>Версия {__APP_VERSION__} Beta. Перед использованием в проекте нужна независимая проверка квалифицированным специалистом.</p></div>
    </div>
  </section>
}

function History({ open }: { open: (entry: HistoryEntry) => void }) {
  const [items, setItems] = useState<HistoryEntry[]>([])
  const [compare, setCompare] = useState<string[]>([])
  const [status, setStatus] = useState('Загрузка истории…')
  useEffect(() => {
    let live = true
    void listHistory().then(entries => { if (live) { setItems(entries); setStatus('') } })
      .catch(() => { if (live) setStatus('История недоступна в этом браузере.') })
    return () => { live = false }
  }, [])
  const compared = compare.flatMap(id => items.filter(item => item.id === id))
  function inputRows(entry: HistoryEntry) {
    if (entry.calculatorId !== 'cable' || typeof entry.input !== 'object' || entry.input === null) return []
    const input = entry.input as Record<string, unknown>
    return [
      ['Напряжение, В', input.voltageV], ['Длина, м', input.lengthM], ['Материал', input.material === 'copper' ? 'Медь' : 'Алюминий'],
      ['Марка', input.cableType], ['Предел падения, %', input.maxDropPct],
    ].map(([label, value]) => `${label}: ${String(value ?? '—')}`)
  }
  async function remove(id: string) {
    try {
      await removeHistory(id)
      setItems(previous => previous.filter(entry => entry.id !== id))
      setCompare(previous => previous.filter(entry => entry !== id))
    } catch { setStatus('Не удалось удалить запись.') }
  }
  return <section>
    <div className="page-intro"><div><p className="breadcrumb">Рабочее пространство</p><h1>История расчётов</h1><p>Сохранённые варианты доступны на этом устройстве.</p></div></div>
    {status && <p role="status">{status}</p>}
    {!items.length && !status && <div className="panel empty-panel"><Clock3 size={28}/><h2>История пуста</h2><p>Сохраните расчёт, чтобы открыть его позже или сравнить с другим вариантом.</p><a className="button primary" href="#/cable">Открыть калькулятор <ChevronRight size={16}/></a></div>}
    {items.length > 0 && <div className="panel document-panel"><h2>Сохранённые расчёты</h2>
      <ul className="history-list">{items.map(entry => <li key={entry.id}>
        <label><input type="checkbox" checked={compare.includes(entry.id)} disabled={compare.length >= 2 && !compare.includes(entry.id)} onChange={event => {
          setCompare(previous => event.target.checked ? [...previous, entry.id] : previous.filter(id => id !== entry.id))
        }} /><span className="sr-only">Сравнить {entry.title} от {new Date(entry.createdAt).toLocaleString('ru-RU')}</span></label>
        <div><strong>{entry.title}</strong><p>{entry.summary} · {new Date(entry.createdAt).toLocaleString('ru-RU')}</p></div>
        <div className="action-row"><button className="button small" onClick={() => open(entry)}>Открыть</button><button className="icon-button" aria-label="Удалить расчёт" onClick={() => { void remove(entry.id) }}><X size={16}/></button></div>
      </li>)}</ul>
    </div>}
    {compared.length === 2 && <div className="panel document-panel compare-panel"><h2><Scale size={18}/> Сравнение вариантов</h2><div className="two-fields">{compared.map(entry => <div key={entry.id}><h3>{entry.title}</h3><p>{entry.summary}</p>{inputRows(entry).map(row => <p key={row}>{row}</p>)}</div>)}</div></div>}
  </section>
}

export default function App() {
  const [route, setRoute] = useState(currentRoute)
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuToggle = useRef<HTMLButtonElement>(null)
  const sidebar = useRef<HTMLElement>(null)
  const [theme, setTheme] = useState<Theme>(() => availableThemes.find(item => item === localGet('theme')) ?? 'system')
  const [selected, setSelected] = useState<HistoryEntry | undefined>()
  const [cableFavorite, setCableFavorite] = useState(false)
  const [appNotice, setAppNotice] = useState('')
  const pwa = usePwa()
  useEffect(() => {
    function changed() { setRoute(currentRoute()); setMobileOpen(false); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  useEffect(() => {
    if (!mobileOpen) return
    const mobile = window.matchMedia('(max-width: 980px)')
    sidebar.current?.querySelector<HTMLAnchorElement>('[aria-current="page"]')?.focus()
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setMobileOpen(false)
      menuToggle.current?.focus()
    }
    function closeOnResize() { if (!mobile.matches) setMobileOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    mobile.addEventListener('change', closeOnResize)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      mobile.removeEventListener('change', closeOnResize)
    }
  }, [mobileOpen])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localSet('theme', theme)
  }, [theme])
  useEffect(() => {
    let live = true
    void listFavorites().then(value => { if (live) setCableFavorite(value.includes('cable')) }).catch(() => {})
    return () => { live = false }
  }, [])
  const activeSection = route.path.startsWith('/calculator/') ? '/calculators' : route.path
  const moduleId = activeSection === '/calculators' ? route.path.split('/')[2] : undefined
  const shared = readShareUrl(route.hash)
  const itemId = route.path === '/cable' ? 'cable' : moduleId
  const fromHistory = selected?.calculatorId === itemId && route.hash.includes(`history=${selected?.id}`) ? selected : undefined
  const openedInput = fromHistory?.input ?? (shared?.calculatorId === itemId ? shared?.input : undefined)
  const queryStart = route.hash.indexOf('?')
  const catalogueId = queryStart < 0 ? undefined : new URLSearchParams(route.hash.slice(queryStart + 1)).get('catalogue') ?? undefined
  const ThemeIcon = themeIcons[theme]
  function open(entry: HistoryEntry) {
    setSelected(entry)
    window.location.hash = `#${entry.calculatorId === 'cable' ? '/cable' : `/calculator/${entry.calculatorId}`}?history=${entry.id}`
  }
  async function toggleCableFavorite() {
    try { await setFavorite('cable', !cableFavorite); setCableFavorite(!cableFavorite) } catch { setAppNotice('Избранное недоступно в этом браузере.') }
  }
  const mainContent = activeSection === '/cable' ? <CableCalculator key={route.hash} initialInput={openedInput} catalogueId={catalogueId} />
    : activeSection === '/calculators' ? <Modules key={route.hash} id={moduleId} initialInput={openedInput} />
    : activeSection === '/projects' ? <Projects />
    : activeSection === '/reference' ? <CableReference />
    : activeSection === '/history' ? <History open={open}/>
    : activeSection === '/method' ? <Method />
    : <div className="panel empty-panel"><h1>Страница не найдена</h1><a className="button primary" href="#/cable">К главному калькулятору</a></div>
  return <div className="app-shell">
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.getElementById('main-content')?.focus() }}>К содержанию</a>
    {mobileOpen && <button className="nav-overlay" aria-label="Закрыть меню" onClick={() => { setMobileOpen(false); menuToggle.current?.focus() }}/>}
    <aside ref={sidebar} id="main-sidebar" className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#/cable" onClick={() => setMobileOpen(false)}>
        <img src={import.meta.env.BASE_URL + 'icons/electrolab.svg'} alt="" width="42" height="42" />
        <span><strong>Электро<span>Lab</span></strong><small>Инженерный калькулятор</small></span>
      </a>
      <nav className="side-nav" aria-label="Основная навигация">
        <p>Инструменты</p>
        {navigation.slice(0, 3).map(({ path, title, icon: Icon }) => <a key={path} href={`#${path}`} onClick={() => setMobileOpen(false)} aria-current={path === activeSection ? 'page' : undefined}><Icon size={18}/>{title}{path === activeSection && <ChevronRight size={15} className="nav-arrow"/>}</a>)}
        <p>Рабочее пространство</p>
        {navigation.slice(3).map(({ path, title, icon: Icon }) => <a key={path} href={`#${path}`} onClick={() => setMobileOpen(false)} aria-current={path === activeSection ? 'page' : undefined}><Icon size={18}/>{title}{path === activeSection && <ChevronRight size={15} className="nav-arrow"/>}</a>)}
        {cableFavorite && <><p>Избранное</p><a href="#/cable"><Star size={16}/> Подбор сечения</a></>}
      </nav>
      <div className="sidebar-bottom">
        {pwa.offlineReady && <span className="offline-indicator"><span />Доступно офлайн</span>}
        <span className="app-version">ЭлектроLab {__APP_VERSION__} Beta</span>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-title"><button ref={menuToggle} className="icon-button mobile-menu" aria-label="Открыть меню" aria-expanded={mobileOpen} aria-controls="main-sidebar" onClick={() => setMobileOpen(!mobileOpen)}><Menu size={22}/></button><Zap size={17}/><span className="topbar-context">Инженерное рабочее пространство</span><strong className="mobile-brand">ЭлектроLab</strong></div>
        <div className="topbar-actions">
          {activeSection === '/cable' && <button className="icon-button" title={cableFavorite ? 'Убрать из избранного' : 'В избранное'} aria-label="Главный калькулятор в избранном" aria-pressed={cableFavorite} onClick={() => { void toggleCableFavorite() }}><Star size={18} fill={cableFavorite ? 'currentColor' : 'none'}/></button>}
          <button className="icon-button theme-button" title={`Тема: ${themeNames[theme]}`} aria-label={`Тема: ${themeNames[theme]}. Переключить`} onClick={() => setTheme(availableThemes[(availableThemes.indexOf(theme) + 1) % availableThemes.length] ?? 'system')}><ThemeIcon size={18}/></button>
          {pwa.installReady && <button className="button small install-button" onClick={() => { void pwa.install() }}><Download size={15}/> Установить</button>}
          {pwa.isIos && !pwa.standalone && <button className="icon-button" aria-label="Как установить на iOS" onClick={() => setAppNotice('В Safari нажмите «Поделиться», затем «На экран Домой».')}><Download size={18}/></button>}
        </div>
      </header>
      <main className="content" id="main-content" tabIndex={-1}>
        {pwa.updateReady && <div className="inline-hint update-notice"><WifiOff size={16}/> Доступна новая версия. Сохраните текущий расчёт перед обновлением. <button className="button small" onClick={pwa.applyUpdate}>Обновить</button></div>}
        {appNotice && <p role="status" className="inline-hint">{appNotice}<button className="icon-button" aria-label="Закрыть подсказку" onClick={() => setAppNotice('')}><X size={16}/></button></p>}
        <Suspense fallback={<p role="status">Загрузка раздела…</p>}>{mainContent}</Suspense>
        <footer className="footer"><span>ЭлектроLab {__APP_VERSION__} Beta</span><a href="#/method">Методика и ограничения</a></footer>
      </main>
    </div>
  </div>
}

declare const __APP_VERSION__: string
