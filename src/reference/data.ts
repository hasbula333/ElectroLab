import { verifiedCableProfiles } from './profiles'

export type CableProperties = Readonly<Partial<{
  conductor: string
  insulation: string
  sheath: string
  voltage: string
  temperature: string
  sections: string
  dcResistance: string
  currentRating: string
  application: string
  limitations: string
  installation: string
}>>

export type VerifiedCableProfile = Readonly<{
  label: string
  manufacturer: string
  edition: string
  locator: string
  url: string
  supplementarySource?: SourceGuide
  calculationProfiles?: readonly Readonly<{ id: string; label?: string }>[]
  properties: CableProperties
}>

type SourceGuide = Readonly<{
  title: string
  url: string
}>

type CableReference = Readonly<{
  id: string
  label: string
  search: readonly string[]
  description: string
  verify: string
  standards: readonly string[]
  catalog: SourceGuide
  profiles: readonly VerifiedCableProfile[]
}>

export const standardsCatalog = 'https://protect.gost.ru/'

const kamkabel = { title: 'Каталог Камского кабеля', url: 'https://kamkabel.ru/' }
const energocabel = { title: 'Каталог завода «Энергокабель»', url: 'https://www.energocabel.ru/' }
const sevcable = { title: 'Каталог «Севкабель»', url: 'https://sevcable.ru/' }
const lapp = { title: 'Каталог LAPP', url: 'https://www.lapp.com/' }

export const cableReferences: readonly CableReference[] = [
  {
    id: 'vvg',
    label: 'ВВГ',
    search: ['vvg', 'силовой', 'стационарный'],
    description: 'Силовые кабели для стационарных линий.',
    verify: 'Уточните полную маркировку, число жил, класс проводника и условия прокладки.',
    standards: ['ГОСТ 31996'],
    catalog: kamkabel,
    profiles: verifiedCableProfiles.vvg,
  },
  {
    id: 'vvgng',
    label: 'ВВГнг',
    search: ['vvgng', 'ввгнг-а', 'групповая прокладка'],
    description: 'Силовые кабели с обозначением категории нераспространения горения.',
    verify: 'Проверьте точную категорию, указанную в скобках после «нг», и область применения этого исполнения.',
    standards: ['ГОСТ 31996', 'ГОСТ 31565'],
    catalog: energocabel,
    profiles: verifiedCableProfiles.vvgng,
  },
  {
    id: 'vvgng-ls',
    label: 'ВВГнг-LS',
    search: ['vvgng-ls', 'ввгнглс', 'ввгнгаls', 'низкое дымовыделение'],
    description: 'Силовые кабели с обозначением LS.',
    verify: 'Сверьте категорию после «нг», показатели дымо- и газовыделения и паспортные ограничения.',
    standards: ['ГОСТ 31996', 'ГОСТ 31565'],
    catalog: energocabel,
    profiles: verifiedCableProfiles['vvgng-ls'],
  },
  {
    id: 'nym',
    label: 'NYM',
    search: ['нум', 'ним', 'nym-j', 'nym-o', 'монтажный'],
    description: 'Монтажные кабели семейства NYM.',
    verify: 'Уточните исполнение J/O, наличие защитной жилы, маркировку стандарта и условия применения на улице.',
    standards: ['DIN VDE 0250-204'],
    catalog: lapp,
    profiles: verifiedCableProfiles.nym,
  },
  {
    id: 'pvs',
    label: 'ПВС',
    search: ['pvs', 'гибкий', 'соединительный'],
    description: 'Гибкие соединительные провода.',
    verify: 'Сверьте назначение, допустимый способ монтажа, температурный диапазон и паспорт оборудования.',
    standards: ['ГОСТ 7399'],
    catalog: sevcable,
    profiles: verifiedCableProfiles.pvs,
  },
  {
    id: 'shvvp',
    label: 'ШВВП',
    search: ['shvvp', 'гибкий', 'плоский', 'шнур'],
    description: 'Соединительные шнуры плоской конструкции.',
    verify: 'Проверьте назначение шнура, допустимую нагрузку и условия эксплуатации для конкретного изделия.',
    standards: ['ГОСТ 7399'],
    catalog: sevcable,
    profiles: verifiedCableProfiles.shvvp,
  },
  {
    id: 'kg',
    label: 'КГ',
    search: ['kg', 'гибкий кабель', 'подвижное оборудование'],
    description: 'Гибкие силовые кабели.',
    verify: 'Уточните допустимую подвижность линии, радиус изгиба, условия окружающей среды и исполнение марки.',
    standards: ['ГОСТ 24334'],
    catalog: kamkabel,
    profiles: verifiedCableProfiles.kg,
  },
  {
    id: 'sip',
    label: 'СИП',
    search: ['sip', 'воздушная линия', 'самонесущий'],
    description: 'Самонесущие изолированные провода для воздушных линий.',
    verify: 'Проверьте номер исполнения, назначение несущей жилы, параметры арматуры и расчёт пролётов.',
    standards: ['ГОСТ 31946'],
    catalog: kamkabel,
    profiles: verifiedCableProfiles.sip,
  },
  {
    id: 'avvg',
    label: 'АВВГ',
    search: ['avvg', 'силовой', 'алюминий'],
    description: 'Семейство силовых кабелей с обозначением «А».',
    verify: 'Сверьте материал жил и совместимость соединительных устройств, а также сортамент и условия прокладки.',
    standards: ['ГОСТ 31996'],
    catalog: kamkabel,
    profiles: verifiedCableProfiles.avvg,
  },
  {
    id: 'vbshv',
    label: 'ВБШв',
    search: ['vbshv', 'вббшв', 'броня', 'грунт'],
    description: 'Бронированные силовые кабели.',
    verify: 'Проверьте конструкцию брони, условия прокладки в грунте и требования к присоединению брони.',
    standards: ['ГОСТ 31996'],
    catalog: kamkabel,
    profiles: verifiedCableProfiles.vbshv,
  },
  {
    id: 'pugv',
    label: 'ПуГВ',
    search: ['pugv', 'пв-3', 'установочный', 'щит'],
    description: 'Гибкие установочные провода.',
    verify: 'Уточните класс жилы, допустимый способ монтажа, способ оконцевания и совместимость клемм.',
    standards: ['ГОСТ 31947'],
    catalog: energocabel,
    profiles: verifiedCableProfiles.pugv,
  },
  {
    id: 'solar',
    label: 'H1Z2Z2-K',
    search: ['солнечный', 'фотовольтаика', 'pv'],
    description: 'Кабели для фотоэлектрических установок.',
    verify: 'Сверьте полное обозначение исполнения, артикул и способ прокладки.',
    standards: ['EN 50618'],
    catalog: { title: 'Каталог Prysmian', url: 'https://www.prysmian.com/en/tecsun' },
    profiles: verifiedCableProfiles.solar,
  },
]

function normalize(query: string) {
  return query.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/(\d)[×хx](?=\d)/g, '$1x').replace(/[^\p{L}\p{N}]/gu, '')
}

export function searchCableReferences(query: string) {
  const terms = query.split(/\s+/).map(normalize).filter(Boolean)

  return cableReferences.filter((cable) => {
    const profileTerms = cable.profiles.flatMap(profile => [
      profile.label, profile.manufacturer, profile.edition,
    ])
    const searchable = [cable.label, cable.id, ...cable.search, cable.description, ...cable.standards, ...profileTerms]
      .map(normalize)
      .join(' ')

    return terms.every((term) => searchable.includes(term))
  })
}
