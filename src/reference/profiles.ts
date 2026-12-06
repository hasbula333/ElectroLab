import type { CableProperties, VerifiedCableProfile } from './data'

export const referenceAccessCheck = '4 декабря 2026 г.'

const kkz = 'Калужский кабельный завод'
const kkzCatalog = 'https://kcab.ru/wp-content/uploads/2025/03/KKZ_catalog_2025-.pdf'
const kkzManual = 'https://kcab.ru/wp-content/uploads/2025/06/%D0%90%D0%92%D0%92%D0%932.pdf#page=1'
const sevcableCatalog = 'https://sevcable.ru/sites/default/files/pdf-catalog/katalog_gk_2014.pdf'
const zzcm = 'Запорожский завод цветных металлов'
const pvc = 'Поливинилхлоридный пластикат (ПВХ)'
const pvcLowFire = 'ПВХ пониженной пожарной опасности'

function catalogProfile(label: string, page: number, section: string, properties: CableProperties): VerifiedCableProfile {
  return {
    label,
    manufacturer: kkz,
    edition: 'Каталог продукции 2025',
    locator: `Лист PDF ${page}, раздел «${section}»`,
    url: `${kkzCatalog}#page=${page}`,
    properties,
  }
}

const kkzFixed = {
  insulation: pvc,
  voltage: '0,66 или 1 кВ, 50 Гц, в зависимости от исполнения',
  temperature: 'До +70 °C при длительной эксплуатации',
  application: 'Стационарные силовые линии',
}

const kkzSingle = {
  ...kkzFixed,
  installation: 'Одиночные линии в кабельных сооружениях и помещениях',
  limitations: 'Для групповой прокладки руководство требует огнезащиту. Монтаж без подогрева от −15 °C.',
}

function manualProfile(label: string, properties: CableProperties): VerifiedCableProfile {
  return {
    label,
    manufacturer: kkz,
    edition: 'Руководство по ТУ 16-705.499-2010. Редакция руководства не указана.',
    locator: 'Лист PDF 1, таблица конструкций и указания по эксплуатации',
    url: kkzManual,
    properties: { ...kkzSingle, ...properties },
  }
}

const kkzFlexible = {
  conductor: 'Медь, многопроволочная, класс 5',
  insulation: pvc,
  sheath: pvc,
  temperature: 'До +70 °C при эксплуатации',
  limitations: 'Температура эксплуатации от −25 до +40 °C по каталогу изготовителя.',
}

const kkzLsltx = {
  ...kkzFixed,
  conductor: 'Медь, класс 1 или 2',
  insulation: 'ПВХ пониженного дымо- и газовыделения и низкой токсичности',
  sheath: 'ПВХ пониженного дымо- и газовыделения и низкой токсичности',
}
const kkzLsltxSizes = {
  title: 'Сортамент ККЗ от 20.12.2024, лист PDF 1, раздел 2',
  url: 'https://kcab.ru/wp-content/uploads/2024/12/Прайс-лист-от-20-декабря-2024-г.pdf#page=1',
}

const sevcableVvgng = {
  manufacturer: 'Севкабель',
  edition: 'Каталог ГК «Севкабель», katalog_gk_2014',
  supplementarySource: {
    title: 'Карточка ВВГнг(А) и АВВГнг(А) с сортаментом',
    url: 'https://sevcable.ru/katalog/kabel-silovoy-s-pvh-izolyaciey-ne-rasprostranyayushchey-gorenie-na-napryazhenie-do-066-1-kv/vvgnga-avvgnga',
  },
}
const sevcableVvgngProperties = {
  insulation: pvc,
  sheath: 'ПВХ пониженной горючести',
  voltage: '0,66 или 1 кВ, в зависимости от исполнения',
  installation: 'Групповая прокладка на эстакадах и в галереях открытых электроустановок с учётом горючей нагрузки',
  limitations: 'Изготовитель исключает кабельные помещения промышленных, жилых и общественных зданий и требует исключить механические повреждения.',
}

