/* ==========================================================================
   Tender Radar — Клиентская логика, цветовая аналитика, Кабинет и экспорт
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    favorites: "tender_radar_favorites_v1",
    presets: "tender_radar_presets_v1",
    autoSettings: "tender_radar_autosettings_v1",
    activeView: "tender_radar_active_view_v1",
    ticketCounter: "tender_radar_ticket_seq_v1"
  };

  /** Вычисление отображаемой даты срока подачи относительно сегодняшней даты */
  function calcDeadlineDate(daysLeft) {
    const dt = new Date();
    dt.setDate(dt.getDate() + daysLeft);
    const dd = String(dt.getDate()).padStart(2, "0");
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const yyyy = dt.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  function calcPublishedDate(daysAgo) {
    const dt = new Date();
    dt.setDate(dt.getDate() - daysAgo);
    const dd = String(dt.getDate()).padStart(2, "0");
    const mm = String(dt.getMonth() + 1).padStart(2, "0");
    const yyyy = dt.getFullYear();
    return `${dd}.${mm}.${yyyy}`;
  }

  /** Базовый реестр из 20 реалистичных демо-закупок с разными сроками и площадками */
  const INITIAL_TENDERS = [
    {
      id: "0373100089126000410",
      law: "44-ФЗ",
      title: "Поставка высокопроизводительной системы хранения данных (СХД) и резервного копирования",
      description: "Поставка гибридной СХД ёмкостью от 240 ТБ, настройка репликации и пусконаладочные работы на площадке заказчика.",
      customer: "ФГБУ «Национальный центр цифровой статистики»",
      region: "г. Москва",
      budget: 18500000,
      guarantee: "925 000 ₽",
      daysLeft: 2,
      publishedAgo: 0,
      tags: ["СХД", "сервер", "ЦОД"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100089126000410",
      isNew: false
    },
    {
      id: "32614128890",
      law: "223-ФЗ",
      title: "Внедрение корпоративного портала и системы электронного документооборота (СЭД)",
      description: "Миграция архива документов, настройка маршрутов согласования с УКЭП и обучение ключевых пользователей.",
      customer: "АО «Восточный транспортный терминал»",
      region: "Новосибирская область",
      budget: 11400000,
      guarantee: "570 000 ₽",
      daysLeft: 5,
      publishedAgo: 0,
      tags: ["СЭД", "разработка", "портал"],
      sourceUrl: "zakupki.gov.ru/223/purchase/public/32614128890",
      isNew: false
    },
    {
      id: "B2B-2026-884102",
      law: "B2B-Center",
      title: "Разработка информационной системы мониторинга производственных отгрузок и интеграция по API",
      description: "Создание веб-кабинета диспетчера, шины обмена REST API с ERP-контуром и отчётности по срокам доставки.",
      customer: "ООО «Сибирская логистическая группа»",
      region: "Новосибирская область",
      budget: 3950000,
      guarantee: "Без обеспечения",
      daysLeft: 11,
      publishedAgo: 0,
      tags: ["разработка", "API", "система"],
      sourceUrl: "b2b-center.ru/market/tender-884102",
      isNew: false
    },
    {
      id: "0373100018026000319",
      law: "44-ФЗ",
      title: "Разработка аналитического дашборда мониторинга транспортной инфраструктуры региона",
      description: "Создание интерактивной веб-системы визуализации показателей маршрутной сети и интеграция с ГЛОНАСС-потоком.",
      customer: "ГКУ «Дирекция дорожного движения»",
      region: "Краснодарский край",
      budget: 7150000,
      guarantee: "357 500 ₽",
      daysLeft: 14,
      publishedAgo: 0,
      tags: ["разработка", "аналитика", "система"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100018026000319",
      isNew: false
    },
    {
      id: "FAB-2026-310945",
      law: "Фабрикант",
      title: "Закупка управляемых сетевых коммутаторов уровня ядра и оптических трансиверов SFP+",
      description: "Поставка 12 коммутаторов L3 с поддержкой 10GbE uplink, резервными блоками питания и модулями трансиверов.",
      customer: "АО «Балтийский машиностроительный концерн»",
      region: "Ленинградская область",
      budget: 1490000,
      guarantee: "74 500 ₽",
      daysLeft: 1,
      publishedAgo: 1,
      tags: ["коммутатор", "сети", "оборудование"],
      sourceUrl: "fabrikant.ru/trades/procedure/310945",
      isNew: false
    },
    {
      id: "0373100041226000184",
      law: "44-ФЗ",
      title: "Поставка стоечного серверного оборудования и комплектующих для модернизации ЦОД",
      description: "Закупка 6 двухпроцессорных серверов форм-фактора 2U с аппаратным RAID-контроллером и резервированием блоков питания.",
      customer: "ФКУ «Информационно-аналитический центр развития»",
      region: "г. Москва",
      budget: 6450000,
      guarantee: "322 500 ₽",
      daysLeft: 6,
      publishedAgo: 1,
      tags: ["серверы", "ЦОД", "оборудование"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100041226000184",
      isNew: false
    },
    {
      id: "0373100061226000904",
      law: "44-ФЗ",
      title: "Поставка межсетевых экранов нового поколения (NGFW) для защиты периметра сети",
      description: "Закупка кластера из двух сертифицированных аппаратных комплексов NGFW с подпиской на обновления угроз на 3 года.",
      customer: "ГБУ «Цифровой контур здравоохранения»",
      region: "г. Санкт-Петербург",
      budget: 12900000,
      guarantee: "645 000 ₽",
      daysLeft: 12,
      publishedAgo: 1,
      tags: ["безопасность", "NGFW", "сети"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100061226000904",
      isNew: false
    },
    {
      id: "32614105574",
      law: "223-ФЗ",
      title: "Поставка неисключительных лицензий отечественной СУБД Postgres Pro Enterprise",
      description: "Приобретение лицензий на 36 ядер серверной СУБД с пакетом расширенной технической поддержки на 24 месяца.",
      customer: "ПАО «Северная энергетическая компания»",
      region: "г. Санкт-Петербург",
      budget: 8740000,
      guarantee: "437 000 ₽",
      daysLeft: 4,
      publishedAgo: 2,
      tags: ["СУБД", "лицензии", "ПО"],
      sourceUrl: "zakupki.gov.ru/223/purchase/public/32614105574",
      isNew: false
    },
    {
      id: "32614133409",
      law: "223-ФЗ",
      title: "Поставка серверных стоек, систем кондиционирования и мониторинга микроклимата",
      description: "Комплексное оснащение технологического помещения: 4 шкафа 42U, прецизионный кондиционер и датчики протечки.",
      customer: "АО «Западно-Сибирский нефтехимический комплекс»",
      region: "Тюменская область",
      budget: 5640000,
      guarantee: "282 000 ₽",
      daysLeft: 16,
      publishedAgo: 2,
      tags: ["сервер", "ЦОД", "инфраструктура"],
      sourceUrl: "zakupki.gov.ru/223/purchase/public/32614133409",
      isNew: false
    },
    {
      id: "FAB-2026-312011",
      law: "Фабрикант",
      title: "Разработка мобильного и веб-клиента для контроля складских остатков и маркировки",
      description: "Интеграция с ТСД на базе Android, обмен данными с 1С и панель аналитики оборачиваемости запасов.",
      customer: "ООО «Промснаб Комплект»",
      region: "Республика Татарстан",
      budget: 2650000,
      guarantee: "Без обеспечения",
      daysLeft: 7,
      publishedAgo: 2,
      tags: ["разработка", "API", "склад"],
      sourceUrl: "fabrikant.ru/trades/procedure/312011",
      isNew: false
    },
    {
      id: "32614098211",
      law: "223-ФЗ",
      title: "Проектирование и монтаж структурированной кабельной системы (СКС) в производственном корпусе",
      description: "Прокладка 180 портов категории 6А, установка телекоммуникационных шкафов 42U и сертификация линий кабельным анализатором.",
      customer: "АО «Уральский приборостроительный завод»",
      region: "Свердловская область",
      budget: 2180000,
      guarantee: "109 000 ₽",
      daysLeft: 9,
      publishedAgo: 2,
      tags: ["СКС", "монтаж", "сети"],
      sourceUrl: "zakupki.gov.ru/223/purchase/public/32614098211",
      isNew: false
    },
    {
      id: "0148200005426001092",
      law: "44-ФЗ",
      title: "Поставка автоматизированных рабочих мест (АРМ) с предустановленной ОС Astra Linux",
      description: "Поставка 65 комплектов системных блоков, мониторов 24 дюйма и средств доверенной загрузки по программе импортозамещения.",
      customer: "ГКУ «Управление информатизации региона»",
      region: "Республика Татарстан",
      budget: 4320500,
      guarantee: "216 025 ₽",
      daysLeft: 15,
      publishedAgo: 3,
      tags: ["АРМ", "Linux", "импортозамещение"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0148200005426001092",
      isNew: false
    },
    {
      id: "B2B-2026-905180",
      law: "B2B-Center",
      title: "Поставка графических рабочих станций для инженерного отдела САПР",
      description: "Поставка 15 высокопроизводительных ПК с профессиональными видеоадаптерами и NVMe-накопителями.",
      customer: "ООО «Конструкторское бюро Автоматика»",
      region: "Свердловская область",
      budget: 4890000,
      guarantee: "Без обеспечения",
      daysLeft: 10,
      publishedAgo: 3,
      tags: ["АРМ", "оборудование", "САПР"],
      sourceUrl: "b2b-center.ru/market/tender-905180",
      isNew: false
    },
    {
      id: "B2B-2026-901220",
      law: "B2B-Center",
      title: "Комплексный аудит информационной безопасности ИТ-инфраструктуры и аттестация систем",
      description: "Проведение внешнего и внутреннего тестирования на проникновение, оценка защищённости по требованиям ФСТЭК.",
      customer: "ООО «Волга-Телеком Сервис»",
      region: "Самарская область",
      budget: 780000,
      guarantee: "Без обеспечения",
      daysLeft: 2,
      publishedAgo: 3,
      tags: ["безопасность", "аудит", "ИБ"],
      sourceUrl: "b2b-center.ru/market/tender-901220",
      isNew: false
    },
    {
      id: "0373100021526000673",
      law: "44-ФЗ",
      title: "Поставка источников бесперебойного питания (ИБП) онлайн-типа для серверной",
      description: "Два модульных ИБП мощностью 40 кВА с внешними батарейными шкафами и картами SNMP-мониторинга.",
      customer: "ГАУ «Областной центр обработки данных»",
      region: "Свердловская область",
      budget: 3420000,
      guarantee: "171 000 ₽",
      daysLeft: 6,
      publishedAgo: 4,
      tags: ["ИБП", "сервер", "ЦОД"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100021526000673",
      isNew: false
    },
    {
      id: "FAB-2026-312450",
      law: "Фабрикант",
      title: "Модернизация корпоративной телефонии и внедрение отказоустойчивого SIP-шлюза",
      description: "Перевод 320 внутренних абонентов на IP-телефонию, интеграция с CRM и запись голосовых обращений.",
      customer: "ООО «Региональный центр обслуживания»",
      region: "Самарская область",
      budget: 920000,
      guarantee: "46 000 ₽",
      daysLeft: 5,
      publishedAgo: 4,
      tags: ["телефония", "сети", "оборудование"],
      sourceUrl: "fabrikant.ru/trades/procedure/312450",
      isNew: false
    },
    {
      id: "FAB-2026-310998",
      law: "Фабрикант",
      title: "Оказание услуг комплексного клининга производственных и офисных помещений",
      description: "Ежедневная уборка помещений общей площадью 4 200 кв. м, включая санитарные зоны и входные группы.",
      customer: "ООО «Технопарк Индустриальный»",
      region: "Краснодарский край",
      budget: 1120000,
      guarantee: "Без обеспечения",
      daysLeft: 4,
      publishedAgo: 4,
      tags: ["клининг", "уборка"],
      sourceUrl: "fabrikant.ru/trades/procedure/310998",
      isNew: false
    },
    {
      id: "B2B-2026-904512",
      law: "B2B-Center",
      title: "Техническая поддержка и сопровождение баз данных PostgreSQL и кластера аналитики",
      description: "Регламентное администрирование 24/7, настройка репликации, профилирование медленных запросов и резервное копирование.",
      customer: "ООО «ФинТех Решения»",
      region: "г. Москва",
      budget: 1860000,
      guarantee: "Без обеспечения",
      daysLeft: 8,
      publishedAgo: 5,
      tags: ["СУБД", "сопровождение", "PostgreSQL"],
      sourceUrl: "b2b-center.ru/market/tender-904512",
      isNew: false
    },
    {
      id: "0373100099926000011",
      law: "44-ФЗ",
      title: "Капитальный ремонт кровли административного корпуса и водосточных лотков",
      description: "Демонтаж старого кровельного покрытия, устройство гидроизоляции и замена парапетных свесов здания.",
      customer: "ГБУ «Хозяйственное управление округа»",
      region: "Московская область",
      budget: 5200000,
      guarantee: "260 000 ₽",
      daysLeft: 3,
      publishedAgo: 5,
      tags: ["ремонт кровли", "стройка"],
      sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100099926000011",
      isNew: false
    },
    {
      id: "32614110042",
      law: "223-ФЗ",
      title: "Физическая охрана объектов предприятия и контрольно-пропускных пунктов",
      description: "Круглосуточное дежурство постов охраны, ведение журналов досмотра автотранспорта и пропускного режима.",
      customer: "АО «Южный металлургический терминал»",
      region: "Ростовская область",
      budget: 2850000,
      guarantee: "142 500 ₽",
      daysLeft: 9,
      publishedAgo: 5,
      tags: ["охрана", "КПП"],
      sourceUrl: "zakupki.gov.ru/223/purchase/public/32614110042",
      isNew: false
    }
  ].map((item) => ({
    ...item,
    deadline: calcDeadlineDate(item.daysLeft),
    publishedAt: calcPublishedDate(item.publishedAgo)
  }));

  /** Пул обхода для симулятора кнопки «Запустить тестовый парсинг» (3 страницы, 6 записей) */
  const LIVE_PARSE_PAGES = [
    {
      pageUrl: "https://zakupki.gov.ru/epz/order/extendedsearch/results.html?pageNumber=1",
      candidates: [
        {
          id: "0373100041226000184",
          law: "44-ФЗ",
          title: "Поставка стоечного серверного оборудования и комплектующих для модернизации ЦОД",
          description: "Повторная карточка в выдаче ЕИС.",
          customer: "ФКУ «Информационно-аналитический центр развития»",
          region: "г. Москва",
          budget: 6450000,
          guarantee: "322 500 ₽",
          daysLeft: 6,
          publishedAgo: 1,
          tags: ["серверы", "ЦОД"],
          sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100041226000184"
        },
        {
          id: "0373100077426001501",
          law: "44-ФЗ",
          title: "Поставка кластера серверов виртуализации и лицензий отечественного гипервизора",
          description: "Поставка 4 высокоплотных серверов на базе отечественного ПО виртуализации с пусконаладкой в ЦОД.",
          customer: "ФБУ «Центр цифровой трансформации отрасли»",
          region: "г. Москва",
          budget: 14200000,
          guarantee: "710 000 ₽",
          daysLeft: 2,
          publishedAgo: 0,
          tags: ["сервер", "виртуализация", "ЦОД"],
          sourceUrl: "zakupki.gov.ru/epz/order/notice/0373100077426001501"
        }
      ]
    },
    {
      pageUrl: "https://www.b2b-center.ru/market/?f_category=it&page=1",
      candidates: [
        {
          id: "B2B-2026-909440",
          law: "B2B-Center",
          title: "Регулярный клининг офисных центров и мойка фасадов филиала",
          description: "Сервисное обслуживание помещений клининговой бригадой.",
          customer: "ООО «Деловой квартал»",
          region: "г. Санкт-Петербург",
          budget: 890000,
          guarantee: "Без обеспечения",
          daysLeft: 5,
          publishedAgo: 0,
          tags: ["клининг", "уборка"],
          sourceUrl: "b2b-center.ru/market/tender-909440"
        },
        {
          id: "B2B-2026-910885",
          law: "B2B-Center",
          title: "Разработка микросервисного шлюза интеграции и аналитического модуля отчётности",
          description: "Проектирование архитектуры API на Python/FastAPI, витрина данных в PostgreSQL и автоматическая выгрузка в Excel.",
          customer: "АО «Объединённая логистическая сеть»",
          region: "г. Санкт-Петербург",
          budget: 4680000,
          guarantee: "Без обеспечения",
          daysLeft: 6,
          publishedAgo: 0,
          tags: ["разработка", "API", "СУБД"],
          sourceUrl: "b2b-center.ru/market/tender-910885"
        }
      ]
    },
    {
      pageUrl: "https://www.fabrikant.ru/trades/corporate/?section=it&page=2",
      candidates: [
        {
          id: "FAB-2026-310945",
          law: "Фабрикант",
          title: "Закупка управляемых сетевых коммутаторов уровня ядра и оптических трансиверов SFP+",
          description: "Повторное обнаружение лота при обходе площадки.",
          customer: "АО «Балтийский машиностроительный концерн»",
          region: "Ленинградская область",
          budget: 1490000,
          guarantee: "74 500 ₽",
          daysLeft: 1,
          publishedAgo: 1,
          tags: ["коммутатор", "сети"],
          sourceUrl: "fabrikant.ru/trades/procedure/310945"
        },
        {
          id: "FAB-2026-314772",
          law: "Фабрикант",
          title: "Поставка промышленных сетевых коммутаторов и систем оптического уплотнения DWDM",
          description: "Оснащение узлов связи промышленной площадки защищёнными коммутаторами и оптическими модулями.",
          customer: "ПАО «Уральский горно-обогатительный комбинат»",
          region: "Свердловская область",
          budget: 5930000,
          guarantee: "296 500 ₽",
          daysLeft: 13,
          publishedAgo: 0,
          tags: ["коммутатор", "сети", "оборудование"],
          sourceUrl: "fabrikant.ru/trades/procedure/314772"
        }
      ]
    }
  ];

  const DEFAULT_STOPWORDS = ["клининг", "ремонт кровли", "охрана"];

  /** Эталонные конфигурации быстрых фильтров-чипов */
  const QUICK_PRESET_CONFIGS = {
    all: {
      keywords: "",
      stopwords: "",
      law: "all",
      region: "all",
      budgetMin: "",
      budgetMax: ""
    },
    infra: {
      keywords: "сервер, СХД, СКС, коммутатор, ИБП, ЦОД",
      stopwords: "клининг, ремонт кровли, охрана",
      law: "all",
      region: "all",
      budgetMin: "",
      budgetMax: ""
    },
    dev: {
      keywords: "разработка, СУБД, API, СЭД, PostgreSQL",
      stopwords: "клининг, ремонт кровли, охрана",
      law: "all",
      region: "all",
      budgetMin: "",
      budgetMax: ""
    },
    large: {
      keywords: "",
      stopwords: "клининг, ремонт кровли, охрана",
      law: "all",
      region: "all",
      budgetMin: "10000000",
      budgetMax: ""
    }
  };

  /** Встроенные пресеты Кабинета */
  const BUILTIN_CABINET_PRESETS = [
    {
      id: "builtin-it-msk",
      name: "ИТ-инфраструктура Москва (от 3 млн)",
      builtin: true,
      filters: {
        keywords: "сервер, СХД, ЦОД, коммутатор",
        stopwords: "клининг, ремонт кровли, охрана",
        law: "all",
        region: "г. Москва",
        budgetMin: "3000000",
        budgetMax: ""
      }
    },
    {
      id: "builtin-dev-comm",
      name: "Разработка и API (Коммерция)",
      builtin: true,
      filters: {
        keywords: "разработка, API, СУБД",
        stopwords: "клининг, охрана",
        law: "commercial",
        region: "all",
        budgetMin: "1000000",
        budgetMax: ""
      }
    },
    {
      id: "builtin-44fz-large",
      name: "Крупный госзаказ 44-ФЗ (от 5 млн)",
      builtin: true,
      filters: {
        keywords: "",
        stopwords: "клининг, ремонт кровли, охрана",
        law: "44-ФЗ",
        region: "all",
        budgetMin: "5000000",
        budgetMax: ""
      }
    }
  ];

  const DEFAULT_AUTO_SETTINGS = {
    frequency: "hourly",
    notifyTg: true,
    notifyEmail: true,
    notifyUrgent: true,
    updatedAt: null
  };

  /** Состояние приложения */
  const state = {
    tenders: INITIAL_TENDERS.map((item) => ({ ...item })),
    filtered: [],
    favorites: loadJsonStorage(STORAGE_KEYS.favorites, [], (arr) =>
      Array.isArray(arr) ? new Set(arr.map(String)) : new Set()
    ),
    userPresets: loadJsonStorage(STORAGE_KEYS.presets, [], (arr) => (Array.isArray(arr) ? arr : [])),
    autoSettings: loadJsonStorage(STORAGE_KEYS.autoSettings, DEFAULT_AUTO_SETTINGS, (obj) =>
      obj && typeof obj === "object" ? { ...DEFAULT_AUTO_SETTINGS, ...obj } : { ...DEFAULT_AUTO_SETTINGS }
    ),
    activeView: loadStringStorage(STORAGE_KEYS.activeView, "radar") === "cabinet" ? "cabinet" : "radar",
    onlyFavorites: false,
    activePreset: "all",
    isParsing: false,
    runCounter: 0,
    lastRunStats: { inserted: 0, skipped: 0, dropped: 0 },
    currentModalId: null,
    filters: {
      keywords: "",
      stopwords: "",
      law: "all",
      region: "all",
      budgetMin: "",
      budgetMax: "",
      sort: "newest"
    }
  };

  /** Ссылки на DOM-элементы */
  const dom = {
    siteHeader: document.querySelector(".site-header"),
    tabBtnRadar: document.getElementById("tabBtnRadar"),
    tabBtnCabinet: document.getElementById("tabBtnCabinet"),
    profileBadgeBtn: document.getElementById("profileBadgeBtn"),
    cabinetPanel: document.getElementById("cabinetPanel"),
    btnCloseCabinet: document.getElementById("btnCloseCabinet"),
    favCountBadge: document.getElementById("favCountBadge"),
    btnToggleFavorites: document.getElementById("btnToggleFavorites"),
    btnExportCsv: document.getElementById("btnExportCsv"),
    btnExportJson: document.getElementById("btnExportJson"),
    btnRunParser: document.getElementById("btnRunParser"),
    btnRunParserText: document.getElementById("btnRunParserText"),
    copyFeedback: document.getElementById("copyFeedback"),
    footerCopyFeedback: document.getElementById("footerCopyFeedback"),

    cabinetFavCount: document.getElementById("cabinetFavCount"),
    btnExportFavCsv: document.getElementById("btnExportFavCsv"),
    cabinetFavoritesList: document.getElementById("cabinetFavoritesList"),
    inputPresetName: document.getElementById("inputPresetName"),
    btnSavePreset: document.getElementById("btnSavePreset"),
    cabinetPresetsList: document.getElementById("cabinetPresetsList"),
    selectAutoFreq: document.getElementById("selectAutoFreq"),
    chkNotifyTg: document.getElementById("chkNotifyTg"),
    chkNotifyEmail: document.getElementById("chkNotifyEmail"),
    chkNotifyUrgent: document.getElementById("chkNotifyUrgent"),
    btnSaveAutoSettings: document.getElementById("btnSaveAutoSettings"),
    autoSettingsStatus: document.getElementById("autoSettingsStatus"),

    kpiCount: document.getElementById("kpiCount"),
    kpiCountSub: document.getElementById("kpiCountSub"),
    kpiTotalSum: document.getElementById("kpiTotalSum"),
    kpiAvgSum: document.getElementById("kpiAvgSum"),
    kpiUrgentSub: document.getElementById("kpiUrgentSub"),
    kpiDedup: document.getElementById("kpiDedup"),

    inputKeywords: document.getElementById("inputKeywords"),
    inputStopwords: document.getElementById("inputStopwords"),
    selectLaw: document.getElementById("selectLaw"),
    selectRegion: document.getElementById("selectRegion"),
    inputBudgetMin: document.getElementById("inputBudgetMin"),
    inputBudgetMax: document.getElementById("inputBudgetMax"),
    selectSort: document.getElementById("selectSort"),
    btnResetFilters: document.getElementById("btnResetFilters"),
    btnEmptyReset: document.getElementById("btnEmptyReset"),
    presetChips: Array.from(document.querySelectorAll(".chip[data-preset]")),
    exportStatusToast: document.getElementById("exportStatusToast"),

    distTotalLabel: document.getElementById("distTotalLabel"),
    distBar44: document.getElementById("distBar44"),
    distBar223: document.getElementById("distBar223"),
    distBarComm: document.getElementById("distBarComm"),
    distLegend44: document.getElementById("distLegend44"),
    distLegend223: document.getElementById("distLegend223"),
    distLegendComm: document.getElementById("distLegendComm"),

    parserStateBadge: document.getElementById("parserStateBadge"),
    parserRunMeta: document.getElementById("parserRunMeta"),
    parserLogOutput: document.getElementById("parserLogOutput"),
    btnToggleLog: document.getElementById("btnToggleLog"),

    tendersTableBody: document.getElementById("tendersTableBody"),
    emptyState: document.getElementById("emptyState"),
    tableSummaryNote: document.getElementById("tableSummaryNote"),

    tenderModal: document.getElementById("tenderModal"),
    btnCloseModal: document.getElementById("btnCloseModal"),
    btnModalCloseFooter: document.getElementById("btnModalCloseFooter"),
    btnModalFavorite: document.getElementById("btnModalFavorite"),
    modalTenderId: document.getElementById("modalTenderId"),
    modalLawBadge: document.getElementById("modalLawBadge"),
    modalDeadlineBadge: document.getElementById("modalDeadlineBadge"),
    modalNewBadge: document.getElementById("modalNewBadge"),
    modalTitle: document.getElementById("modalTitle"),
    modalBudget: document.getElementById("modalBudget"),
    modalGuarantee: document.getElementById("modalGuarantee"),
    modalDeadline: document.getElementById("modalDeadline"),
    modalPublished: document.getElementById("modalPublished"),
    modalCustomer: document.getElementById("modalCustomer"),
    modalRegion: document.getElementById("modalRegion"),
    modalDescription: document.getElementById("modalDescription"),
    modalTags: document.getElementById("modalTags"),
    modalMatchReason: document.getElementById("modalMatchReason"),
    modalSourceUrl: document.getElementById("modalSourceUrl"),

    btnOpenSupport: document.getElementById("btnOpenSupport"),
    btnFooterSupport: document.getElementById("btnFooterSupport"),
    supportModal: document.getElementById("supportModal"),
    btnCloseSupportModal: document.getElementById("btnCloseSupportModal"),
    btnCancelSupport: document.getElementById("btnCancelSupport"),
    supportForm: document.getElementById("supportForm"),
    supportTopic: document.getElementById("supportTopic"),
    supportContact: document.getElementById("supportContact"),
    supportMessage: document.getElementById("supportMessage"),
    supportError: document.getElementById("supportError"),
    supportSuccessBox: document.getElementById("supportSuccessBox"),
    supportTicketNumber: document.getElementById("supportTicketNumber"),
    supportTicketSummary: document.getElementById("supportTicketSummary"),
    btnNewSupportTicket: document.getElementById("btnNewSupportTicket"),
    btnDoneSupportModal: document.getElementById("btnDoneSupportModal")
  };

  function loadJsonStorage(key, fallback, transform) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return transform ? transform(fallback) : fallback;
      const parsed = JSON.parse(raw);
      return transform ? transform(parsed) : parsed;
    } catch {
      return transform ? transform(fallback) : fallback;
    }
  }

  function loadStringStorage(key, fallback) {
    try {
      return localStorage.getItem(key) || fallback;
    } catch {
      return fallback;
    }
  }

  function saveJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Игнорируем ограничения хранения в приватных вкладках
    }
  }

  function saveStringStorage(key, value) {
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // Игнорируем ограничения хранения
    }
  }

  function formatRub(amount) {
    return (
      new Intl.NumberFormat("ru-RU", {
        maximumFractionDigits: 0
      }).format(Math.round(amount)) + " ₽"
    );
  }

  function parseTerms(raw) {
    if (!raw || !raw.trim()) return [];
    const splitter = /[,;\n]/.test(raw) ? /[,;\n]+/ : /\s+/;
    return raw
      .split(splitter)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function buildSearchBlob(tender) {
    return [
      tender.id,
      tender.title,
      tender.description,
      tender.customer,
      tender.region,
      tender.law,
      tender.tags.join(" ")
    ]
      .join(" ")
      .toLowerCase();
  }

  function getLawGroup(law) {
    if (law === "44-ФЗ") return "44";
    if (law === "223-ФЗ") return "223";
    return "comm";
  }

  function getLawBadgeInfo(law) {
    if (law === "44-ФЗ") {
      return { className: "law-badge--44fz", label: "44-ФЗ" };
    }
    if (law === "223-ФЗ") {
      return { className: "law-badge--223fz", label: "223-ФЗ" };
    }
    return { className: "law-badge--comm", label: `Коммерция · ${law}` };
  }

  function getDeadlineBadgeInfo(daysLeft) {
    if (daysLeft <= 2) {
      return {
        className: "deadline-badge--urgent",
        rowClass: "row-urgent",
        meterClass: "deadline-meter-fill--urgent",
        meterPct: daysLeft <= 1 ? 94 : 84,
        label: `ост. ${daysLeft} дн.`
      };
    }
    if (daysLeft <= 5) {
      return {
        className: "deadline-badge--soon",
        rowClass: "row-soon",
        meterClass: "deadline-meter-fill--soon",
        meterPct: Math.round(74 - (daysLeft - 3) * 8),
        label: `ост. ${daysLeft} дн.`
      };
    }
    return {
      className: "deadline-badge--normal",
      rowClass: "",
      meterClass: "deadline-meter-fill--normal",
      meterPct: Math.max(18, Math.min(44, Math.round(52 - daysLeft * 2))),
      label: `${daysLeft} дн.`
    };
  }

  function populateRegionsDropdown() {
    const current = dom.selectRegion.value || "all";
    const regions = Array.from(new Set(state.tenders.map((t) => t.region))).sort((a, b) =>
      a.localeCompare(b, "ru")
    );
    dom.selectRegion.innerHTML = '<option value="all">Все регионы</option>';
    regions.forEach((region) => {
      const opt = document.createElement("option");
      opt.value = region;
      opt.textContent = region;
      dom.selectRegion.appendChild(opt);
    });
    if (regions.includes(current)) {
      dom.selectRegion.value = current;
    }
  }

  /** Вычисление отфильтрованной выборки */
  function applyFilters() {
    const kwTerms = parseTerms(state.filters.keywords);
    const swTerms = parseTerms(state.filters.stopwords);
    const minBudget = state.filters.budgetMin !== "" ? Number(state.filters.budgetMin) : null;
    const maxBudget = state.filters.budgetMax !== "" ? Number(state.filters.budgetMax) : null;

    const result = state.tenders.filter((tender) => {
      if (state.onlyFavorites && !state.favorites.has(tender.id)) {
        return false;
      }

      if (state.filters.law === "commercial") {
        if (tender.law === "44-ФЗ" || tender.law === "223-ФЗ") return false;
      } else if (state.filters.law !== "all" && tender.law !== state.filters.law) {
        return false;
      }

      if (state.filters.region !== "all" && tender.region !== state.filters.region) {
        return false;
      }

      if (minBudget !== null && !Number.isNaN(minBudget) && tender.budget < minBudget) {
        return false;
      }

      if (maxBudget !== null && !Number.isNaN(maxBudget) && tender.budget > maxBudget) {
        return false;
      }

      const blob = buildSearchBlob(tender);

      for (const sw of swTerms) {
        if (blob.includes(sw)) {
          return false;
        }
      }

      if (kwTerms.length > 0) {
        const hasMatch = kwTerms.some((kw) => blob.includes(kw));
        if (!hasMatch) return false;
      }

      return true;
    });

    const sortMode = state.filters.sort;
    result.sort((a, b) => {
      if (sortMode === "budget_desc") return b.budget - a.budget;
      if (sortMode === "budget_asc") return a.budget - b.budget;
      if (sortMode === "deadline_asc") return a.daysLeft - b.daysLeft || b.budget - a.budget;
      if (a.isNew !== b.isNew) return a.isNew ? -1 : 1;
      if (a.publishedAgo !== b.publishedAgo) return a.publishedAgo - b.publishedAgo;
      return b.budget - a.budget;
    });

    state.filtered = result;
    syncQuickChipsUI();
    renderKPI();
    renderDistribution();
    renderTable();
    renderCabinetFavorites();
  }

  function renderKPI() {
    const count = state.filtered.length;
    const totalInBase = state.tenders.length;
    const totalSum = state.filtered.reduce((acc, item) => acc + item.budget, 0);
    const avgSum = count > 0 ? totalSum / count : 0;
    const urgentCount = state.filtered.filter((item) => item.daysLeft <= 2).length;

    dom.kpiCount.textContent = String(count);
    dom.kpiCountSub.textContent = state.onlyFavorites
      ? `в избранном (всего в базе ${totalInBase})`
      : `из ${totalInBase} записей в базе`;
    dom.kpiTotalSum.textContent = formatRub(totalSum);
    dom.kpiAvgSum.textContent = formatRub(avgSum);
    dom.kpiUrgentSub.textContent = `Горящих (≤ 2 дн.): ${urgentCount}`;
    dom.kpiDedup.textContent = `Новых: ${state.lastRunStats.inserted} · Дублей: ${state.lastRunStats.skipped}`;

    dom.favCountBadge.textContent = String(state.favorites.size);
    dom.btnToggleFavorites.classList.toggle("is-active", state.onlyFavorites);
    dom.btnToggleFavorites.setAttribute("aria-pressed", String(state.onlyFavorites));
  }

  /** Отрисовка цветной полосы распределения по площадкам */
  function renderDistribution() {
    const buckets = {
      "44": { count: 0, sum: 0 },
      "223": { count: 0, sum: 0 },
      comm: { count: 0, sum: 0 }
    };

    state.filtered.forEach((item) => {
      const grp = getLawGroup(item.law);
      buckets[grp].count += 1;
      buckets[grp].sum += item.budget;
    });

    const totalSum = buckets["44"].sum + buckets["223"].sum + buckets.comm.sum;
    const totalCount = state.filtered.length;
    dom.distTotalLabel.textContent = `${totalCount} лотов · ${formatRub(totalSum)}`;

    const pct = (key) => {
      if (totalSum > 0) return Math.round((buckets[key].sum / totalSum) * 100);
      if (totalCount > 0) return Math.round((buckets[key].count / totalCount) * 100);
      return 0;
    };

    const p44 = pct("44");
    const p223 = pct("223");
    const pComm = totalCount > 0 ? Math.max(0, 100 - p44 - p223) : 0;

    if (totalCount === 0) {
      dom.distBar44.style.width = "0%";
      dom.distBar223.style.width = "0%";
      dom.distBarComm.style.width = "0%";
    } else {
      dom.distBar44.style.width = `${p44}%`;
      dom.distBar223.style.width = `${p223}%`;
      dom.distBarComm.style.width = `${pComm}%`;
    }

    dom.distLegend44.textContent = `${buckets["44"].count} · ${formatRub(buckets["44"].sum)} (${p44}%)`;
    dom.distLegend223.textContent = `${buckets["223"].count} · ${formatRub(buckets["223"].sum)} (${p223}%)`;
    dom.distLegendComm.textContent = `${buckets.comm.count} · ${formatRub(buckets.comm.sum)} (${pComm}%)`;
  }

  function renderTable() {
    const rows = state.filtered;
    if (rows.length === 0) {
      dom.tendersTableBody.innerHTML = "";
      dom.emptyState.hidden = false;
      dom.tableSummaryNote.textContent = "Совпадений по заданным фильтрам не найдено";
      return;
    }

    dom.emptyState.hidden = true;
    dom.tableSummaryNote.textContent = `Показано ${rows.length} лотов · кликните по строке для просмотра карточки и скоринга`;

    dom.tendersTableBody.innerHTML = rows
      .map((tender) => {
        const isFav = state.favorites.has(tender.id);
        const lawBadge = getLawBadgeInfo(tender.law);
        const deadlineBadge = getDeadlineBadgeInfo(tender.daysLeft);
        const tagsHtml = tender.tags
          .map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`)
          .join("");
        const rowClasses = [
          deadlineBadge.rowClass,
          tender.isNew ? "row-is-new" : "",
          state.currentModalId === tender.id ? "row-is-selected" : ""
        ]
          .filter(Boolean)
          .join(" ");

        return `
          <tr data-tender-id="${escapeHtml(tender.id)}" class="${rowClasses}">
            <td class="col-id" data-label="Извещение / ЭТП">
              <span class="cell-id-num mono">${escapeHtml(tender.id)}</span>
              <div class="cell-badges">
                <span class="law-badge ${lawBadge.className}">${escapeHtml(lawBadge.label)}</span>
                ${tender.isNew ? '<span class="new-badge">НОВОЕ</span>' : ""}
              </div>
            </td>
            <td class="col-title" data-label="Предмет закупки">
              <div class="tender-name">${escapeHtml(tender.title)}</div>
              <div class="tags-row">${tagsHtml}</div>
            </td>
            <td class="col-customer" data-label="Заказчик и регион">
              <div class="customer-name">${escapeHtml(tender.customer)}</div>
              <div class="region-name">${escapeHtml(tender.region)}</div>
            </td>
            <td class="col-budget" data-label="НМЦК">
              <span class="budget-amount mono">${formatRub(tender.budget)}</span>
            </td>
            <td class="col-deadline" data-label="Срок подачи">
              <div class="deadline-cell-wrap">
                <div class="deadline-top-row">
                  <span class="deadline-date mono">${escapeHtml(tender.deadline)}</span>
                  <span class="deadline-badge ${deadlineBadge.className}">${escapeHtml(deadlineBadge.label)}</span>
                </div>
                <div class="deadline-meter" aria-hidden="true">
                  <span class="deadline-meter-fill ${deadlineBadge.meterClass}" style="width: ${deadlineBadge.meterPct}%"></span>
                </div>
              </div>
            </td>
            <td class="col-fav" data-label="Избранное">
              <button
                type="button"
                class="fav-btn ${isFav ? "is-fav" : ""}"
                data-fav-toggle="${escapeHtml(tender.id)}"
                aria-label="${isFav ? "Убрать из избранного" : "Добавить в избранное"}"
                aria-pressed="${String(isFav)}"
                title="${isFav ? "Убрать из избранного" : "Добавить в избранное"}"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
              </button>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  /* ========================================================================
     Кабинет мониторинга: переключение, Избранное, Пресеты, Настройки автопарсинга
     ======================================================================== */

  function setActiveView(viewName) {
    state.activeView = viewName === "cabinet" ? "cabinet" : "radar";
    saveStringStorage(STORAGE_KEYS.activeView, state.activeView);

    const isCabinet = state.activeView === "cabinet";
    dom.cabinetPanel.hidden = !isCabinet;
    dom.tabBtnRadar.classList.toggle("is-active", !isCabinet);
    dom.tabBtnRadar.setAttribute("aria-selected", String(!isCabinet));
    dom.tabBtnCabinet.classList.toggle("is-active", isCabinet);
    dom.tabBtnCabinet.setAttribute("aria-selected", String(isCabinet));
  }

  function getFavoriteItems() {
    return state.tenders.filter((t) => state.favorites.has(t.id));
  }

  function renderCabinetFavorites() {
    const favItems = getFavoriteItems();
    dom.cabinetFavCount.textContent = `${favItems.length} закупок отложено`;
    dom.btnExportFavCsv.disabled = favItems.length === 0;

    if (favItems.length === 0) {
      dom.cabinetFavoritesList.innerHTML =
        '<div class="cabinet-empty">Избранное пусто. Отметьте нужные закупки звёздочкой в таблице ниже.</div>';
      return;
    }

    dom.cabinetFavoritesList.innerHTML = favItems
      .map((item) => {
        const badge = getLawBadgeInfo(item.law);
        return `
          <div class="fav-item-card">
            <div class="fav-item-top">
              <span class="law-badge ${badge.className}">${escapeHtml(badge.label)}</span>
              <span class="mono">${formatRub(item.budget)}</span>
            </div>
            <div class="fav-item-title" data-open-fav="${escapeHtml(item.id)}">${escapeHtml(item.title)}</div>
            <div class="fav-item-meta">
              <span class="mono">${escapeHtml(item.id)}</span>
              <button type="button" class="mini-action-btn mini-action-btn--del" data-remove-fav="${escapeHtml(item.id)}">Удалить</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function describePresetFilters(f) {
    const parts = [];
    if (f.keywords) parts.push(`ключи: ${f.keywords}`);
    if (f.stopwords) parts.push(`стоп: ${f.stopwords}`);
    if (f.law && f.law !== "all") parts.push(f.law === "commercial" ? "Коммерция" : f.law);
    if (f.region && f.region !== "all") parts.push(f.region);
    if (f.budgetMin) parts.push(`от ${formatRub(Number(f.budgetMin))}`);
    if (f.budgetMax) parts.push(`до ${formatRub(Number(f.budgetMax))}`);
    return parts.length ? parts.join(" · ") : "Без ограничений (все лоты)";
  }

  function renderCabinetPresets() {
    const allPresets = [...state.userPresets, ...BUILTIN_CABINET_PRESETS];
    dom.cabinetPresetsList.innerHTML = allPresets
      .map((preset) => {
        const deleteBtn = preset.builtin
          ? ""
          : `<button type="button" class="mini-action-btn mini-action-btn--del" data-delete-preset="${escapeHtml(preset.id)}">Удалить</button>`;
        return `
          <div class="preset-item-card">
            <div class="preset-item-top">
              <strong style="font-size:12px;">${escapeHtml(preset.name)}</strong>
              <div style="display:flex;gap:4px;">
                <button type="button" class="mini-action-btn mini-action-btn--apply" data-apply-preset="${escapeHtml(preset.id)}">Применить</button>
                ${deleteBtn}
              </div>
            </div>
            <div class="preset-desc">${escapeHtml(describePresetFilters(preset.filters))}</div>
          </div>
        `;
      })
      .join("");
  }

  function saveCurrentFilterAsPreset() {
    const customName = dom.inputPresetName.value.trim();
    const fallbackName = state.filters.keywords
      ? `Фильтр: ${state.filters.keywords.slice(0, 26)}`
      : `Выборка #${state.userPresets.length + 1}`;
    const name = customName || fallbackName;

    const newPreset = {
      id: `user-${Date.now()}`,
      name,
      builtin: false,
      filters: {
        keywords: state.filters.keywords,
        stopwords: state.filters.stopwords,
        law: state.filters.law,
        region: state.filters.region,
        budgetMin: state.filters.budgetMin,
        budgetMax: state.filters.budgetMax
      }
    };

    state.userPresets = [newPreset, ...state.userPresets];
    saveJsonStorage(STORAGE_KEYS.presets, state.userPresets);
    dom.inputPresetName.value = "";
    renderCabinetPresets();
    showToast(`Пресет «${name}» сохранён`);
  }

  function applyCabinetPreset(presetId) {
    const allPresets = [...state.userPresets, ...BUILTIN_CABINET_PRESETS];
    const preset = allPresets.find((p) => p.id === presetId);
    if (!preset) return;

    state.onlyFavorites = false;
    state.filters = {
      ...state.filters,
      keywords: preset.filters.keywords || "",
      stopwords: preset.filters.stopwords || "",
      law: preset.filters.law || "all",
      region: preset.filters.region || "all",
      budgetMin: preset.filters.budgetMin || "",
      budgetMax: preset.filters.budgetMax || ""
    };

    syncInputsFromState();
    applyFilters();
    showToast(`Применён пресет «${preset.name}»`);
  }

  function deleteUserPreset(presetId) {
    state.userPresets = state.userPresets.filter((p) => p.id !== presetId);
    saveJsonStorage(STORAGE_KEYS.presets, state.userPresets);
    renderCabinetPresets();
  }

  function syncAutoSettingsInputs() {
    dom.selectAutoFreq.value = state.autoSettings.frequency || "hourly";
    dom.chkNotifyTg.checked = Boolean(state.autoSettings.notifyTg);
    dom.chkNotifyEmail.checked = Boolean(state.autoSettings.notifyEmail);
    dom.chkNotifyUrgent.checked = Boolean(state.autoSettings.notifyUrgent);
    if (state.autoSettings.updatedAt) {
      dom.autoSettingsStatus.textContent = `Сохранено (${state.autoSettings.updatedAt})`;
    }
  }

  function saveAutoSettings() {
    const nowTime = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    state.autoSettings = {
      frequency: dom.selectAutoFreq.value,
      notifyTg: dom.chkNotifyTg.checked,
      notifyEmail: dom.chkNotifyEmail.checked,
      notifyUrgent: dom.chkNotifyUrgent.checked,
      updatedAt: nowTime
    };
    saveJsonStorage(STORAGE_KEYS.autoSettings, state.autoSettings);
    dom.autoSettingsStatus.textContent = `Настройки применены (${nowTime})`;
    showToast("Настройки автопарсинга сохранены");
  }

  /* ========================================================================
     Модальные окна (Карточка тендера + Тикет поддержки) и копирование телефонов
     ======================================================================== */

  function buildMatchExplanation(tender) {
    const kwTerms = parseTerms(state.filters.keywords);
    const swTerms = parseTerms(state.filters.stopwords);
    const reasons = [];

    if (kwTerms.length > 0) {
      const matchedInTitle = kwTerms.filter((kw) => tender.title.toLowerCase().includes(kw));
      const matchedInTags = kwTerms.filter((kw) =>
        tender.tags.some((t) => t.toLowerCase().includes(kw))
      );
      const matchedOther = kwTerms.filter(
        (kw) =>
          buildSearchBlob(tender).includes(kw) &&
          !matchedInTitle.includes(kw) &&
          !matchedInTags.includes(kw)
      );

      if (matchedInTitle.length) {
        reasons.push(`совпадение в названии: «${matchedInTitle.join("», «")}»`);
      }
      if (matchedInTags.length) {
        reasons.push(`совпадение по тегам: «${matchedInTags.join("», «")}»`);
      }
      if (matchedOther.length) {
        reasons.push(`совпадение в описании/реквизитах: «${matchedOther.join("», «")}»`);
      }
    } else {
      reasons.push(`профильные теги лота: ${tender.tags.join(", ")}`);
    }

    if (swTerms.length > 0) {
      reasons.push(`стоп-слова (${swTerms.join(", ")}) не обнаружены`);
    } else {
      reasons.push("стоп-слова не ограничивают выдачу");
    }

    reasons.push(`НМЦК ${formatRub(tender.budget)} соответствует текущему диапазону`);
    reasons.push(`ключ tender_id=${tender.id} уникален в хранилище`);

    return reasons.join("; ") + ".";
  }

  function syncSelectedRowHighlight() {
    const rows = dom.tendersTableBody.querySelectorAll("tr[data-tender-id]");
    rows.forEach((row) => {
      row.classList.toggle("row-is-selected", row.dataset.tenderId === state.currentModalId);
    });
  }

  function openModal(tenderId) {
    const tender = state.tenders.find((t) => t.id === tenderId);
    if (!tender) return;

    const lawBadge = getLawBadgeInfo(tender.law);
    const deadlineBadge = getDeadlineBadgeInfo(tender.daysLeft);

    state.currentModalId = tender.id;
    syncSelectedRowHighlight();
    dom.modalTenderId.textContent = `№ ${tender.id}`;
    dom.modalLawBadge.className = `law-badge ${lawBadge.className}`;
    dom.modalLawBadge.textContent = lawBadge.label;
    dom.modalDeadlineBadge.className = `deadline-badge ${deadlineBadge.className}`;
    dom.modalDeadlineBadge.textContent = deadlineBadge.label;
    dom.modalNewBadge.hidden = !tender.isNew;
    dom.modalTitle.textContent = tender.title;
    dom.modalBudget.textContent = formatRub(tender.budget);
    dom.modalGuarantee.textContent = tender.guarantee;
    dom.modalDeadline.textContent = tender.deadline;
    dom.modalPublished.textContent = tender.publishedAt;
    dom.modalCustomer.textContent = tender.customer;
    dom.modalRegion.textContent = tender.region;
    dom.modalDescription.textContent = tender.description;
    dom.modalTags.innerHTML = tender.tags
      .map((tag) => `<span class="tag-pill">${escapeHtml(tag)}</span>`)
      .join("");
    dom.modalMatchReason.textContent = buildMatchExplanation(tender);
    dom.modalSourceUrl.textContent = tender.sourceUrl;

    updateModalFavoriteButton();
    dom.tenderModal.hidden = false;
    dom.btnCloseModal.focus();
  }

  function updateModalFavoriteButton() {
    if (!state.currentModalId) return;
    const isFav = state.favorites.has(state.currentModalId);
    dom.btnModalFavorite.textContent = isFav ? "Убрать из избранного" : "Добавить в избранное";
    dom.btnModalFavorite.classList.toggle("is-active", isFav);
  }

  function closeTenderModal() {
    if (dom.tenderModal.hidden) return;
    dom.tenderModal.hidden = true;
    state.currentModalId = null;
    syncSelectedRowHighlight();
  }

  function openSupportModal() {
    dom.supportError.hidden = true;
    dom.supportForm.hidden = false;
    dom.supportSuccessBox.hidden = true;
    dom.supportModal.hidden = false;
    dom.supportContact.focus();
  }

  function closeSupportModal() {
    if (dom.supportModal.hidden) return;
    dom.supportModal.hidden = true;
  }

  function handleSupportSubmit(event) {
    event.preventDefault();
    const topic = dom.supportTopic.value;
    const contact = dom.supportContact.value.trim();
    const message = dom.supportMessage.value.trim();

    if (!contact || !message) {
      dom.supportError.textContent = "Укажите контакт для ответа и краткое описание вопроса.";
      dom.supportError.hidden = false;
      return;
    }

    dom.supportError.hidden = true;
    const seq = Number(loadStringStorage(STORAGE_KEYS.ticketCounter, "1042")) + 1;
    saveStringStorage(STORAGE_KEYS.ticketCounter, String(seq));
    const ticketNumber = `TR-2026-${seq}`;

    dom.supportTicketNumber.textContent = ticketNumber;
    dom.supportTicketSummary.textContent = `Тема: «${topic}» · Контакт: ${contact}`;
    dom.supportForm.hidden = true;
    dom.supportSuccessBox.hidden = false;
    dom.supportMessage.value = "";
  }

  let copyTimer = null;
  async function copyPhoneToClipboard(phoneText) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(phoneText);
      } else {
        const tmp = document.createElement("textarea");
        tmp.value = phoneText;
        tmp.style.position = "fixed";
        tmp.style.opacity = "0";
        document.body.appendChild(tmp);
        tmp.select();
        document.execCommand("copy");
        tmp.remove();
      }
    } catch {
      // Резервный статус всё равно показываем пользователю
    }

    [dom.copyFeedback, dom.footerCopyFeedback].forEach((el) => {
      if (el) {
        el.textContent = `Скопировано: ${phoneText}`;
        el.hidden = false;
      }
    });
    showToast(`Скопировано в буфер: ${phoneText}`);
    if (copyTimer) clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      [dom.copyFeedback, dom.footerCopyFeedback].forEach((el) => {
        if (el) el.hidden = true;
      });
    }, 2600);
  }

  function toggleFavorite(tenderId) {
    if (state.favorites.has(tenderId)) {
      state.favorites.delete(tenderId);
    } else {
      state.favorites.add(tenderId);
    }
    saveJsonStorage(STORAGE_KEYS.favorites, Array.from(state.favorites));
    applyFilters();
    updateModalFavoriteButton();
  }

  /* ========================================================================
     Журнал и симуляция обхода площадок (с SQLite-дедупликацией)
     ======================================================================== */

  function appendLog(message, kind = "info") {
    const now = new Date();
    const timeStr = now.toLocaleTimeString("ru-RU", { hour12: false });
    const row = document.createElement("div");
    row.className = "log-line";

    const timeSpan = document.createElement("span");
    timeSpan.className = "log-time";
    timeSpan.textContent = `[${timeStr}]`;

    const msgSpan = document.createElement("span");
    if (kind === "ok") msgSpan.className = "log-tag-ok";
    if (kind === "skip") msgSpan.className = "log-tag-skip";
    if (kind === "drop") msgSpan.className = "log-tag-drop";
    msgSpan.textContent = message;

    row.appendChild(timeSpan);
    row.appendChild(msgSpan);
    dom.parserLogOutput.appendChild(row);
    dom.parserLogOutput.scrollTop = dom.parserLogOutput.scrollHeight;
  }

  function setLogExpanded(expanded) {
    dom.parserLogOutput.classList.toggle("is-collapsed", !expanded);
    dom.btnToggleLog.setAttribute("aria-expanded", String(expanded));
    dom.btnToggleLog.textContent = expanded ? "Свернуть лог" : "Развернуть лог";
  }

  async function runSimulatedParser() {
    if (state.isParsing) return;
    state.isParsing = true;
    state.runCounter += 1;

    dom.btnRunParser.disabled = true;
    dom.btnRunParser.classList.add("is-parsing");
    if (dom.siteHeader) dom.siteHeader.classList.add("is-parsing");
    dom.btnRunParserText.textContent = "Идёт обход ЭТП...";
    dom.parserStateBadge.className = "state-badge state-running";
    dom.parserStateBadge.textContent = "ОБХОД ЭТП";
    setLogExpanded(true);

    const existingIds = new Set(state.tenders.map((t) => t.id));
    const userStopwords = parseTerms(state.filters.stopwords);
    const activeStopwords = Array.from(new Set([...DEFAULT_STOPWORDS, ...userStopwords]));

    let totalFound = 0;
    let droppedStopwords = 0;
    let skippedDuplicates = 0;
    let insertedCount = 0;
    const newlyAdded = [];

    appendLog(`--- Запуск тестового парсинга #${state.runCounter} | активен UNIQUE INDEX(tender_id) ---`, "info");

    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

    for (const page of LIVE_PARSE_PAGES) {
      await wait(220);
      appendLog(`GET ${page.pageUrl} -> HTTP 200 OK (карточек в выдаче: ${page.candidates.length})`, "info");
      totalFound += page.candidates.length;

      for (const candidate of page.candidates) {
        await wait(140);
        const blob = buildSearchBlob(candidate);
        const hitStopword = activeStopwords.find((sw) => blob.includes(sw));

        if (hitStopword) {
          droppedStopwords += 1;
          appendLog(
            `DROP [STOPWORD: "${hitStopword}"] #${candidate.id} — "${candidate.title.slice(0, 58)}..."`,
            "drop"
          );
          continue;
        }

        if (existingIds.has(candidate.id)) {
          skippedDuplicates += 1;
          appendLog(
            `SKIP [SQLite UNIQUE] #${candidate.id} — запись уже индексирована, дубль пропущен`,
            "skip"
          );
          continue;
        }

        existingIds.add(candidate.id);
        insertedCount += 1;
        newlyAdded.push({
          ...candidate,
          deadline: calcDeadlineDate(candidate.daysLeft),
          publishedAt: calcPublishedDate(candidate.publishedAgo),
          isNew: true
        });
        appendLog(
          `INSERT [SQLite OK] #${candidate.id} | ${candidate.law} | ${formatRub(candidate.budget)} — "${candidate.title.slice(0, 54)}..."`,
          "ok"
        );
      }
    }

    if (newlyAdded.length > 0) {
      state.tenders = [...newlyAdded, ...state.tenders];
      populateRegionsDropdown();
    }

    state.lastRunStats = {
      inserted: insertedCount,
      skipped: skippedDuplicates,
      dropped: droppedStopwords
    };

    appendLog(
      `Итог прогона #${state.runCounter}: найдено ${totalFound}, добавлено новых ${insertedCount}, отброшено по стоп-словам ${droppedStopwords}, дублей пропущено в SQLite ${skippedDuplicates}.`,
      insertedCount > 0 ? "ok" : "skip"
    );

    dom.parserStateBadge.className = "state-badge state-done";
    dom.parserStateBadge.textContent = "ЗАВЕРШЕНО";
    dom.parserRunMeta.textContent = `Последний прогон #${state.runCounter}: +${insertedCount} новых, ${skippedDuplicates} дублей пропущено`;

    applyFilters();

    dom.btnRunParser.disabled = false;
    dom.btnRunParser.classList.remove("is-parsing");
    if (dom.siteHeader) dom.siteHeader.classList.remove("is-parsing");
    dom.btnRunParserText.textContent = "Запустить парсинг";
    state.isParsing = false;
  }

  /* ========================================================================
     Экспорт файлов (CSV с UTF-8 BOM + ';' и JSON)
     ======================================================================== */

  function generateCsvString(items) {
    const headers = [
      "Номер извещения",
      "Площадка / ФЗ",
      "Наименование закупки",
      "Заказчик",
      "Регион",
      "НМЦК (руб.)",
      "Обеспечение заявки",
      "Срок подачи",
      "Осталось дней",
      "Дата публикации",
      "Теги",
      "Источник"
    ];

    const escapeCsvCell = (value) => {
      const text = String(value ?? "");
      if (/[;"\r\n]/.test(text)) {
        return `"${text.replace(/"/g, '""')}"`;
      }
      return text;
    };

    const lines = [headers.map(escapeCsvCell).join(";")];
    items.forEach((item) => {
      const row = [
        item.id,
        item.law,
        item.title,
        item.customer,
        item.region,
        item.budget.toFixed(2),
        item.guarantee,
        item.deadline,
        item.daysLeft,
        item.publishedAt,
        item.tags.join(", "),
        item.sourceUrl
      ];
      lines.push(row.map(escapeCsvCell).join(";"));
    });

    return "\uFEFF" + lines.join("\r\n");
  }

  function generateJsonString(items) {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalCount: items.length,
      totalBudgetRub: items.reduce((sum, item) => sum + item.budget, 0),
      activeFilters: { ...state.filters, onlyFavorites: state.onlyFavorites },
      tenders: items.map((item) => ({
        tender_id: item.id,
        law: item.law,
        title: item.title,
        customer: item.customer,
        region: item.region,
        budget_rub: item.budget,
        guarantee: item.guarantee,
        deadline: item.deadline,
        days_left: item.daysLeft,
        published_at: item.publishedAt,
        tags: item.tags,
        source_url: item.sourceUrl
      }))
    };
    return JSON.stringify(payload, null, 2);
  }

  let toastTimer = null;
  function showToast(message) {
    dom.exportStatusToast.textContent = message;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.exportStatusToast.textContent = "";
    }, 4200);
  }

  function triggerFileDownload(content, mimeType, filename, count) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    window.__tenderRadarLastExport = {
      filename,
      mimeType,
      count,
      content
    };
  }

  function handleExportCsv() {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const csvContent = generateCsvString(state.filtered);
    const filename = `tender-radar-${dateStamp}.csv`;
    triggerFileDownload(csvContent, "text/csv;charset=utf-8;", filename, state.filtered.length);
    showToast(`Скачан ${filename} (${state.filtered.length} строк, UTF-8 BOM)`);
  }

  function handleExportFavoritesCsv() {
    const favItems = getFavoriteItems();
    if (favItems.length === 0) return;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const csvContent = generateCsvString(favItems);
    const filename = `tender-radar-favorites-${dateStamp}.csv`;
    triggerFileDownload(csvContent, "text/csv;charset=utf-8;", filename, favItems.length);
    showToast(`Экспорт избранного: ${filename} (${favItems.length} строк)`);
  }

  function handleExportJson() {
    const dateStamp = new Date().toISOString().slice(0, 10);
    const jsonContent = generateJsonString(state.filtered);
    const filename = `tender-radar-${dateStamp}.json`;
    triggerFileDownload(jsonContent, "application/json;charset=utf-8;", filename, state.filtered.length);
    showToast(`Скачан ${filename} (${state.filtered.length} записей)`);
  }

  /** Синхронизирует подсветку быстрых чипов с фактическими значениями фильтров */
  function syncQuickChipsUI() {
    let matchedKey = null;
    if (!state.onlyFavorites) {
      const f = state.filters;
      for (const [key, cfg] of Object.entries(QUICK_PRESET_CONFIGS)) {
        if (
          f.keywords.trim() === cfg.keywords &&
          f.stopwords.trim() === cfg.stopwords &&
          f.law === cfg.law &&
          f.region === cfg.region &&
          String(f.budgetMin).trim() === cfg.budgetMin &&
          String(f.budgetMax).trim() === cfg.budgetMax
        ) {
          matchedKey = key;
          break;
        }
      }
    }

    state.activePreset = matchedKey;
    dom.presetChips.forEach((chip) => {
      const isMatch = chip.dataset.preset === matchedKey;
      chip.classList.toggle("is-active", isMatch);
      chip.setAttribute("aria-pressed", String(isMatch));
    });
  }

  function applyPreset(presetKey) {
    const cfg = QUICK_PRESET_CONFIGS[presetKey] || QUICK_PRESET_CONFIGS.all;
    state.onlyFavorites = false;
    state.filters = {
      ...state.filters,
      keywords: cfg.keywords,
      stopwords: cfg.stopwords,
      law: cfg.law,
      region: cfg.region,
      budgetMin: cfg.budgetMin,
      budgetMax: cfg.budgetMax
    };

    syncInputsFromState();
    applyFilters();
  }

  function resetAllFilters() {
    state.onlyFavorites = false;
    state.filters = {
      ...QUICK_PRESET_CONFIGS.all,
      sort: "newest"
    };
    syncInputsFromState();
    applyFilters();
  }

  function syncInputsFromState() {
    dom.inputKeywords.value = state.filters.keywords;
    dom.inputStopwords.value = state.filters.stopwords;
    dom.selectLaw.value = state.filters.law;
    dom.selectRegion.value = state.filters.region;
    dom.inputBudgetMin.value = state.filters.budgetMin;
    dom.inputBudgetMax.value = state.filters.budgetMax;
    dom.selectSort.value = state.filters.sort;
  }

  function bindEvents() {
    const onFilterChange = () => {
      state.filters.keywords = dom.inputKeywords.value;
      state.filters.stopwords = dom.inputStopwords.value;
      state.filters.law = dom.selectLaw.value;
      state.filters.region = dom.selectRegion.value;
      state.filters.budgetMin = dom.inputBudgetMin.value;
      state.filters.budgetMax = dom.inputBudgetMax.value;
      state.filters.sort = dom.selectSort.value;
      applyFilters();
    };

    dom.inputKeywords.addEventListener("input", onFilterChange);
    dom.inputStopwords.addEventListener("input", onFilterChange);
    dom.selectLaw.addEventListener("change", onFilterChange);
    dom.selectRegion.addEventListener("change", onFilterChange);
    dom.inputBudgetMin.addEventListener("input", onFilterChange);
    dom.inputBudgetMax.addEventListener("input", onFilterChange);
    dom.selectSort.addEventListener("change", onFilterChange);

    dom.presetChips.forEach((chip) => {
      chip.addEventListener("click", () => applyPreset(chip.dataset.preset));
    });

    dom.btnResetFilters.addEventListener("click", resetAllFilters);
    dom.btnEmptyReset.addEventListener("click", resetAllFilters);

    dom.btnToggleFavorites.addEventListener("click", () => {
      state.onlyFavorites = !state.onlyFavorites;
      applyFilters();
    });

    dom.tabBtnRadar.addEventListener("click", () => setActiveView("radar"));
    dom.tabBtnCabinet.addEventListener("click", () => setActiveView("cabinet"));
    dom.profileBadgeBtn.addEventListener("click", () => {
      setActiveView(state.activeView === "cabinet" ? "radar" : "cabinet");
    });
    dom.btnCloseCabinet.addEventListener("click", () => setActiveView("radar"));

    dom.btnExportFavCsv.addEventListener("click", handleExportFavoritesCsv);
    dom.btnSavePreset.addEventListener("click", saveCurrentFilterAsPreset);
    dom.btnSaveAutoSettings.addEventListener("click", saveAutoSettings);

    dom.cabinetFavoritesList.addEventListener("click", (event) => {
      const removeBtn = event.target.closest("[data-remove-fav]");
      if (removeBtn) {
        toggleFavorite(removeBtn.dataset.removeFav);
        return;
      }
      const openBtn = event.target.closest("[data-open-fav]");
      if (openBtn) {
        openModal(openBtn.dataset.openFav);
      }
    });

    dom.cabinetPresetsList.addEventListener("click", (event) => {
      const applyBtn = event.target.closest("[data-apply-preset]");
      if (applyBtn) {
        applyCabinetPreset(applyBtn.dataset.applyPreset);
        return;
      }
      const delBtn = event.target.closest("[data-delete-preset]");
      if (delBtn) {
        deleteUserPreset(delBtn.dataset.deletePreset);
      }
    });

    dom.btnRunParser.addEventListener("click", runSimulatedParser);
    dom.btnExportCsv.addEventListener("click", handleExportCsv);
    dom.btnExportJson.addEventListener("click", handleExportJson);

    dom.btnToggleLog.addEventListener("click", () => {
      const isCollapsed = dom.parserLogOutput.classList.contains("is-collapsed");
      setLogExpanded(isCollapsed);
    });

    dom.tendersTableBody.addEventListener("click", (event) => {
      const favButton = event.target.closest("[data-fav-toggle]");
      if (favButton) {
        event.stopPropagation();
        toggleFavorite(favButton.dataset.favToggle);
        return;
      }
      const row = event.target.closest("tr[data-tender-id]");
      if (row) {
        openModal(row.dataset.tenderId);
      }
    });

    // Модалка карточки тендера
    dom.btnCloseModal.addEventListener("click", closeTenderModal);
    dom.btnModalCloseFooter.addEventListener("click", closeTenderModal);
    dom.tenderModal.addEventListener("click", (event) => {
      if (event.target && event.target.dataset.closeModal === "true") {
        closeTenderModal();
      }
    });
    dom.btnModalFavorite.addEventListener("click", () => {
      if (state.currentModalId) toggleFavorite(state.currentModalId);
    });

    // Модалка поддержки
    dom.btnOpenSupport.addEventListener("click", openSupportModal);
    dom.btnFooterSupport.addEventListener("click", openSupportModal);
    dom.btnCloseSupportModal.addEventListener("click", closeSupportModal);
    dom.btnCancelSupport.addEventListener("click", closeSupportModal);
    dom.btnDoneSupportModal.addEventListener("click", closeSupportModal);
    dom.btnNewSupportTicket.addEventListener("click", () => {
      dom.supportForm.hidden = false;
      dom.supportSuccessBox.hidden = true;
      dom.supportContact.focus();
    });
    dom.supportModal.addEventListener("click", (event) => {
      if (event.target && event.target.dataset.closeModal === "true") {
        closeSupportModal();
      }
    });
    dom.supportForm.addEventListener("submit", handleSupportSubmit);

    // Копирование телефонов поддержки в шапке и футере
    document.addEventListener("click", (event) => {
      const copyBtn = event.target.closest("[data-copy]");
      if (copyBtn) {
        copyPhoneToClipboard(copyBtn.dataset.copy);
      }
    });

    // Глобальное закрытие любой открытой модалки по Esc
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeTenderModal();
        closeSupportModal();
      }
    });
  }

  function init() {
    populateRegionsDropdown();
    bindEvents();
    renderCabinetPresets();
    syncAutoSettingsInputs();
    setActiveView(state.activeView);
    appendLog("Система готова. Загружен локальный реестр (20 извещений), индекс SQLite UNIQUE(tender_id) активен.", "info");
    appendLog("Нажмите «Запустить тестовый парсинг» для имитации обхода 3 страниц площадок с фильтрацией и дедупликацией.", "info");
    applyFilters();
  }

  init();
})();
