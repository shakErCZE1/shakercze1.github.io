(function () {
  'use strict';

  var STORAGE_LANG_KEY = 'wec-m4-lang';
  var MODULE_RATED_KW = 250;
  var BUOY_DIAMETER_M = 8.5;
  var OPTIMAL_PERIOD_S = 8.5;
  var WAVE_TO_WIRE_EFF = 0.485;

  var PRESETS = {
    shelf: { hs: 2.4, te: 8.0, modules: 6 },
    ocean: { hs: 3.6, te: 10.0, modules: 12 },
    north: { hs: 4.5, te: 11.0, modules: 18 }
  };

  var HERO_MODES = {
    calm: {
      hs: 1.2,
      te: 5.5,
      strokeM: 0.5,
      waveAmpPx: 8,
      wavelengthPx: 195,
      waveSpeed: 1.45,
      pulseSpeed: 0.24,
      phaseKey: 'heroPhaseCalm',
      isStorm: false
    },
    working: {
      hs: 2.5,
      te: 8.2,
      strokeM: 1.4,
      waveAmpPx: 16.5,
      wavelengthPx: 270,
      waveSpeed: 2.15,
      pulseSpeed: 0.48,
      phaseKey: 'heroPhaseWorking',
      isStorm: false
    },
    storm: {
      hs: 4.5,
      te: 10.5,
      strokeM: 2.2,
      waveAmpPx: 25,
      wavelengthPx: 340,
      waveSpeed: 3.1,
      pulseSpeed: 0.85,
      phaseKey: 'heroPhaseStorm',
      isStorm: true
    }
  };

  var I18N = {
    ru: {
      pageTitle: 'WEC-M4 // Технология промышленной волновой энергетики',
      brandAria: 'WEC-M4 — На главную',
      brandSub: 'HYDROKINETIC SYSTEM',
      navAria: 'Разделы сайта',
      navSim: 'Симулятор',
      navSpecs: 'Характеристики',
      navRoadmap: 'Патенты и TRL',
      navDataroom: 'Документация',
      langAria: 'Выбор языка',
      headerCta: 'Data Room',
      menuAria: 'Открыть меню',

      heroBadge: 'КЛАСС: ТОЧЕЧНЫЙ ПОГЛОТИТЕЛЬ PTO · TRL 6 · ШЕЛЬФ И МИКРОСЕТИ',
      heroTitle: 'Промышленное преобразование энергии морских волн',
      heroLead:
        'Модульный волновой преобразователь WEC-M4 с прямым линейным гидромеханическим отбором мощности (PTO) и фазовым удержанием. Проектируется для прибрежных энергокластеров, портовой инфраструктуры и автономных промышленных микросетей.',
      heroPrimaryCta: 'Запросить инвест-пакет',
      heroSecondaryCta: 'Открыть симулятор выработки',
      heroFigCode: 'ЧЕРТЁЖ 01 // РАЗРЕЗ МОДУЛЯ WEC-M4',
      heroFigScale: 'МАСШТАБ 1:120 · D = 8.5 м',
      heroSvgAria: 'Техническая схема модуля WEC-M4',
      svgSwl: 'SWL ±0.0 м',
      svgStroke: 'ХОД ±2.2 м',
      svgBuoyLabel: '01 / БУЙ-ПОГЛОТИТЕЛЬ (GRP)',
      svgRodLabel: '02 / БЕССАЛЬНИКОВЫЙ ШТОК',
      svgPtoLabel: '03 / ГИДРО-PTO 250 кВт',
      svgCableLabel: '04 / КАБЕЛЬ 6.6 кВ',
      svgSeabedLabel: 'ДОННАЯ ПЛИТА · ГЛУБИНА УСТАНОВКИ 15–120 м',
      heroLivePowerLabel: 'Мгновенная отдача модуля',
      heroPhaseLabel: 'Фазовое удержание',
      heroModesAria: 'Выбор морских условий',
      heroModeCalm: 'Штиль',
      heroModeCalmVal: '1.2 м',
      heroModeWorking: 'Рабочая зыбь',
      heroModeWorkingVal: '2.5 м',
      heroModeStorm: 'Шторм',
      heroModeStormVal: '4.5 м',
      heroPhaseCalm: 'АКТИВНОЕ УДЕРЖАНИЕ',
      heroPhaseWorking: 'РЕЗОНАНСНАЯ СИНХРОНИЗАЦИЯ',
      heroPhaseStorm: 'ШТОРМОВОЙ ЛИМИТ 250 кВт',
      heroStrokeSvgTpl: 'ХОД ±{val} м',

      heroMetricsAria: 'Ключевые показатели установки',
      metricRatedVal: '250 кВт',
      metricRatedLbl: 'Номинал 1 модуля',
      metricEffLbl: 'КПД wave-to-wire',
      metricDepthVal: '15–120 м',
      metricDepthLbl: 'Рабочие глубины',
      metricLifeVal: '25 лет',
      metricLifeLbl: 'Расчётный ресурс',

      simTitle: 'Интерактивный расчёт выработки кластера',
      simDesc:
        'Задайте параметры морского волнения и число модулей в массиве, чтобы оценить мгновенную электрическую мощность, коэффициент использования установленной мощности и годовую генерацию.',
      simCanvasHeader: 'МОДЕЛЬ РЕАЛЬНОГО ВРЕМЕНИ // ПРОФИЛЬ ВОЛНЫ И ХОД PTO',
      simCanvasAria: 'Динамическая схема работы волновой установки',
      regimeResonance: 'РЕЗОНАНСНОЕ СЛЕЖЕНИЕ',
      regimeCapped: 'ОГРАНИЧЕНИЕ МОЩНОСТИ PTO',
      simDiagDiaLabel: 'Диаметр буя',
      simDiagDiaVal: '8.5 м',
      simDiagFluxLabel: 'Плотность потока J',
      simDiagLoadLabel: 'Нагрузка / модуль',
      simControlsHeader: 'ПАРАМЕТРЫ СРЕДЫ И КЛАСТЕРА',
      presetsAria: 'Пресеты акваторий',
      presetShelf: 'Шельф',
      presetOcean: 'Зыбь',
      presetNorth: 'Север',
      labelHs: 'Высота волны (м)',
      labelTe: 'Период волны (с)',
      labelModules: 'Количество модулей',
      scaleHsMin: '0.5 м',
      scaleHsMid: '3.2 м',
      scaleHsMax: '6.0 м',
      scaleTeMin: '4.0 с',
      scaleTeMid: '9.0 с',
      scaleTeMax: '14.0 с',
      scaleModMin: '1 мод.',
      scaleModMid: '12 мод.',
      scaleModMax: '24 мод.',
      outPowerLabel: 'Выходная мощность кластера',
      outAepLabel: 'Годовая генерация',
      outFluxLabel: 'Удельная энергия волны',
      outInstalledLabel: 'Установленная мощность',
      simFootnote:
        'Расчёт учитывает резонансную характеристику буя диаметром 8.5 м, КПД преобразования wave-to-wire 48.5%, программное ограничение генератора 250 кВт/модуль и поправку на сезонную изменчивость волнения.',

      unitM: 'м',
      unitS: 'с',
      unitMod: 'мод.',
      unitKw: 'кВт',
      unitMw: 'МВт',
      unitKwPerM: 'кВт/м',
      unitMwhYr: 'МВт·ч/год',
      unitGwhYr: 'ГВт·ч/год',
      subPowerTpl: '{alt} · {pct}% от номинала',
      subCfTpl: 'КИУМ расчётный: {cf}%',
      unitLoadTpl: '{unit} кВт / 250 кВт',
      canvasDepthTitle: 'ГЛУБИНА',
      canvasSwlLabel: 'SWL 0.0 м',
      canvasModulesLabel: 'МОДУЛИ',
      canvasPowerWaveLabel: 'ОТДАЧА P(t)',
      canvasCableLabel: 'ЛИНИЯ ЭКСПОРТА 6.6 кВ',

      specsTitle: 'Технические показатели и паспорт установки',
      specsDesc:
        'Архитектура исключает подводные редукторы с внешним уплотнением вращающегося вала, повышая межсервисный интервал в агрессивной морской среде.',
      kpi1Tag: 'ЭФФЕКТИВНОСТЬ',
      kpi1Title: 'Преобразование wave-to-wire',
      kpi1Text:
        'Фазовое удержание штока синхронизирует собственную частоту поплавка с текущим периодом волны, расширяя зону эффективного захвата энергии в 1.6 раза.',
      kpi2Tag: 'БАТИМЕТРИЯ',
      kpi2Val: '15–120 м',
      kpi2Title: 'Широкий диапазон глубин',
      kpi2Text:
        'Модификации с донным гравитационным основанием (15–45 м) и полупогружным натяжным якорем (45–120 м) без изменения верхнего энергоблока.',
      kpi3Tag: 'НАДЁЖНОСТЬ',
      kpi3Val: '25 лет',
      kpi3Title: 'Ресурс и штормовая защита',
      kpi3Text:
        'При высоте волны свыше 7.5 м контур автоматически переводит поплавок в режим контролируемого притопления, выдерживая штормы с Hmax до 14 м.',
      kpi4Tag: 'ЛОГИСТИКА',
      kpi4Title: 'Контейнерная модульность',
      kpi4Text:
        'Узлы силового блока PTO и секции якоря перевозятся стандартным авто- и морским контейнерным транспортом без привлечения крановых судов.',

      specTableLabel: 'СВОДНАЯ СПЕЦИФИКАЦИЯ СЕРИЙНОГО МОДУЛЯ WEC-M4',
      specTableRef: 'РЕГЛАМЕНТ IEC TS 62600 / DNV-ST-0164',
      thCode: 'Индекс',
      thParam: 'Параметр системы',
      thValue: 'Паспортное значение',
      thNote: 'Условия и примечание',
      row1Param: 'Номинальная электрическая мощность',
      row1Val: '250 кВт (пик 285 кВт)',
      row1Note: 'При Hs = 2.8–4.0 м и Te = 7.5–10.5 с',
      row2Param: 'КПД тракта wave-to-wire',
      row2Note: 'С учётом потерь выпрямителя и экспортного кабеля',
      row3Param: 'Диаметр и масса буя-поглотителя',
      row3Val: '8.5 м / 18.4 т',
      row3Note: 'Композит стеклопластик-эпоксид с ледостойким поясом',
      row4Param: 'Рабочий диапазон глубин',
      row4Val: '15 – 120 м',
      row4Note: 'Береговая шельфовая зона и внешние акватории',
      row5Param: 'Рабочий ход линейного привода',
      row5Val: '±2.2 м (полный 4.4 м)',
      row5Note: 'Электромагнитный клапан фазового удержания',
      row6Param: 'Выходное напряжение кластера',
      row6Val: '6.6 кВ / 10 кВ AC, 50/60 Гц',
      row6Note: 'Синхронизированный инвертор береговой станции',
      row7Param: 'Расчётный срок службы / межсервисный цикл',
      row7Val: '25 лет / 5 лет',
      row7Note: 'Замкнутый гидроконтур с биоразлагаемой средой',
      row8Param: 'Оценка LCOE при кластере 10 МВт',
      row8Val: '0.088 – 0.115 USD / кВт·ч',
      row8Note: 'По данным финансовой модели для КИУМ ≥ 48%',

      roadTitle: 'Патентная защита и этапы пилотирования',
      roadDesc:
        'Ключевые узлы гидромеханического тракта и алгоритмы управления защищены патентным портфелем; проект переходит от испытаний прототипа 1:2 к предсерийному кластеру.',
      ipHeading: 'Контур интеллектуальной собственности',
      ip1Status: 'PCT / НАЦ. ФАЗА',
      ip1Title: 'Двухступенчатый клапан фазового удержания',
      ip1Text:
        'Оптимизирует момент расфиксации поплавка относительно гребня волны без потребления внешней реактивной мощности из сети.',
      ip2Status: 'ПАТЕНТ НА ИЗОБРЕТЕНИЕ',
      ip2Title: 'Бессальниковый магнитосвязанный шток PTO',
      ip2Text:
        'Исключает прямой контакт рабочей жидкости гидроконтура с морской водой, предотвращая абразивный износ уплотнений.',
      ip3Status: 'НОУ-ХАУ / ПО',
      ip3Title: 'Предиктивное управление демпфированием',
      ip3Text:
        'Алгоритм оценки спектра волнения в горизонте 15–20 секунд по показаниям тензодатчиков и перепаду давлений.',
      ip4Status: 'СЕРТИФИКАЦИЯ',
      ip4Title: 'Соответствие DNV-ST-0164 и IEC TS 62600',
      ip4Text:
        'Прочностной и усталостный расчёт корпуса выполнен в соответствии с международными стандартами приливных и волновых установок.',

      trlHeading: 'Шкала готовности и этапы внедрения (TRL 3–9)',
      trlStateDone: 'ЗАВЕРШЕНО',
      trlStateCurrent: 'ТЕКУЩИЙ ЭТАП',
      trlStateInvest: 'ИНВЕСТ-РАУНД',
      trlStateScale: 'МАСШТАБИРОВАНИЕ',
      trl1Title: 'CFD-моделирование и стенд PTO',
      trl1Text: 'Верификация гидродинамического отклика и КПД линейного гидроаккумулятора на стенде замкнутого цикла.',
      trl2Title: 'Испытания в волновом бассейне 1:10',
      trl2Text: 'Подтверждён коэффициент захвата при нерегулярном спектре JONSWAP и отработан алгоритм штормового притопления.',
      trl3Title: 'Морской прототип масштаба 1:2 (60 кВт)',
      trl3Text: 'Наработка на открытой прибрежной акватории, снятие реальной кривой выработки и валидация автономной телеметрии.',
      trl4Title: 'Пилотный кластер 1.5 МВт (6 × WEC-M4)',
      trl4Text: 'Подключение шести полноразмерных модулей к береговой подстанции, прохождение коммерческой приёмки и сертификации.',
      trl5Title: 'Промышленные волновые парки 6–25 МВт',
      trl5Text: 'Серийная поставка модулей по EPC-контрактам для прибрежных энергодефицитных узлов и систем опреснения.',

      formSectionTitle: 'Запрос технической документации и инвест-презентации',
      formSectionDesc:
        'Сформируйте пакет материалов для технического аудита, оценки LCOE и моделирования интеграции под параметры вашей акватории.',
      drPackageHeading: 'Состав пакета Data Room',
      drDoc1Title: 'Технический меморандум и протоколы TRL 6',
      drDoc1Desc: 'Чертежи узлов PTO, расчёт прочности корпуса, результаты испытаний в волновом бассейне и морском полигоне.',
      drDoc2Title: 'Финансовая модель и презентация для инвесторов',
      drDoc2Desc: 'Структура CAPEX/OPEX по серийным партиям, чувствительность LCOE, план финансирования этапа TRL 7–8.',
      drDoc3Title: 'Спецификация сетевой интеграции',
      drDoc3Desc: 'Однолинейные схемы 6.6/10 кВ, требования к донным грунтам, регламент кабельной прокладки и телеметрии.',
      attachLabel: 'ТЕКУЩАЯ КОНФИГУРАЦИЯ СИМУЛЯТОРА',
      attachBtn: 'Приложить расчёт к заявке',
      attachDoneBtn: 'Расчёт добавлен в комментарий',
      attachNotesTpl: '[Конфигурация WEC-M4] Hs={hs} м, Te={te} с, модулей={mod}, выработка={pwr}, AEP={aep}.',

      fNameLabel: 'Имя и должность *',
      fNamePlaceholder: 'Алексей Соколов, директор',
      fCompanyLabel: 'Организация / фонд *',
      fCompanyPlaceholder: 'Инфраструктурный фонд',
      fEmailLabel: 'Корпоративный e-mail *',
      fEmailPlaceholder: 'name@company.org',
      fRoleLabel: 'Профиль партнёрства',
      roleOptInvestor: 'Инвестиционный фонд',
      roleOptUtility: 'Энергокомпания / микросеть',
      roleOptEpc: 'Морской EPC-инжиниринг',
      roleOptResearch: 'Технический аудит / НИОКР',
      fDocsLegend: 'Необходимые разделы документации *',
      fDocTech: 'Технический меморандум (PDF)',
      fDocPitch: 'Презентация и LCOE-модель',
      fDocGrid: 'Схема сетевой интеграции',
      fNotesLabel: 'Параметры акватории или комментарий',
      fNotesPlaceholder: 'Укажите целевую мощность кластера, глубины или характеристики площадки...',
      fNdaLabel: 'Подтверждаю ознакомление с регламентом конфиденциальности материалов Data Room (демонстрационная форма).',
      fSubmitBtn: 'Сформировать запрос документации',
      fSubmitHint: 'Клиентская демонстрация без отправки во внешние сервисы',

      errName: 'Укажите имя и должность (минимум 2 символа).',
      errCompany: 'Укажите название организации или инвестиционного фонда.',
      errEmail: 'Введите корректный корпоративный e-mail адрес.',
      errDocs: 'Выберите хотя бы один документ из пакета Data Room.',
      errNda: 'Необходимо подтвердить условия конфиденциальности Data Room.',

      successTag: 'СТАТУС ЗАПРОСА // ПОДТВЕРЖДЕНО',
      successTitle: 'Запрос на доступ к Data Room сформирован',
      successDesc:
        'Демонстрационная валидация пройдена успешно. Указанные параметры зафиксированы в сводке заявки ниже без перезагрузки страницы.',
      successResetBtn: 'Оформить новый запрос',
      sumContact: 'Контактное лицо',
      sumCompany: 'Организация',
      sumEmail: 'E-mail',
      sumRole: 'Профиль',
      sumDocs: 'Материалы',
      sumNotes: 'Комментарий',
      sumNotesEmpty: 'Не указан',

      footerNote:
        'Демонстрационный презентационный проект для портфолио. Приведённые расчётные параметры носят иллюстративный инженерный характер.',
      footerTop: 'Наверх ↑'
    },

    en: {
      pageTitle: 'WEC-M4 // Utility-Scale Ocean Wave Energy Technology',
      brandAria: 'WEC-M4 — Back to top',
      brandSub: 'HYDROKINETIC SYSTEM',
      navAria: 'Site navigation',
      navSim: 'Simulator',
      navSpecs: 'Specifications',
      navRoadmap: 'IP & TRL',
      navDataroom: 'Data Room',
      langAria: 'Language selector',
      headerCta: 'Data Room',
      menuAria: 'Toggle navigation menu',

      heroBadge: 'CLASS: POINT ABSORBER PTO · TRL 6 · SHELF & MICROGRIDS',
      heroTitle: 'Utility-Scale Ocean Wave Energy Conversion',
      heroLead:
        'WEC-M4 is a modular wave energy converter featuring direct linear hydro-mechanical power take-off (PTO) and phase latching control. Engineered for coastal utility arrays, port electrification, and industrial microgrids.',
      heroPrimaryCta: 'Request Investor Package',
      heroSecondaryCta: 'Launch Yield Simulator',
      heroFigCode: 'DWG 01 // WEC-M4 MODULE CROSS-SECTION',
      heroFigScale: 'SCALE 1:120 · D = 8.5 m',
      heroSvgAria: 'WEC-M4 module technical cross-section',
      svgSwl: 'SWL ±0.0 m',
      svgStroke: 'STROKE ±2.2 m',
      svgBuoyLabel: '01 / ABSORBER BUOY (GRP)',
      svgRodLabel: '02 / SEAL-FREE PTO ROD',
      svgPtoLabel: '03 / HYDRO-PTO 250 kW',
      svgCableLabel: '04 / 6.6 kV EXPORT CABLE',
      svgSeabedLabel: 'SEABED ANCHOR · OPERATING DEPTH 15–120 m',
      heroLivePowerLabel: 'Live module output',
      heroPhaseLabel: 'Phase latching',
      heroModesAria: 'Sea-state selector',
      heroModeCalm: 'Calm',
      heroModeCalmVal: '1.2 m',
      heroModeWorking: 'Working Swell',
      heroModeWorkingVal: '2.5 m',
      heroModeStorm: 'Storm',
      heroModeStormVal: '4.5 m',
      heroPhaseCalm: 'ACTIVE LATCHING',
      heroPhaseWorking: 'RESONANT PHASE LOCK',
      heroPhaseStorm: 'STORM DAMPING · 250 kW CAP',
      heroStrokeSvgTpl: 'STROKE ±{val} m',

      heroMetricsAria: 'Key system specifications',
      metricRatedVal: '250 kW',
      metricRatedLbl: 'Rated module output',
      metricEffLbl: 'Wave-to-wire efficiency',
      metricDepthVal: '15–120 m',
      metricDepthLbl: 'Operating water depth',
      metricLifeVal: '25 years',
      metricLifeLbl: 'Design service life',

      simTitle: 'Interactive Array Yield Simulator',
      simDesc:
        'Adjust sea-state parameters and cluster size to estimate real-time electrical output, capacity factor, and annual energy production (AEP).',
      simCanvasHeader: 'REAL-TIME MODEL // WAVE PROFILE & PTO STROKE',
      simCanvasAria: 'Dynamic cross-section simulation of the wave energy converter',
      regimeResonance: 'RESONANT TRACKING',
      regimeCapped: 'PTO POWER LIMITING',
      simDiagDiaLabel: 'Buoy diameter',
      simDiagDiaVal: '8.5 m',
      simDiagFluxLabel: 'Wave energy flux J',
      simDiagLoadLabel: 'Load / module',
      simControlsHeader: 'SEA STATE & ARRAY PARAMETERS',
      presetsAria: 'Sea state presets',
      presetShelf: 'Shelf',
      presetOcean: 'Swell',
      presetNorth: 'North',
      labelHs: 'Wave Height (m)',
      labelTe: 'Wave Period (s)',
      labelModules: 'Module Count',
      scaleHsMin: '0.5 m',
      scaleHsMid: '3.2 m',
      scaleHsMax: '6.0 m',
      scaleTeMin: '4.0 s',
      scaleTeMid: '9.0 s',
      scaleTeMax: '14.0 s',
      scaleModMin: '1 unit',
      scaleModMid: '12 units',
      scaleModMax: '24 units',
      outPowerLabel: 'Cluster Electrical Output',
      outAepLabel: 'Annual Energy Yield (AEP)',
      outFluxLabel: 'Specific Wave Flux',
      outInstalledLabel: 'Installed Capacity',
      simFootnote:
        'Model accounts for resonant capture width of an 8.5 m buoy, 48.5% wave-to-wire efficiency, 250 kW/unit generator cap, and seasonal sea-state availability.',

      unitM: 'm',
      unitS: 's',
      unitMod: 'units',
      unitKw: 'kW',
      unitMw: 'MW',
      unitKwPerM: 'kW/m',
      unitMwhYr: 'MWh/yr',
      unitGwhYr: 'GWh/yr',
      subPowerTpl: '{alt} · {pct}% of rated',
      subCfTpl: 'Estimated CF: {cf}%',
      unitLoadTpl: '{unit} kW / 250 kW',
      canvasDepthTitle: 'DEPTH',
      canvasSwlLabel: 'SWL 0.0 m',
      canvasModulesLabel: 'ARRAY',
      canvasPowerWaveLabel: 'OUTPUT P(t)',
      canvasCableLabel: '6.6 kV EXPORT BUS',

      specsTitle: 'Technical Metrics & System Datasheet',
      specsDesc:
        'The drivetrain eliminates submerged rotating shaft seals and gearboxes, extending offshore maintenance intervals in corrosive marine environments.',
      kpi1Tag: 'EFFICIENCY',
      kpi1Title: 'Wave-to-Wire Conversion',
      kpi1Text:
        'Phase-latching valve control matches buoy oscillation to incoming wave periods, expanding effective energy capture bandwidth by 1.6x.',
      kpi2Tag: 'BATHYMETRY',
      kpi2Val: '15–120 m',
      kpi2Title: 'Wide Depth Envelope',
      kpi2Text:
        'Supports gravity-base foundations (15–45 m) and tension-leg moorings (45–120 m) with a standardized upper power module.',
      kpi3Tag: 'SURVIVABILITY',
      kpi3Val: '25 years',
      kpi3Title: 'Design Life & Storm Mode',
      kpi3Text:
        'Above 7.5 m wave height, the control loop transitions the float into controlled submergence, surviving extreme storm waves up to Hmax 14 m.',
      kpi4Tag: 'LOGISTICS',
      kpi4Title: '40ft ISO Modularity',
      kpi4Text:
        'PTO cassettes and anchor frames ship via standard container freight and deploy using regional workboats without heavy-lift crane vessels.',

      specTableLabel: 'WEC-M4 PRODUCTION MODULE SPECIFICATION',
      specTableRef: 'STANDARD IEC TS 62600 / DNV-ST-0164',
      thCode: 'Code',
      thParam: 'System Parameter',
      thValue: 'Rated Value',
      thNote: 'Operating Notes',
      row1Param: 'Rated electrical output',
      row1Val: '250 kW (285 kW peak)',
      row1Note: 'At Hs = 2.8–4.0 m and Te = 7.5–10.5 s',
      row2Param: 'Wave-to-wire efficiency',
      row2Note: 'Includes rectifier and export cable losses',
      row3Param: 'Absorber buoy diameter & mass',
      row3Val: '8.5 m / 18.4 t',
      row3Note: 'Glass-epoxy composite hull with ice-strengthened belt',
      row4Param: 'Operating water depth',
      row4Val: '15 – 120 m',
      row4Note: 'Nearshore shelf and outer coastal zones',
      row5Param: 'Linear actuator stroke',
      row5Val: '±2.2 m (4.4 m total)',
      row5Note: 'Solenoid-actuated phase-latching manifold',
      row6Param: 'Cluster export voltage',
      row6Val: '6.6 kV / 10 kV AC, 50/60 Hz',
      row6Note: 'Grid-synchronized onshore inverter station',
      row7Param: 'Design life / service interval',
      row7Val: '25 yr / 5 yr',
      row7Note: 'Closed hydraulic loop with biodegradable fluid',
      row8Param: 'Projected LCOE (10 MW array)',
      row8Val: '0.088 – 0.115 USD / kWh',
      row8Note: 'Financial model baseline for CF ≥ 48%',

      roadTitle: 'IP Protection & TRL Piloting Roadmap',
      roadDesc:
        'Core hydro-mechanical subsystems and predictive damping algorithms are patent-protected as the platform advances from 1:2 sea trials to a 1.5 MW pilot array.',
      ipHeading: 'Intellectual Property Perimeter',
      ip1Status: 'PCT / NATIONAL PHASE',
      ip1Title: 'Two-Stage Phase-Latching Manifold',
      ip1Text:
        'Optimizes buoy release timing relative to wave crests without drawing reactive power from the shore grid.',
      ip2Status: 'GRANTED PATENT',
      ip2Title: 'Seal-Free Magnetically Coupled PTO Rod',
      ip2Text:
        'Isolates hydraulic fluid from seawater, eliminating abrasive dynamic rod seal wear and leakage risks.',
      ip3Status: 'TRADE SECRET / SW',
      ip3Title: 'Predictive Spectral Damping Control',
      ip3Text:
        'Estimates incoming wave spectrum over a 15–20 s horizon from strain-gauge and differential pressure telemetry.',
      ip4Status: 'CERTIFICATION',
      ip4Title: 'DNV-ST-0164 & IEC TS 62600 Compliance',
      ip4Text:
        'Structural fatigue and extreme-load analysis executed per international marine energy standards.',

      trlHeading: 'Technology Readiness & Deployment Gates (TRL 3–9)',
      trlStateDone: 'COMPLETED',
      trlStateCurrent: 'CURRENT STAGE',
      trlStateInvest: 'INVESTMENT ROUND',
      trlStateScale: 'COMMERCIAL SCALE',
      trl1Title: 'CFD Modeling & Bench PTO Rig',
      trl1Text: 'Validated hydrodynamic response and closed-loop linear hydraulic accumulator efficiency.',
      trl2Title: '1:10 Wave Basin Tank Testing',
      trl2Text: 'Verified capture factor across irregular JONSWAP spectra and storm submergence sequence.',
      trl3Title: '1:2 Offshore Prototype (60 kW)',
      trl3Text: 'Open-water coastal sea trials verifying real yield curves and autonomous telemetry.',
      trl4Title: '1.5 MW Pilot Cluster (6 × WEC-M4)',
      trl4Text: 'Grid-connected six-unit nearshore array for commercial acceptance and type certification.',
      trl5Title: '6–25 MW Utility Wave Farms',
      trl5Text: 'Serial EPC delivery for coastal microgrids, port terminals, and desalination plants.',

      formSectionTitle: 'Technical Documentation & Investor Data Room',
      formSectionDesc:
        'Request engineering memos, LCOE sensitivity spreadsheets, and grid-tie specifications tailored to your site wave climate.',
      drPackageHeading: 'Data Room Contents',
      drDoc1Title: 'Technical Memorandum & TRL 6 Test Logs',
      drDoc1Desc: 'PTO assembly drawings, structural fatigue reports, wave-tank and coastal prototype telemetry.',
      drDoc2Title: 'Investor Deck & LCOE Financial Model',
      drDoc2Desc: 'Serial CAPEX/OPEX breakdown, tariff sensitivity, and TRL 7–8 pilot capital allocation.',
      drDoc3Title: 'Grid Integration & Mooring Spec',
      drDoc3Desc: '6.6/10 kV single-line diagrams, seabed geotechnical criteria, cable routing, and SCADA interface.',
      attachLabel: 'CURRENT SIMULATOR CONFIGURATION',
      attachBtn: 'Attach calculation to request',
      attachDoneBtn: 'Calculation attached to notes',
      attachNotesTpl: '[WEC-M4 Config] Hs={hs} m, Te={te} s, modules={mod}, output={pwr}, AEP={aep}.',

      fNameLabel: 'Name & Title *',
      fNamePlaceholder: 'Alexey Sokolov, Director',
      fCompanyLabel: 'Organization / Fund *',
      fCompanyPlaceholder: 'Nordic Infra Partners',
      fEmailLabel: 'Corporate E-mail *',
      fEmailPlaceholder: 'name@company.org',
      fRoleLabel: 'Partnership Profile',
      roleOptInvestor: 'Venture / Infra Fund',
      roleOptUtility: 'Utility / Microgrid',
      roleOptEpc: 'Marine EPC Partner',
      roleOptResearch: 'Technical Due Diligence',
      fDocsLegend: 'Requested Data Room Modules *',
      fDocTech: 'Technical Memorandum (PDF)',
      fDocPitch: 'Investor Deck & LCOE Model',
      fDocGrid: 'Grid Integration Spec',
      fNotesLabel: 'Site Parameters or Technical Notes',
      fNotesPlaceholder: 'Specify target array capacity, water depth, or grid constraints...',
      fNdaLabel: 'I acknowledge Data Room confidentiality terms (client-side demonstration form).',
      fSubmitBtn: 'Submit Documentation Request',
      fSubmitHint: 'Client-side demo without external transmission',

      errName: 'Enter your name and title (at least 2 characters).',
      errCompany: 'Enter your organization or investment fund name.',
      errEmail: 'Enter a valid corporate e-mail address.',
      errDocs: 'Select at least one Data Room document.',
      errNda: 'Please confirm Data Room confidentiality terms.',

      successTag: 'REQUEST STATUS // CONFIRMED',
      successTitle: 'Data Room Access Request Registered',
      successDesc:
        'Client-side validation succeeded. Your parameters are logged in the summary below without reloading the page.',
      successResetBtn: 'Submit Another Request',
      sumContact: 'Contact',
      sumCompany: 'Organization',
      sumEmail: 'E-mail',
      sumRole: 'Profile',
      sumDocs: 'Documents',
      sumNotes: 'Notes',
      sumNotesEmpty: 'Not specified',

      footerNote:
        'Portfolio demonstration site. Engineering figures and yields are modeled for illustrative showcase purposes.',
      footerTop: 'Top ↑'
    }
  };

  var state = {
    lang: document.documentElement.lang === 'en' ? 'en' : 'ru',
    heroMode: 'working',
    heroPhase: 0.7,
    heroPulseOffset: 0.15,
    heroSmooth: { amp: 16.5, wavelength: 270, speed: 2.15, pulseSpeed: 0.48, strokeM: 1.4, baseKw: 132 },
    heroKwTick: 0,
    hs: 2.4,
    te: 8.0,
    modules: 6,
    activePreset: 'shelf',
    simTarget: null,
    simSmooth: { hs: 2.4, te: 8.0, modules: 6, unitRatio: 0.472 },
    phase: 0,
    lastFrameTs: 0,
    powerHistory: [],
    formSubmittedData: null,
    formHasValidationAttempt: false
  };

  var dom = {};

  function cacheDom() {
    dom.langButtons = Array.prototype.slice.call(document.querySelectorAll('.lang-btn'));
    dom.navToggle = document.getElementById('nav-toggle');
    dom.navMenu = document.getElementById('nav-menu');
    dom.navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));

    dom.seaModeButtons = Array.prototype.slice.call(document.querySelectorAll('.sea-mode-btn'));
    dom.heroSchematic = document.getElementById('hero-schematic');
    dom.heroWaveBack = document.getElementById('hero-wave-back');
    dom.heroWaveFill = document.getElementById('hero-wave-fill');
    dom.heroWaveStroke = document.getElementById('hero-wave-stroke');
    dom.heroBuoyGroup = document.getElementById('hero-buoy-group');
    dom.heroBuoyLed = document.getElementById('hero-buoy-led');
    dom.heroRodBody = document.getElementById('hero-rod-body');
    dom.heroRodCore = document.getElementById('hero-rod-core');
    dom.heroCalloutBuoy = document.getElementById('hero-callout-buoy');
    dom.heroPtoFrame = document.getElementById('hero-pto-frame');
    dom.heroPtoBarL = document.getElementById('hero-pto-bar-l');
    dom.heroPtoBarR = document.getElementById('hero-pto-bar-r');
    dom.heroPtoWave = document.getElementById('hero-pto-wave');
    dom.heroCablePath = document.getElementById('hero-cable-path');
    dom.heroCableFlow = document.getElementById('hero-cable-flow');
    dom.heroCablePulses = dom.heroSchematic
      ? Array.prototype.slice.call(dom.heroSchematic.querySelectorAll('.cable-pulse'))
      : [];
    dom.heroSvgStrokeLabel = document.getElementById('hero-svg-stroke-label');
    dom.heroLiveKw = document.getElementById('hero-live-kw');
    dom.heroLiveStroke = document.getElementById('hero-live-stroke');
    dom.heroPhaseMode = document.getElementById('hero-phase-mode');

    dom.presetButtons = Array.prototype.slice.call(document.querySelectorAll('.preset-btn'));
    dom.sliderHs = document.getElementById('slider-hs');
    dom.sliderTe = document.getElementById('slider-te');
    dom.sliderModules = document.getElementById('slider-modules');

    dom.valHs = document.getElementById('val-hs');
    dom.valTe = document.getElementById('val-te');
    dom.valModules = document.getElementById('val-modules');

    dom.outPower = document.getElementById('out-power');
    dom.outPowerUnit = document.getElementById('out-power-unit');
    dom.outPowerSub = document.getElementById('out-power-sub');
    dom.outAep = document.getElementById('out-aep');
    dom.outAepUnit = document.getElementById('out-aep-unit');
    dom.outCf = document.getElementById('out-cf');
    dom.outFlux = document.getElementById('out-flux');
    dom.outInstalled = document.getElementById('out-installed');
    dom.outFluxInline = document.getElementById('out-flux-inline');
    dom.outUnitInline = document.getElementById('out-unit-inline');
    dom.regimeBadge = document.getElementById('sim-regime-badge');
    dom.attachSummary = document.getElementById('attach-summary');
    dom.attachBtn = document.getElementById('attach-sim-btn');

    dom.canvas = document.getElementById('wave-canvas');
    dom.ctx = dom.canvas ? dom.canvas.getContext('2d') : null;

    dom.form = document.getElementById('dataroom-form');
    dom.fieldName = document.getElementById('field-name');
    dom.fieldCompany = document.getElementById('field-company');
    dom.fieldEmail = document.getElementById('field-email');
    dom.fieldRole = document.getElementById('field-role');
    dom.fieldNotes = document.getElementById('field-notes');
    dom.fieldNda = document.getElementById('field-nda');
    dom.docCheckboxes = Array.prototype.slice.call(document.querySelectorAll('input[name="docs"]'));

    dom.errName = document.getElementById('err-name');
    dom.errCompany = document.getElementById('err-company');
    dom.errEmail = document.getElementById('err-email');
    dom.errDocs = document.getElementById('err-docs');
    dom.errNda = document.getElementById('err-nda');

    dom.formSuccess = document.getElementById('form-success');
    dom.successRef = document.getElementById('success-ref');
    dom.successSummary = document.getElementById('success-summary');
    dom.resetFormBtn = document.getElementById('reset-form-btn');
  }

  function t(key) {
    var dict = I18N[state.lang] || I18N.ru;
    return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : key;
  }

  function formatNumber(val, decimals) {
    var locale = state.lang === 'en' ? 'en-US' : 'ru-RU';
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    }).format(val);
  }

  /**
   * Вычисляет физические и энергетические показатели кластера WEC-M4.
   * Учитывает удельный поток волновой энергии J = 0.49 * Hs^2 * Te,
   * резонансный захват буем диаметром 8.5 м с ограничением генератора 250 кВт/мод.
   */
  function calculateWaveOutput(hs, te, modules) {
    var fluxKwPerM = 0.49 * hs * hs * te;
    var periodDeviation = (te - OPTIMAL_PERIOD_S) / 3.9;
    var resonanceFactor = 0.46 + 0.54 * Math.exp(-(periodDeviation * periodDeviation));
    var captureWidthM = BUOY_DIAMETER_M * (1.28 * resonanceFactor);
    var rawUnitKw = fluxKwPerM * captureWidthM * WAVE_TO_WIRE_EFF;
    var unitKw = Math.min(MODULE_RATED_KW, rawUnitKw);
    var isCapped = rawUnitKw >= MODULE_RATED_KW - 0.5;

    var totalKw = unitKw * modules;
    var installedKw = MODULE_RATED_KW * modules;
    var loadFactor = unitKw / MODULE_RATED_KW;

    // Сезонная поправка КИУМ для реалистичной годовой выработки при заданном среднем волнении
    var seasonalAvailability = 0.84 + 0.12 * (1 - loadFactor);
    var capacityFactor = Math.min(0.86, loadFactor * seasonalAvailability);
    var aepMwh = installedKw * 8.76 * capacityFactor;

    return {
      fluxKwPerM: fluxKwPerM,
      unitKw: unitKw,
      rawUnitKw: rawUnitKw,
      totalKw: totalKw,
      installedKw: installedKw,
      loadFactor: loadFactor,
      capacityFactorPct: capacityFactor * 100,
      aepMwh: aepMwh,
      isCapped: isCapped
    };
  }

  function formatPowerDisplay(totalKw) {
    if (totalKw >= 1000) {
      return {
        main: formatNumber(totalKw / 1000, 2),
        unit: t('unitMw'),
        alt: formatNumber(Math.round(totalKw), 0) + ' ' + t('unitKw')
      };
    }
    return {
      main: formatNumber(Math.round(totalKw), 0),
      unit: t('unitKw'),
      alt: formatNumber(totalKw / 1000, 2) + ' ' + t('unitMw')
    };
  }

  function formatAepDisplay(aepMwh) {
    if (aepMwh >= 10000) {
      return {
        main: formatNumber(aepMwh / 1000, 2),
        unit: t('unitGwhYr')
      };
    }
    return {
      main: formatNumber(Math.round(aepMwh), 0),
      unit: t('unitMwhYr')
    };
  }

  function updateSimulatorUI() {
    var res = calculateWaveOutput(state.hs, state.te, state.modules);
    state.simTarget = res;

    dom.valHs.textContent = formatNumber(state.hs, 1) + ' ' + t('unitM');
    dom.valTe.textContent = formatNumber(state.te, 1) + ' ' + t('unitS');
    dom.valModules.textContent = state.modules + ' ' + t('unitMod');

    var pwr = formatPowerDisplay(res.totalKw);
    var aep = formatAepDisplay(res.aepMwh);
    var ratedPct = formatNumber(res.loadFactor * 100, 1);
    var cfStr = formatNumber(res.capacityFactorPct, 1);

    dom.outPower.textContent = pwr.main;
    dom.outPowerUnit.textContent = pwr.unit;
    dom.outPowerSub.textContent = t('subPowerTpl')
      .replace('{alt}', pwr.alt)
      .replace('{pct}', ratedPct);

    dom.outAep.textContent = aep.main;
    dom.outAepUnit.textContent = aep.unit;
    dom.outCf.textContent = t('subCfTpl').replace('{cf}', cfStr);

    var fluxText = formatNumber(res.fluxKwPerM, 1) + ' ' + t('unitKwPerM');
    dom.outFlux.textContent = fluxText;
    dom.outFluxInline.textContent = fluxText;

    dom.outInstalled.textContent = formatNumber(res.installedKw / 1000, 2) + ' ' + t('unitMw');
    dom.outUnitInline.textContent = t('unitLoadTpl').replace('{unit}', formatNumber(Math.round(res.unitKw), 0));

    dom.regimeBadge.textContent = res.isCapped ? t('regimeCapped') : t('regimeResonance');
    dom.regimeBadge.classList.toggle('is-capped', res.isCapped);

    dom.attachSummary.textContent =
      'Hs ' + formatNumber(state.hs, 1) + ' ' + t('unitM') +
      ' · Te ' + formatNumber(state.te, 1) + ' ' + t('unitS') +
      ' · ' + state.modules + ' ' + t('unitMod') +
      ' · ' + pwr.main + ' ' + pwr.unit;
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.title = t('pageTitle');

    var nodes = document.querySelectorAll('[data-i18n]');
    for (var i = 0; i < nodes.length; i++) {
      var key = nodes[i].getAttribute('data-i18n');
      nodes[i].textContent = t(key);
    }

    var placeholderNodes = document.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < placeholderNodes.length; j++) {
      var pKey = placeholderNodes[j].getAttribute('data-i18n-placeholder');
      placeholderNodes[j].setAttribute('placeholder', t(pKey));
    }

    var ariaNodes = document.querySelectorAll('[data-i18n-aria]');
    for (var k = 0; k < ariaNodes.length; k++) {
      var aKey = ariaNodes[k].getAttribute('data-i18n-aria');
      ariaNodes[k].setAttribute('aria-label', t(aKey));
    }

    dom.langButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-lang') === state.lang;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    updateHeroTelemetryUI();
    updateSimulatorUI();

    if (state.formHasValidationAttempt) {
      validateForm();
    }
    if (state.formSubmittedData) {
      renderSuccessSummary(state.formSubmittedData);
    }
  }

  function getHeroModeBaseKw(modeKey) {
    var cfg = HERO_MODES[modeKey] || HERO_MODES.working;
    return calculateWaveOutput(cfg.hs, cfg.te, 1).unitKw;
  }

  function updateHeroTelemetryUI() {
    var cfg = HERO_MODES[state.heroMode] || HERO_MODES.working;
    var baseKw = getHeroModeBaseKw(state.heroMode);
    var strokeFmt = formatNumber(cfg.strokeM, 1);

    dom.seaModeButtons.forEach(function (btn) {
      var active = btn.getAttribute('data-sea-mode') === state.heroMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (dom.heroPhaseMode) {
      dom.heroPhaseMode.textContent = t(cfg.phaseKey);
      dom.heroPhaseMode.classList.toggle('is-storm', cfg.isStorm);
    }

    if (dom.heroLiveStroke) {
      dom.heroLiveStroke.textContent = '±' + strokeFmt + ' ' + t('unitM');
    }

    if (dom.heroSvgStrokeLabel) {
      dom.heroSvgStrokeLabel.textContent = t('heroStrokeSvgTpl').replace('{val}', strokeFmt);
    }

    if (dom.heroLiveKw) {
      dom.heroLiveKw.textContent = formatNumber(Math.round(baseKw), 0);
    }
  }

  function setHeroSeaMode(modeKey) {
    if (!Object.prototype.hasOwnProperty.call(HERO_MODES, modeKey)) return;
    state.heroMode = modeKey;
    state.heroKwTick = 0;
    updateHeroTelemetryUI();
    drawHeroSchematic(0);
  }

  function setLanguage(lang) {
    if (lang !== 'ru' && lang !== 'en') return;
    state.lang = lang;
    try {
      localStorage.setItem(STORAGE_LANG_KEY, lang);
    } catch (e) {}
    applyTranslations();
    drawHeroSchematic(0);
    drawCanvasScene(0);
  }

  function syncPresetState() {
    var matched = null;
    Object.keys(PRESETS).forEach(function (name) {
      var p = PRESETS[name];
      if (Math.abs(p.hs - state.hs) < 0.01 && Math.abs(p.te - state.te) < 0.01 && p.modules === state.modules) {
        matched = name;
      }
    });
    state.activePreset = matched;
    dom.presetButtons.forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-preset') === matched);
    });
  }

  function handleSliderInput() {
    state.hs = parseFloat(dom.sliderHs.value);
    state.te = parseFloat(dom.sliderTe.value);
    state.modules = parseInt(dom.sliderModules.value, 10);
    syncPresetState();
    updateSimulatorUI();
  }

  function applyPreset(name) {
    var preset = PRESETS[name];
    if (!preset) return;
    state.hs = preset.hs;
    state.te = preset.te;
    state.modules = preset.modules;
    dom.sliderHs.value = String(preset.hs);
    dom.sliderTe.value = String(preset.te);
    dom.sliderModules.value = String(preset.modules);
    syncPresetState();
    updateSimulatorUI();
  }

  // Отрисовка гидродинамического Canvas-симулятора
  function resizeCanvasIfNeeded() {
    if (!dom.canvas) return { width: 0, height: 0 };
    var rect = dom.canvas.getBoundingClientRect();
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var targetW = Math.max(280, Math.round(rect.width * dpr));
    var targetH = Math.max(260, Math.round(rect.height * dpr));
    if (dom.canvas.width !== targetW || dom.canvas.height !== targetH) {
      dom.canvas.width = targetW;
      dom.canvas.height = targetH;
    }
    return { width: rect.width, height: rect.height, dpr: dpr };
  }

  function drawCanvasScene(dtSec) {
    if (!dom.ctx || !dom.canvas) return;
    var dims = resizeCanvasIfNeeded();
    var w = dims.width;
    var h = dims.height;
    var dpr = dims.dpr;
    if (w <= 0 || h <= 0) return;

    var ctx = dom.ctx;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Плавная интерполяция параметров волны
    var targetRatio = state.simTarget ? state.simTarget.loadFactor : 0.5;
    var lerpK = Math.min(1, dtSec * 8 || 1);
    state.simSmooth.hs += (state.hs - state.simSmooth.hs) * lerpK;
    state.simSmooth.te += (state.te - state.simSmooth.te) * lerpK;
    state.simSmooth.modules += (state.modules - state.simSmooth.modules) * lerpK;
    state.simSmooth.unitRatio += (targetRatio - state.simSmooth.unitRatio) * lerpK;

    var hs = state.simSmooth.hs;
    var te = state.simSmooth.te;

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion && dtSec > 0) {
      var omega = (2 * Math.PI) / te;
      state.phase += omega * dtSec * 1.4;
    }

    // Фон и инженерная сетка
    ctx.fillStyle = '#070e15';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(116, 164, 188, 0.08)';
    ctx.lineWidth = 1;
    var step = 32;
    for (var gx = step; gx < w; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (var gy = step; gy < h; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    // Геометрия слоёв: вода, дно, осциллограмма с безопасной зоной под HUD
    var isCompact = w < 520;
    var oscHeight = isCompact ? 54 : 64;
    var seabedHeight = 24;
    var seabedY = h - oscHeight - seabedHeight;
    var hudSafeBottom = 60;
    var swlY = Math.max(hudSafeBottom + 36, Math.round(h * (isCompact ? 0.43 : 0.41)));
    var ptoCylinderH = isCompact ? 22 : 26;
    var ptoTopY = seabedY - (isCompact ? 38 : 46);
    var topClearanceAmp = (swlY - hudSafeBottom - 10) / 1.16;
    var bottomClearanceAmp = (ptoTopY - swlY - 16) / 1.16;
    var maxAmpPx = Math.max(12, Math.min(38, topClearanceAmp, bottomClearanceAmp));
    var waveAmpPx = 5 + ((hs - 0.5) / 5.5) * (maxAmpPx - 5);
    var wavelengthPx = 110 + ((te - 4.0) / 10.0) * 190;
    var kWave = (2 * Math.PI) / wavelengthPx;

    function waveY(x) {
      var primary = Math.sin(kWave * x - state.phase);
      var harmonic = 0.16 * Math.sin(2 * kWave * x - 1.45 * state.phase);
      return swlY - waveAmpPx * (primary + harmonic);
    }

    // Спокойный уровень воды (SWL)
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = 'rgba(87, 181, 196, 0.45)';
    ctx.beginPath();
    ctx.moveTo(16, swlY);
    ctx.lineTo(w - 16, swlY);
    ctx.stroke();
    ctx.restore();

    // Водная толща и гребень волны
    ctx.beginPath();
    ctx.moveTo(0, waveY(0));
    for (var px = 4; px <= w; px += 4) {
      ctx.lineTo(px, waveY(px));
    }
    ctx.lineTo(w, seabedY);
    ctx.lineTo(0, seabedY);
    ctx.closePath();
    var waterGrad = ctx.createLinearGradient(0, swlY - waveAmpPx, 0, seabedY);
    waterGrad.addColorStop(0, 'rgba(56, 152, 168, 0.20)');
    waterGrad.addColorStop(1, 'rgba(13, 29, 43, 0.46)');
    ctx.fillStyle = waterGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, waveY(0));
    for (var xLine = 4; xLine <= w; xLine += 4) {
      ctx.lineTo(xLine, waveY(xLine));
    }
    ctx.strokeStyle = '#57b5c4';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Морское дно и экспортная шина
    ctx.fillStyle = '#0c1620';
    ctx.fillRect(0, seabedY, w, seabedHeight);
    ctx.strokeStyle = '#3c586d';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, seabedY);
    ctx.lineTo(w, seabedY);
    ctx.stroke();

    // Адаптивное число отображаемых буёв и масштаб корпуса под ширину Canvas
    var maxVisualBuoys = w < 420 ? 4 : (w < 560 ? 5 : 6);
    var buoyScale = w < 420 ? 0.76 : (w < 560 ? 0.86 : 1);
    var visualCount = Math.min(maxVisualBuoys, Math.max(1, state.modules));
    var leftMargin = isCompact ? 18 : 92;
    var rightMargin = isCompact ? 18 : 28;
    var spanW = Math.max(120, w - leftMargin - rightMargin);
    var spacing = visualCount === 1 ? 0 : spanW / visualCount;
    var ptoColor = state.simTarget && state.simTarget.isCapped ? '#c49a45' : '#57b5c4';

    // Экспортный силовой кабель по дну
    var busY = seabedY + 9;
    ctx.strokeStyle = '#c49a45';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(leftMargin, busY);
    ctx.lineTo(w - 18, busY);
    ctx.stroke();

    var instantActiveSum = 0;

    for (var idx = 0; idx < visualCount; idx++) {
      var cx = visualCount === 1 ? leftMargin + spanW * 0.5 : leftMargin + spacing * (idx + 0.5);
      var localSurfY = waveY(cx);
      // Буй следует за волной с фазовой задержкой и амплитудным демпфированием
      var buoyY = localSurfY + (swlY - localSurfY) * 0.14;
      var slopeDx = 8;
      var slopeAngle = Math.atan2(waveY(cx + slopeDx) - waveY(cx - slopeDx), slopeDx * 2) * 0.45;
      var velocityNorm = Math.abs(Math.cos(kWave * cx - state.phase));
      instantActiveSum += velocityNorm;

      // Донный якорь и опорная стойка PTO
      var anchorHalfW = Math.round(18 * buoyScale);
      ctx.strokeStyle = '#7d99ad';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, seabedY);
      ctx.lineTo(cx, ptoTopY);
      ctx.stroke();

      ctx.fillStyle = '#13222e';
      ctx.strokeStyle = '#7d99ad';
      ctx.lineWidth = 1.2;
      ctx.fillRect(cx - anchorHalfW, seabedY - 6, anchorHalfW * 2, 7);
      ctx.strokeRect(cx - anchorHalfW, seabedY - 6, anchorHalfW * 2, 7);

      // Шток до буя
      ctx.strokeStyle = '#b9ccd9';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(cx, ptoTopY);
      ctx.lineTo(cx, buoyY + 8 * buoyScale);
      ctx.stroke();

      // Цилиндр гидро-PTO
      var cylHalfW = Math.max(8, Math.round(11 * buoyScale));
      ctx.fillStyle = '#0d1721';
      ctx.strokeStyle = ptoColor;
      ctx.lineWidth = 1.4;
      ctx.fillRect(cx - cylHalfW, ptoTopY - 6, cylHalfW * 2, ptoCylinderH);
      ctx.strokeRect(cx - cylHalfW, ptoTopY - 6, cylHalfW * 2, ptoCylinderH);

      // Индикатор активной передачи энергии в PTO
      var maxBarH = ptoCylinderH - 8;
      var barFill = Math.max(3, Math.round(maxBarH * Math.min(1, state.simSmooth.unitRatio * (0.45 + 0.55 * velocityNorm))));
      ctx.fillStyle = ptoColor;
      ctx.fillRect(cx - (cylHalfW - 3), ptoTopY - 6 + ptoCylinderH - 4 - barFill, (cylHalfW - 3) * 2, barFill);

      // Отвод силового кабеля к шине
      ctx.strokeStyle = '#c49a45';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + cylHalfW, ptoTopY + 10);
      ctx.lineTo(cx + cylHalfW + 5, busY);
      ctx.stroke();

      // Поплавок (композитный буй)
      ctx.save();
      ctx.translate(cx, buoyY);
      ctx.rotate(slopeAngle);
      ctx.scale(buoyScale, buoyScale);
      ctx.fillStyle = '#122534';
      ctx.strokeStyle = '#e3edf5';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-22, -10);
      ctx.lineTo(22, -10);
      ctx.lineTo(17, 10);
      ctx.lineTo(-17, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#57b5c4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-19, -2);
      ctx.lineTo(19, -2);
      ctx.stroke();
      ctx.restore();
    }

    // Подпись SWL 0.0 м на непрозрачной плашке поверх волны и подпись кабеля
    ctx.font = '10px "JetBrains Mono", monospace';
    var swlLabelText = t('canvasSwlLabel');
    var swlLabelW = Math.ceil(ctx.measureText(swlLabelText).width) + 12;

    if (!isCompact) {
      ctx.fillStyle = '#93aab9';
      ctx.fillText(t('canvasDepthTitle'), 12, 20);

      ctx.fillStyle = 'rgba(7, 14, 21, 0.94)';
      ctx.strokeStyle = 'rgba(87, 181, 196, 0.55)';
      ctx.lineWidth = 1;
      ctx.fillRect(10, swlY - 9, swlLabelW, 18);
      ctx.strokeRect(10, swlY - 9, swlLabelW, 18);
      ctx.fillStyle = '#57b5c4';
      ctx.fillText(swlLabelText, 16, swlY + 3.5);
    } else {
      ctx.fillStyle = 'rgba(7, 14, 21, 0.94)';
      ctx.strokeStyle = '#294358';
      ctx.lineWidth = 1;
      ctx.fillRect(10, 10, swlLabelW, 20);
      ctx.strokeRect(10, 10, swlLabelW, 20);
      ctx.fillStyle = '#57b5c4';
      ctx.fillText(swlLabelText, 16, 23);

      ctx.save();
      ctx.setLineDash([2, 3]);
      ctx.strokeStyle = 'rgba(87, 181, 196, 0.5)';
      ctx.beginPath();
      ctx.moveTo(18, 30);
      ctx.lineTo(18, swlY);
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = '#c49a45';
    ctx.fillText(t('canvasCableLabel'), 12, seabedY + 17);

    // Блок телеметрии активного кластера справа вверху
    ctx.fillStyle = 'rgba(9, 16, 23, 0.9)';
    ctx.strokeStyle = '#294358';
    ctx.lineWidth = 1;
    var hudW = isCompact ? 138 : 148;
    var hudX = w - hudW - 10;
    ctx.fillRect(hudX, 10, hudW, 38);
    ctx.strokeRect(hudX, 10, hudW, 38);
    ctx.fillStyle = '#93aab9';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(t('canvasModulesLabel') + ': ' + state.modules + ' ' + t('unitMod'), hudX + 10, 25);
    ctx.fillStyle = '#57b5c4';
    var curKw = state.simTarget ? Math.round(state.simTarget.totalKw) : 0;
    ctx.fillText('P: ' + formatNumber(curKw, 0) + ' ' + t('unitKw'), hudX + 10, 40);

    // Нижняя осциллограмма мгновенной отдачи P(t)
    var oscTop = seabedY + seabedHeight;
    ctx.fillStyle = '#060c12';
    ctx.fillRect(0, oscTop, w, oscHeight);
    ctx.strokeStyle = '#1b2c3b';
    ctx.beginPath();
    ctx.moveTo(0, oscTop);
    ctx.lineTo(w, oscTop);
    ctx.stroke();

    var oscSample = Math.min(1, (0.28 + 0.72 * (instantActiveSum / visualCount)) * state.simSmooth.unitRatio);
    if (dtSec > 0 || state.powerHistory.length === 0) {
      state.powerHistory.push(oscSample);
      if (state.powerHistory.length > 96) {
        state.powerHistory.shift();
      }
    }

    ctx.fillStyle = '#7d99ad';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(t('canvasPowerWaveLabel'), 12, oscTop + 16);

    if (state.powerHistory.length > 1) {
      var graphLeft = 112;
      var graphW = Math.max(80, w - graphLeft - 16);
      var graphTop = oscTop + 12;
      var graphH = oscHeight - 22;

      ctx.strokeStyle = 'rgba(87, 181, 196, 0.16)';
      ctx.beginPath();
      ctx.moveTo(graphLeft, graphTop + graphH * 0.5);
      ctx.lineTo(graphLeft + graphW, graphTop + graphH * 0.5);
      ctx.stroke();

      ctx.beginPath();
      for (var s = 0; s < state.powerHistory.length; s++) {
        var sx = graphLeft + (s / Math.max(1, state.powerHistory.length - 1)) * graphW;
        var sy = graphTop + graphH - state.powerHistory[s] * graphH;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.strokeStyle = ptoColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    ctx.restore();
  }

  function isNearViewport(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect();
    var vh = window.innerHeight || document.documentElement.clientHeight || 800;
    return rect.bottom > -240 && rect.top < vh + 240;
  }

  function drawHeroSchematic(dtSec) {
    if (!dom.heroSchematic || !dom.heroWaveStroke) return;

    var cfg = HERO_MODES[state.heroMode] || HERO_MODES.working;
    var targetKw = getHeroModeBaseKw(state.heroMode);
    var lerpK = dtSec > 0 ? Math.min(1, dtSec * 6.5) : 1;

    state.heroSmooth.amp += (cfg.waveAmpPx - state.heroSmooth.amp) * lerpK;
    state.heroSmooth.wavelength += (cfg.wavelengthPx - state.heroSmooth.wavelength) * lerpK;
    state.heroSmooth.speed += (cfg.waveSpeed - state.heroSmooth.speed) * lerpK;
    state.heroSmooth.pulseSpeed += (cfg.pulseSpeed - state.heroSmooth.pulseSpeed) * lerpK;
    state.heroSmooth.strokeM += (cfg.strokeM - state.heroSmooth.strokeM) * lerpK;
    state.heroSmooth.baseKw += (targetKw - state.heroSmooth.baseKw) * lerpK;

    var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reducedMotion && dtSec > 0) {
      state.heroPhase += dtSec * state.heroSmooth.speed;
      state.heroPulseOffset = (state.heroPulseOffset + dtSec * state.heroSmooth.pulseSpeed) % 1;
    }

    var swlY = 110;
    var seabedY = 276;
    var amp = state.heroSmooth.amp;
    var kWave = (2 * Math.PI) / state.heroSmooth.wavelength;

    function getWaveY(x, phaseShift, ampScale) {
      var ph = state.heroPhase + phaseShift;
      var p1 = Math.sin(kWave * x - ph);
      var p2 = 0.16 * Math.sin(2 * kWave * x - 1.35 * ph);
      return swlY - amp * ampScale * (p1 + p2);
    }

    var strokePts = [];
    var backPts = [];
    for (var x = 20; x <= 540; x += 16) {
      strokePts.push((x === 20 ? 'M' : 'L') + x + ' ' + getWaveY(x, 0, 1).toFixed(1));
      backPts.push((x === 20 ? 'M' : 'L') + x + ' ' + getWaveY(x, 1.35, 0.72).toFixed(1));
    }
    var finalX = 540;
    strokePts.push('L' + finalX + ' ' + getWaveY(finalX, 0, 1).toFixed(1));
    backPts.push('L' + finalX + ' ' + getWaveY(finalX, 1.35, 0.72).toFixed(1));

    var wavePathStr = strokePts.join(' ');
    dom.heroWaveStroke.setAttribute('d', wavePathStr);
    if (dom.heroWaveFill) {
      dom.heroWaveFill.setAttribute('d', wavePathStr + ' L540 ' + seabedY + ' L20 ' + seabedY + ' Z');
    }
    if (dom.heroWaveBack) {
      dom.heroWaveBack.setAttribute('d', backPts.join(' '));
    }

    // Движение поплавка и штока в точке x = 260
    var buoyWaveY = getWaveY(260, 0, 1);
    var buoyDy = (buoyWaveY - swlY) * 0.78;
    var slopeDx = 14;
    var slopeRad = Math.atan2(
      getWaveY(260 + slopeDx, 0, 1) - getWaveY(260 - slopeDx, 0, 1),
      slopeDx * 2
    );
    var tiltDeg = (slopeRad * 180) / Math.PI * 0.42;

    if (dom.heroBuoyGroup) {
      dom.heroBuoyGroup.setAttribute(
        'transform',
        'translate(0 ' + buoyDy.toFixed(2) + ') rotate(' + tiltDeg.toFixed(2) + ' 260 102)'
      );
    }

    var rodTopY = 126 + buoyDy;
    var rodHeight = Math.max(24, 182 - rodTopY);
    if (dom.heroRodBody) {
      dom.heroRodBody.setAttribute('y', rodTopY.toFixed(1));
      dom.heroRodBody.setAttribute('height', rodHeight.toFixed(1));
    }
    if (dom.heroRodCore) {
      dom.heroRodCore.setAttribute('y1', rodTopY.toFixed(1));
    }
    if (dom.heroCalloutBuoy) {
      dom.heroCalloutBuoy.setAttribute('y1', (86 + buoyDy).toFixed(1));
    }

    // Индикация отбора мощности внутри PTO
    var velNorm = Math.abs(Math.cos(kWave * 260 - state.heroPhase));
    var modePowerFactor = Math.min(1, state.heroSmooth.baseKw / MODULE_RATED_KW);
    var activeRatio = Math.min(1, (0.25 + 0.75 * velNorm) * (0.3 + 0.7 * modePowerFactor));
    var accentStroke = cfg.isStorm ? '#c49a45' : '#57b5c4';

    if (dom.heroPtoFrame) dom.heroPtoFrame.setAttribute('stroke', accentStroke);
    if (dom.heroBuoyLed) dom.heroBuoyLed.setAttribute('fill', accentStroke);

    var barH = Math.max(4, Math.round(28 * activeRatio));
    var barY = 223 - barH;
    if (dom.heroPtoBarL) {
      dom.heroPtoBarL.setAttribute('y', String(barY));
      dom.heroPtoBarL.setAttribute('height', String(barH));
      dom.heroPtoBarL.setAttribute('fill', accentStroke);
    }
    if (dom.heroPtoBarR) {
      dom.heroPtoBarR.setAttribute('y', String(barY));
      dom.heroPtoBarR.setAttribute('height', String(barH));
      dom.heroPtoBarR.setAttribute('fill', accentStroke);
    }

    if (dom.heroPtoWave) {
      var wavePeak = 4 + Math.round(11 * activeRatio);
      dom.heroPtoWave.setAttribute(
        'd',
        'M245 208 H252 L256 ' + (208 - wavePeak) + ' L264 ' + (208 + wavePeak) + ' L268 208 H275'
      );
      dom.heroPtoWave.setAttribute('stroke', accentStroke);
    }

    // Бегущие импульсы энергии по подводному кабелю к берегу
    if (dom.heroCableFlow) {
      dom.heroCableFlow.setAttribute('stroke-dashoffset', (-state.heroPulseOffset * 120).toFixed(1));
    }

    if (dom.heroCablePath && typeof dom.heroCablePath.getTotalLength === 'function' && dom.heroCablePulses.length) {
      var totalLen = dom.heroCablePath.getTotalLength();
      var count = dom.heroCablePulses.length;
      for (var pIdx = 0; pIdx < count; pIdx++) {
        var frac = (state.heroPulseOffset + pIdx / count) % 1;
        var pt = dom.heroCablePath.getPointAtLength(frac * totalLen);
        dom.heroCablePulses[pIdx].setAttribute('transform', 'translate(' + pt.x.toFixed(1) + ', ' + pt.y.toFixed(1) + ')');
      }
    }

    // Мягкая модуляция мгновенной отдачи в блоке живой телеметрии
    if (dtSec > 0 && dom.heroLiveKw) {
      state.heroKwTick += dtSec;
      if (state.heroKwTick >= 0.16) {
        state.heroKwTick = 0;
        var dynamicKw = cfg.isStorm
          ? MODULE_RATED_KW
          : Math.max(8, state.heroSmooth.baseKw * (0.94 + 0.08 * velNorm));
        dom.heroLiveKw.textContent = formatNumber(Math.round(dynamicKw), 0);
      }
    }
  }

  function animationLoop(ts) {
    if (!state.lastFrameTs) state.lastFrameTs = ts;
    var dtSec = Math.min(0.05, Math.max(0, (ts - state.lastFrameTs) / 1000));
    state.lastFrameTs = ts;
    if (isNearViewport(dom.heroSchematic)) {
      drawHeroSchematic(dtSec);
    }
    if (isNearViewport(dom.canvas)) {
      drawCanvasScene(dtSec);
    }
    window.requestAnimationFrame(animationLoop);
  }

  // Валидация формы запроса документации
  function setFieldError(inputEl, errorEl, message) {
    if (errorEl) errorEl.textContent = message || '';
    if (inputEl) inputEl.classList.toggle('is-invalid', Boolean(message));
  }

  function validateForm() {
    var isValid = true;
    var nameVal = dom.fieldName.value.trim();
    var companyVal = dom.fieldCompany.value.trim();
    var emailVal = dom.fieldEmail.value.trim();
    var selectedDocs = dom.docCheckboxes.filter(function (cb) { return cb.checked; });
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    if (nameVal.length < 2) {
      setFieldError(dom.fieldName, dom.errName, t('errName'));
      isValid = false;
    } else {
      setFieldError(dom.fieldName, dom.errName, '');
    }

    if (companyVal.length < 2) {
      setFieldError(dom.fieldCompany, dom.errCompany, t('errCompany'));
      isValid = false;
    } else {
      setFieldError(dom.fieldCompany, dom.errCompany, '');
    }

    if (!emailPattern.test(emailVal)) {
      setFieldError(dom.fieldEmail, dom.errEmail, t('errEmail'));
      isValid = false;
    } else {
      setFieldError(dom.fieldEmail, dom.errEmail, '');
    }

    if (selectedDocs.length === 0) {
      setFieldError(null, dom.errDocs, t('errDocs'));
      isValid = false;
    } else {
      setFieldError(null, dom.errDocs, '');
    }

    if (!dom.fieldNda.checked) {
      setFieldError(null, dom.errNda, t('errNda'));
      isValid = false;
    } else {
      setFieldError(null, dom.errNda, '');
    }

    return isValid;
  }

  function renderSuccessSummary(data) {
    dom.successRef.textContent = data.ref;
    var roleOption = dom.fieldRole.querySelector('option[value="' + data.role + '"]');
    var roleText = roleOption ? roleOption.textContent : data.role;

    var docMap = {
      tech: t('fDocTech'),
      pitch: t('fDocPitch'),
      grid: t('fDocGrid')
    };
    var docTitles = data.docs.map(function (code) {
      return docMap[code] || code;
    }).join(', ');

    var rows = [
      [t('sumContact'), data.name],
      [t('sumCompany'), data.company],
      [t('sumEmail'), data.email],
      [t('sumRole'), roleText],
      [t('sumDocs'), docTitles],
      [t('sumNotes'), data.notes || t('sumNotesEmpty')]
    ];

    dom.successSummary.innerHTML = '';
    rows.forEach(function (pair) {
      var dt = document.createElement('dt');
      dt.textContent = pair[0];
      var dd = document.createElement('dd');
      dd.textContent = pair[1];
      dom.successSummary.appendChild(dt);
      dom.successSummary.appendChild(dd);
    });
  }

  function handleFormSubmit(evt) {
    evt.preventDefault();
    state.formHasValidationAttempt = true;

    if (!validateForm()) {
      return;
    }

    var selectedDocs = dom.docCheckboxes
      .filter(function (cb) { return cb.checked; })
      .map(function (cb) { return cb.value; });

    var refCode = 'REQ-WEC-' + String(Math.floor(1000 + Math.random() * 9000));
    state.formSubmittedData = {
      ref: refCode,
      name: dom.fieldName.value.trim(),
      company: dom.fieldCompany.value.trim(),
      email: dom.fieldEmail.value.trim(),
      role: dom.fieldRole.value,
      docs: selectedDocs,
      notes: dom.fieldNotes.value.trim()
    };

    renderSuccessSummary(state.formSubmittedData);
    dom.form.hidden = true;
    dom.formSuccess.hidden = false;
  }

  function handleAttachSim() {
    var res = calculateWaveOutput(state.hs, state.te, state.modules);
    var pwr = formatPowerDisplay(res.totalKw);
    var aep = formatAepDisplay(res.aepMwh);
    var line = t('attachNotesTpl')
      .replace('{hs}', formatNumber(state.hs, 1))
      .replace('{te}', formatNumber(state.te, 1))
      .replace('{mod}', String(state.modules))
      .replace('{pwr}', pwr.main + ' ' + pwr.unit)
      .replace('{aep}', aep.main + ' ' + aep.unit);

    var current = dom.fieldNotes.value.trim();
    var filtered = current
      .split('\n')
      .filter(function (row) {
        return row.indexOf('[Конфигурация WEC-M4]') !== 0 && row.indexOf('[WEC-M4 Config]') !== 0;
      })
      .join('\n')
      .trim();

    dom.fieldNotes.value = filtered ? filtered + '\n' + line : line;
    dom.attachBtn.textContent = t('attachDoneBtn');
    window.setTimeout(function () {
      dom.attachBtn.textContent = t('attachBtn');
    }, 2200);
  }

  function bindEvents() {
    dom.langButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setLanguage(btn.getAttribute('data-lang'));
      });
    });

    if (dom.navToggle && dom.navMenu) {
      dom.navToggle.addEventListener('click', function () {
        var expanded = dom.navToggle.getAttribute('aria-expanded') === 'true';
        dom.navToggle.setAttribute('aria-expanded', expanded ? 'false' : 'true');
        dom.navMenu.classList.toggle('is-open', !expanded);
      });

      dom.navLinks.forEach(function (link) {
        link.addEventListener('click', function () {
          dom.navMenu.classList.remove('is-open');
          dom.navToggle.setAttribute('aria-expanded', 'false');
        });
      });
    }

    [dom.sliderHs, dom.sliderTe, dom.sliderModules].forEach(function (slider) {
      slider.addEventListener('input', handleSliderInput);
    });

    dom.presetButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });

    dom.seaModeButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setHeroSeaMode(btn.getAttribute('data-sea-mode'));
      });
    });

    dom.attachBtn.addEventListener('click', handleAttachSim);
    dom.form.addEventListener('submit', handleFormSubmit);

    [dom.fieldName, dom.fieldCompany, dom.fieldEmail, dom.fieldNda].forEach(function (el) {
      el.addEventListener('input', function () {
        if (state.formHasValidationAttempt) validateForm();
      });
      el.addEventListener('change', function () {
        if (state.formHasValidationAttempt) validateForm();
      });
    });

    dom.docCheckboxes.forEach(function (cb) {
      cb.addEventListener('change', function () {
        if (state.formHasValidationAttempt) validateForm();
      });
    });

    dom.resetFormBtn.addEventListener('click', function () {
      state.formSubmittedData = null;
      state.formHasValidationAttempt = false;
      dom.form.reset();
      dom.docCheckboxes.forEach(function (cb) {
        cb.checked = cb.value === 'tech' || cb.value === 'pitch';
      });
      [dom.fieldName, dom.fieldCompany, dom.fieldEmail].forEach(function (el) {
        el.classList.remove('is-invalid');
      });
      [dom.errName, dom.errCompany, dom.errEmail, dom.errDocs, dom.errNda].forEach(function (el) {
        el.textContent = '';
      });
      dom.formSuccess.hidden = true;
      dom.form.hidden = false;
    });

    if (typeof ResizeObserver === 'function' && dom.canvas) {
      var ro = new ResizeObserver(function () {
        drawCanvasScene(0);
      });
      ro.observe(dom.canvas);
    } else {
      window.addEventListener('resize', function () {
        drawCanvasScene(0);
      });
    }
  }

  function init() {
    cacheDom();
    bindEvents();
    applyTranslations();
    drawHeroSchematic(0);
    drawCanvasScene(0.016);
    window.requestAnimationFrame(animationLoop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