export const verifiedCableProfiles = {
  vvg: [
    manualProfile('ВВГ', { conductor: 'Медь', sheath: pvc }),
    {
      ...manualProfile('ВВГ-П, 3 жилы, DC', {
        conductor: 'Медь, однопроволочная или многопроволочная',
        sheath: pvc,
        voltage: 'Паспорт допускает DC до 2,4 U₀. Встроенный расчёт ограничен 600 В.',
        sections: '3 жилы по 1,5, 2,5, 4 или 6 мм² в расчётном наборе',
      }),
      supplementarySource: { ...kkzLsltxSizes, title: 'Сортамент ВВГп ККЗ от 20.12.2024, лист PDF 1' },
      calculationProfiles: [{ id: 'kkz-vvg-p-dc' }],
    },
  ],
  vvgng: [
    {
      label: 'ВВГнг(А)',
      manufacturer: kkz,
      edition: 'Руководство по ТУ 27.32.13-029-22901100-2025, PDF 2026 г.',
      locator: 'Лист PDF 1, описание и указания по эксплуатации',
      url: 'https://kcab.ru/wp-content/uploads/2026/01/%D0%92%D0%92%D0%93%D0%BD%D0%B3%D0%90-%D0%92%D0%92%D0%93-%D0%9F%D0%BD%D0%B3%D0%90-%D1%80%D1%83%D0%BA%D0%BE%D0%B2%D0%BE%D0%B4%D1%81%D1%82%D0%B2%D0%BE-%D0%BF%D0%BE-%D1%8D%D0%BA%D1%81%D0%BF%D0%BB%D1%83%D0%B0%D1%82%D0%B0%D1%86%D0%B8%D0%B8-2026.pdf#page=1',
      properties: {
        ...kkzFixed,
        conductor: 'Медь, однопроволочная или многопроволочная',
        insulation: pvcLowFire,
        sheath: 'ПВХ пониженной горючести',
        sections: '1–5 жил, 1,5–240 мм² для линейки по руководству',
        installation: 'Групповая прокладка на эстакадах и в галереях открытых электроустановок',
        limitations: 'Монтаж без подогрева от −15 °C.',
      },
    },
    {
      ...sevcableVvgng,
      label: 'ВВГнг(А), 3 жилы',
      locator: 'Лист PDF 37, таблица ВВГнг(А), строки 3×1,5, 3×2,5, 3×4 и 3×6',
      url: `${sevcableCatalog}#page=37`,
      properties: {
        ...sevcableVvgngProperties,
        conductor: 'Медь',
        sections: '3 жилы по 1,5, 2,5, 4 или 6 мм² в подтверждённых строках',
      },
    },
    {
      label: 'ВВГнг 3×2,5',
      manufacturer: zzcm,
      edition: 'Технический лист по ТУ У 31.3-31549003-007:2006 и ТУ У 31.3-31549003-016:2007. Редакция не указана.',
      locator: 'Листы PDF 1–3, таблица «ВВГнг», строка 3×2,5',
      url: 'https://www.zzcm.com.ua/wp-content/uploads/2023/09/zzkm-vvg-vvgng-vvgngd.pdf#page=3',
      properties: {
        conductor: 'Медь, однопроволочная',
        insulation: pvc,
        sheath: 'ПВХ пониженной горючести',
        temperature: 'До +70 °C при длительной эксплуатации',
        sections: '3 жилы по 2,5 мм²',
        dcResistance: 'Не более 7,41 Ом/км на жилу',
        application: 'Стационарные силовые линии',
        limitations: 'Документ изготовителя ссылается на украинские стандарты. Для табличного тока нужны условия прокладки.',
      },
    },
  ],
  'vvgng-ls': [
    catalogProfile('ВВГнг(А)-LS', 6, 'ВВГнг(А)-LS и АВВГнг(А)-LS', {
      ...kkzFixed,
      conductor: 'Медь, класс 1 или 2',
      insulation: pvcLowFire,
      sheath: pvcLowFire,
      installation: 'Одиночная и групповая прокладка категории А в кабельных сооружениях и помещениях',
      limitations: 'ТУ 27.32.13-022-22901100-2024. Монтаж без подогрева от −15 °C.',
    }),
    {
      ...catalogProfile('ВВГ-Пнг(А)-LSLTx, 3 жилы', 3, 'ВВГнг(А)-LSLTx и ВВГ-Пнг(А)-LSLTx', {
        ...kkzLsltx,
        sections: '3 жилы по 1,5, 2,5, 4 или 6 мм². Плоское исполнение.',
        installation: 'Стационарные линии в пределах указаний изготовителя',
      }),
      supplementarySource: kkzLsltxSizes,
      calculationProfiles: [
        { id: 'kkz-vvg-p-lsltx-ac1', label: 'Рассчитать открытую прокладку' },
        { id: 'kkz-vvg-p-lsltx-ac1-b2', label: 'Рассчитать прокладку в трубе на стене (B2)' },
      ],
    },
    {
      ...catalogProfile('ВВГнг(А)-LSLTx, 5 жил', 3, 'ВВГнг(А)-LSLTx и ВВГ-Пнг(А)-LSLTx', {
        ...kkzLsltx,
        sections: '5 жил по 1,5, 2,5, 4 или 6 мм² для подбора. Круглое исполнение.',
        installation: 'Стационарные линии в пределах указаний изготовителя',
      }),
      supplementarySource: kkzLsltxSizes,
      calculationProfiles: [
        { id: 'kkz-vvg-lsltx-ac3', label: 'Рассчитать открытую прокладку' },
        { id: 'kkz-vvg-lsltx-ac3-b2', label: 'Рассчитать прокладку в трубе на стене (B2)' },
      ],
    },
  ],
  nym: [
    {
      label: 'NYM-J 3G2,5 re (39057)',
      manufacturer: 'HELUKABEL',
      edition: 'Технический лист HELU M39050 EN GB от 02.10.2026',
      locator: 'Стр. 1, таблица NYM-J, артикул 39057',
      url: 'https://assets-cdn.helukabel.com/suppliers/Helukabel/documents/db/HELU_M39050_EN_GB.pdf#page=1',
      properties: {
        conductor: 'Медь, однопроволочная, класс 1',
        insulation: 'ПВХ TI1',
        sheath: 'ПВХ TM1',
        voltage: '300/500 В переменного тока (U₀/U)',
        sections: '3 жилы по 2,5 мм², включая защитную',
        application: 'Стационарный монтаж в жилых и промышленных зданиях',
        installation: 'На штукатурке, в ней или под ней, в кладке и бетоне в пределах указаний изготовителя',
        limitations: 'На улице нужна защита от прямого солнца. Монтаж от +5 до +70 °C. Прямое замоноличивание в уплотняемый бетон исключено.',
      },
    },
  ],
  pvs: [
    catalogProfile('ПВС', 8, 'ПВС', {
      ...kkzFlexible,
      sections: '2–5 жил, 0,75–16 мм² по каталогу',
      voltage: 'До 380 В переменного тока для сетей 380/660 В',
      application: 'Присоединение бытовых приборов, электроинструмента и изготовление удлинителей',
    }),
  ],
  shvvp: [
    catalogProfile('ШВВП', 9, 'ШВВП', {
      ...kkzFlexible,
      sections: '2 или 3 жилы, 0,50–0,75 мм²',
      voltage: 'До 380 В переменного тока для сетей 380/380 В',
      application: 'Подключение бытовых приборов и светильников в помещениях',
    }),
  ],
  kg: [
    {
      label: 'КГ',
      manufacturer: 'Севкабель',
      edition: 'Каталог ГК «Севкабель», katalog_gk_2014',
      locator: 'Лист PDF 156, «Кабели силовые гибкие с резиновой изоляцией»',
      url: `${sevcableCatalog}#page=156`,
      supplementarySource: {
        title: 'Техническая карточка КГ',
        url: 'https://sevcable.ru/katalog/kabeli-silovye-gibkie-s-rezinovoy-izolyaciey-kg',
      },
      properties: {
        insulation: 'Резина',
        sheath: 'Резина',
        voltage: '660 В переменного тока до 400 Гц или 1000 В постоянного тока',
        temperature: 'До +75 °C по каталогу',
        application: 'Присоединение передвижных механизмов',
        limitations: 'Для КГ температура окружающей среды от −40 до +50 °C, радиус изгиба не менее 8 наружных диаметров.',
      },
    },
    catalogProfile('КГТП', 10, 'КГТП и КГТП-ХЛ', {
      conductor: 'Медь, многопроволочная, класс 5',
      insulation: 'Композиция на основе термоэластопластов',
      sheath: 'Композиция на основе стирольных термоэластопластов',
      voltage: '0,66 кВ переменного тока, до 400 Гц',
      temperature: 'До +70 °C при длительной эксплуатации',
      application: 'Присоединение передвижного оборудования',
      limitations: 'Для КГТП температура эксплуатации от −40 до +50 °C, радиус изгиба не менее 8 наружных диаметров.',
    }),
  ],
  sip: [
    catalogProfile('СИП-4', 12, 'СИП-4', {
      conductor: 'Алюминий, круглые уплотнённые многопроволочные жилы',
      insulation: 'Светостабилизированный сшитый полиэтилен',
      voltage: '0,6/1 кВ, 50 Гц',
      temperature: 'До +90 °C при длительной эксплуатации',
      sections: '16 и 25 мм² по ГОСТ; 35 и 50 мм² по ТУ изготовителя',
      application: 'Воздушные ответвления к вводу и прокладка по стенам',
      limitations: 'Монтаж от −20 °C, радиус изгиба от 10 наружных диаметров.',
    }),
  ],
  avvg: [
    manualProfile('АВВГ', { conductor: 'Алюминий', sheath: pvc }),
    {
      ...catalogProfile('АВВГнг(А)-LS, 4 жилы', 6, 'ВВГнг(А)-LS и АВВГнг(А)-LS', {
        ...kkzFixed,
        conductor: 'Алюминий, класс 1 или 2',
        insulation: pvcLowFire,
        sheath: pvcLowFire,
        sections: '4 жилы по 10, 16, 25 или 35 мм² для подбора',
        installation: 'Одиночная и групповая прокладка категории А в кабельных сооружениях и помещениях',
        limitations: 'ТУ 27.32.13-022-22901100-2024. Для подбора сверить равные сечения всех четырёх жил.',
      }),
      supplementarySource: {
        title: 'Сортамент ККЗ от 24.06.2024, лист PDF 1',
        url: 'https://kcab.ru/wp-content/uploads/2024/06/Прайс-лист-от-24-июня-2024-г.pdf#page=1',
      },
      calculationProfiles: [
        { id: 'kkz-avvg-ls-ac3', label: 'Рассчитать открытую прокладку' },
        { id: 'kkz-avvg-ls-ac3-b2', label: 'Рассчитать прокладку в трубе на стене (B2)' },
      ],
    },
    {
      ...sevcableVvgng,
      label: 'АВВГнг(А), 5 жил',
      locator: 'Листы PDF 38–39, таблица АВВГнг(А), строки 5×10, 5×16, 5×25 и 5×35',
      url: `${sevcableCatalog}#page=38`,
      properties: {
        ...sevcableVvgngProperties,
        conductor: 'Алюминий',
        sections: '5 жил по 10, 16, 25 или 35 мм² в подтверждённых строках',
      },
    },
    {
      label: 'АВВГ 1×16',
      manufacturer: zzcm,
      edition: 'Технический лист по ТУ У 31.3-31549003-007:2006. Редакция не указана.',
      locator: 'Листы PDF 1–3, таблица «АВВГ», строка 1×16',
      url: 'https://www.zzcm.com.ua/wp-content/uploads/2023/09/zzkm-avvg-avvgng-avvgngd.pdf#page=3',
      properties: {
        conductor: 'Алюминий, однопроволочная жила',
        insulation: pvc,
        sheath: pvc,
        temperature: 'До +70 °C при длительной эксплуатации',
        sections: '1 жила, 16 мм²',
        dcResistance: 'Не более 1,91 Ом/км',
        installation: 'Стационарная одиночная прокладка в пределах инструкции изготовителя',
        limitations: 'Монтаж от −5 °C. Документ изготовителя ссылается на украинские стандарты. Для табличного тока нужны условия прокладки.',
      },
    },
  ],
  vbshv: [
    manualProfile('ВБШв', {
      conductor: 'Медь',
      sheath: 'Защитный шланг из ПВХ поверх брони из оцинкованных стальных лент',
    }),
  ],
  pugv: [
    catalogProfile('ПуГВ', 6, 'ПуВ, ПуГВ, ПуВВ и ПуГВВ', {
      conductor: 'Медь, гибкая жила',
      insulation: pvc,
      voltage: 'До 450/750 В переменного тока, до 400 Гц',
      temperature: 'До +70 °C при длительной эксплуатации',
      sections: '1 жила, 0,5–50 мм² по каталогу',
      application: 'Стационарные осветительные и силовые цепи, монтаж оборудования',
      installation: 'Стальные трубы, короба и лотки в пределах указаний изготовителя',
    }),
  ],
  solar: [
    {
      label: 'TECSUN (PV) H1Z2Z2-K 1×4 и 1×6',
      manufacturer: 'Prysmian',
      edition: 'Каталог Prysmian Photovoltaiksysteme, файл PGDE_SOLARCABLES_DE_28pgA4_v9',
      locator: 'Лист PDF 12, артикулы 20149014 и 20149015',
      url: 'https://de.prysmian.com/sites/de.prysmian.com/files/media/documents/PGDE_SOLARCABLES_DE_28pgA4_v9_lowres.pdf#page=12',
      supplementarySource: {
        title: 'Токовая нагрузка, лист PDF 20',
        url: 'https://de.prysmian.com/sites/de.prysmian.com/files/media/documents/PGDE_SOLARCABLES_DE_28pgA4_v9_lowres.pdf#page=20',
      },
      calculationProfiles: [{ id: 'prysmian-tecsun-pv-pair' }],
      properties: {
        conductor: 'Лужёная медь, многопроволочная, класс 5',
        insulation: 'Сшитая безгалогенная композиция',
        sheath: 'Сшитая безгалогенная композиция',
        voltage: '1,5/1,5 кВ постоянного тока, 1/1 кВ переменного тока (U₀/U)',
        sections: '1 жила, 4 или 6 мм², чёрная оболочка',
        dcResistance: 'Не более 5,09 Ом/км для 4 мм² и 3,39 Ом/км для 6 мм²',
        currentRating: '44 А для 4 мм² и 57 А для 6 мм² по EN 50618, табл. A.3. Два соприкасающихся кабеля на поверхности, воздух 60 °C, жила 120 °C. Продолжительность при предельной температуре ограничена, калькулятор использует только R20.',
        application: 'Фотоэлектрические установки в пределах условий изготовителя',
      },
    },
  ],
} satisfies Record<string, readonly VerifiedCableProfile[]>
