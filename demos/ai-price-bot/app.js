/* Интерактивный веб-симулятор 24/7 «ИИ-бот по прайсу (Telegram + MAX)» */
(function () {
  'use strict';

  const BOT_USERNAME = 'SibPriceDemoBot';
  const MAX_BOT_USERNAME = 'se1000020335_bot';

  const STATUS_LABELS = {
    new: 'Новая',
    in_progress: 'В работе',
    measure_scheduled: 'Назначен замер',
    closed: 'Закрыта',
    intercepted: 'Не ушёл на карты'
  };

  const NICHES = {
    kitchen: {
      id: 'kitchen',
      avatar: 'СК',
      short: 'Кухни',
      title: 'Кухни и шкафы на заказ',
      company: 'Сибирь Кухни',
      city: 'Кемерово и Новосибирск',
      address: 'Кемерово, ул. Терешковой, 42, павильон 3',
      hours: 'Ежедневно 10:00–20:00',
      phone: '+7 (3842) 00-01-10',
      warranty: '24 месяца на корпуса, фасады и фурнитуру',
      leadTime: '21–35 рабочих дней после замера',
      forbidden: 'Скидка до 5% возможна только при 100% предоплате; прочие скидки согласовывает руководитель.',
      deliveryNote: 'Замер, 3D-проект и подбор образцов в черте города — 0 ₽.',
      greeting: 'Здравствуйте! Это «Сибирь Кухни». Посчитаю ориентир цены без звонка и отвечу по материалам, срокам и рассрочке.',
      samplePriceQ: 'Сколько стоит угловая кухня 3 метра в эмали?',
      unknownQ: 'Делаете ли вы столешницы из космического титана с доставкой в Якутию?',
      mapsYandex: 'https://yandex.ru/maps/?text=Сибирь+Кухни+Кемерово',
      maps2gis: 'https://2gis.ru/kemerovo/search/кухни%20на%20заказ',
      seedLead: {
        clientName: 'Елена Соколова',
        contact: '@elena_demo_k',
        summary: 'Угловая кухня, 3,2 пог. м, МДФ плёнка, доводчики Blum',
        min: 176000,
        max: 205500,
        status: 'in_progress'
      },
      seedReview: {
        rating: 2,
        contact: '@andrey_demo_rev',
        summary: 'Замерщик опоздал на 40 минут без предупреждения — перехвачено лично руководителю'
      },
      defaultEst: [3, 1, 2, 0],
      prices: [
        { code: 'K-01', name: 'Кухня ЛДСП Egger (прямая)', unit: 'пог. м', range: '34 000 – 42 000' },
        { code: 'K-02', name: 'Кухня МДФ плёнка ПВХ', unit: 'пог. м', range: '44 000 – 54 000' },
        { code: 'K-03', name: 'Кухня МДФ эмаль / акрил', unit: 'пог. м', range: '58 000 – 72 000' },
        { code: 'K-04', name: 'Комплект доводчиков Blum / Hettich', unit: 'компл.', range: '18 000 – 32 000' },
        { code: 'K-05', name: 'Столешница из искусственного камня', unit: 'пог. м', range: '16 500 – 24 000' },
        { code: 'K-06', name: 'Шкаф-купе / гардеробная', unit: 'пог. м', range: '29 000 – 46 000' },
        { code: 'K-07', name: 'Доставка, подъём и сборка', unit: 'заказ', range: '9 000 – 16 000' }
      ],
      faq: [
        { k: ['рассроч', 'кредит', 'взнос', 'частям'], q: 'Есть ли рассрочка?', a: 'Да, рассрочка без переплаты на 6 и 10 месяцев через банки-партнёры. Первоначальный взнос от 0%.' },
        { k: ['срок', 'ждать', 'изготовл', 'дней'], q: 'Какие сроки изготовления?', a: 'ЛДСП и МДФ-плёнка — 21–28 рабочих дней, эмаль — 28–35 рабочих дней после контрольного замера.' },
        { k: ['замер', 'дизайн', 'выезд', 'бесплат'], q: 'Сколько стоит замер?', a: 'Выезд замерщика с образцами и 3D-проект по городу бесплатные. За город — от 600 ₽ (вычитается из договора).' },
        { k: ['гарант', 'договор'], q: 'Какая гарантия?', a: 'Официальная гарантия по договору — 24 месяца на корпуса, фасады и фурнитуру.' },
        { k: ['доставк', 'монтаж', 'сборк', 'установк'], q: 'Входит ли доставка и монтаж?', a: 'В расчёте добавляем отдельно (обычно 9 000–16 000 ₽ в зависимости от размера кухни).' },
        { k: ['адрес', 'график', 'салон', 'часы'], q: 'Где салон и график работы?', a: 'Кемерово, ул. Терешковой, 42, павильон 3. Ежедневно с 10:00 до 20:00.' }
      ],
      calc: {
        unitLabel: 'Длина кухни (пог. м)',
        unitShort: 'пог. м',
        presets: [2.2, 3.0, 3.8, 4.6],
        spreadLow: 0.06,
        spreadHigh: 0.09,
        step: 500,
        steps: [
          { title: 'Планировка кухни', opts: [{ k: 'straight', l: 'Прямая', v: 1.0, m: 'coeff' }, { k: 'corner', l: 'Угловая', v: 1.12, m: 'coeff' }, { k: 'u_shape', l: 'П-образная', v: 1.22, m: 'coeff' }] },
          { title: 'Материал фасадов', opts: [{ k: 'ldsp', l: 'ЛДСП Egger (34 000 ₽/м)', v: 34000, m: 'base' }, { k: 'mdf_film', l: 'МДФ плёнка (44 000 ₽/м)', v: 44000, m: 'base' }, { k: 'mdf_enamel', l: 'МДФ эмаль (58 000 ₽/м)', v: 58000, m: 'base' }] },
          { title: 'Фурнитура и столешница', opts: [{ k: 'basic', l: 'Базовая + доставка/сборка', v: 11000, m: 'flat' }, { k: 'comfort', l: 'Доводчики Blum + сборка', v: 31000, m: 'flat' }, { k: 'stone', l: 'Blum + камень (+16 500 ₽/м)', v: 16500, m: 'per_unit' }] }
        ]
      }
    },
    remont: {
      id: 'remont',
      avatar: 'МП',
      short: 'Ремонт и потолки',
      title: 'Ремонт квартир и натяжные потолки',
      company: 'МастерПро',
      city: 'Кемерово и Томск',
      address: 'Кемерово, пр-т Ленина, 90, офис 204',
      hours: 'Пн–Сб 09:00–20:00',
      phone: '+7 (3842) 00-02-20',
      warranty: '36 месяцев на работы и монтаж потолка',
      leadTime: '1–2 дня для потолков, от 14 дней для ремонта',
      forbidden: 'Скидка до 7% действует только на потолок от 45 м²; прочие скидки согласовывает руководитель.',
      deliveryNote: 'Бесплатный замер и смета на месте, оплата поэтапно по договору.',
      greeting: 'Здравствуйте! Это «МастерПро». Подскажу вилку цены на потолок или ремонт по площади и отвечу по материалам и срокам.',
      samplePriceQ: 'Сколько стоит натяжной потолок 24 кв м?',
      unknownQ: 'Строите ли вы частные вертолётные площадки на крыше?',
      mapsYandex: 'https://yandex.ru/maps/?text=МастерПро+ремонт+Кемерово',
      maps2gis: 'https://2gis.ru/kemerovo/search/натяжные%20потолки',
      seedLead: {
        clientName: 'Игорь Мельников',
        contact: '@igor_demo_rem',
        summary: 'Натяжной потолок 24 м², теневой профиль, 8 светильников',
        min: 27000,
        max: 33000,
        status: 'new'
      },
      seedReview: {
        rating: 2,
        contact: '@olga_demo_rev',
        summary: 'Остались обрезки плёнки в коридоре после монтажа — ушло лично владельцу'
      },
      defaultEst: [24, 0, 1, 1],
      prices: [
        { code: 'R-01', name: 'Натяжной потолок ПВХ (матовый / сатин)', unit: 'м²', range: '750 – 980' },
        { code: 'R-02', name: 'Теневой профиль EuroKRAAB', unit: 'м²', range: '1 350 – 1 850' },
        { code: 'R-03', name: 'Монтаж точечного светильника', unit: 'шт.', range: '450 – 750' },
        { code: 'R-04', name: 'Косметический ремонт квартиры', unit: 'м²', range: '5 500 – 7 800' },
        { code: 'R-05', name: 'Капитальный ремонт под ключ (работа)', unit: 'м²', range: '11 500 – 15 900' },
        { code: 'R-06', name: 'Санузел под ключ (работа)', unit: 'объект', range: '75 000 – 125 000' }
      ],
      faq: [
        { k: ['срок', 'быстро', 'часов', 'потолок', 'день'], q: 'Как быстро ставите потолок?', a: 'Комната до 25 м² — 4–6 часов за один день. Вся двухкомнатная квартира — 1–2 рабочих дня.' },
        { k: ['запах', 'msd', 'полотно'], q: 'Есть ли запах от полотна?', a: 'Используем полотна MSD Premium. Лёгкий запах нагрева уходит за 2–4 часа проветривания.' },
        { k: ['предоплат', 'оплат', 'договор', 'акт'], q: 'Как проходит оплата?', a: 'По потолкам предоплата 30%, остальное после приёмки. По ремонту — поэтапная оплата по актам.' },
        { k: ['гарант', 'протеч'], q: 'Какая гарантия?', a: '36 месяцев на монтаж и профили, 10 лет гарантии производителя на полотно MSD.' },
        { k: ['мусор', 'пыль', 'уборк'], q: 'Убираете ли мусор?', a: 'Сверлим с пылесосом, после потолка собираем обрезки. Вывоз крупного мусора при ремонте — от 3 500 ₽.' },
        { k: ['адрес', 'график', 'офис'], q: 'Где вы находитесь?', a: 'Кемерово, пр-т Ленина, 90, офис 204. Пн–Сб с 09:00 до 20:00.' }
      ],
      calc: {
        unitLabel: 'Площадь помещения (м²)',
        unitShort: 'м²',
        presets: [18, 24, 42, 65],
        spreadLow: 0.08,
        spreadHigh: 0.11,
        step: 500,
        steps: [
          { title: 'Вид работ', opts: [{ k: 'ceiling', l: 'Натяжной потолок (790 ₽/м²)', v: 790, m: 'base' }, { k: 'cosmetic', l: 'Косметический ремонт (5 500 ₽/м²)', v: 5500, m: 'base' }, { k: 'capital', l: 'Капитальный под ключ (11 500 ₽/м²)', v: 11500, m: 'base' }] },
          { title: 'Уровень отделки', opts: [{ k: 'std', l: 'Стандарт (базовый профиль)', v: 1.0, m: 'coeff' }, { k: 'comfort', l: 'Комфорт / скрытый карниз', v: 1.18, m: 'coeff' }, { k: 'shadow', l: 'Теневой профиль / дизайн', v: 1.32, m: 'coeff' }] },
          { title: 'Дополнительные работы', opts: [{ k: 'none', l: 'Без допов', v: 0, m: 'flat' }, { k: 'lights', l: 'Светильники / закладные (+4 500 ₽)', v: 4500, m: 'flat' }, { k: 'electric', l: 'Электрика и щиток (+18 000 ₽)', v: 18000, m: 'flat' }] }
        ]
      }
    },
    okna: {
      id: 'okna',
      avatar: 'ТО',
      short: 'Окна',
      title: 'Пластиковые окна и балконы',
      company: 'ТеплоОкна Сибирь',
      city: 'Новосибирск и Кемерово',
      address: 'Новосибирск, ул. Немировича-Данченко, 122, офис 14',
      hours: 'Ежедневно 09:00–19:00',
      phone: '+7 (383) 000-03-30',
      warranty: '60 месяцев на профиль и 36 месяцев на монтаж',
      leadTime: '7–12 рабочих дней с установкой',
      forbidden: 'Скидка до 5% возможна при заказе от 4 окон; остальные скидки утверждает руководитель.',
      deliveryNote: 'Бесплатный замер, гарантия на профиль 5 лет и на монтаж 3 года.',
      greeting: 'Здравствуйте! Это «ТеплоОкна Сибирь». Посчитаю примерную стоимость окон или балкона под нужный профиль без звонка.',
      samplePriceQ: 'Сколько стоят 3 окна 70 мм по ГОСТ?',
      unknownQ: 'Производите ли вы иллюминаторы для подводных лодок?',
      mapsYandex: 'https://yandex.ru/maps/?text=ТеплоОкна+Сибирь+Новосибирск',
      maps2gis: 'https://2gis.ru/novosibirsk/search/пластиковые%20окна',
      seedLead: {
        clientName: 'Марина Волкова',
        contact: '@marina_demo_ok',
        summary: '3 окна (2-ств.), профиль 70 мм, монтаж по ГОСТ',
        min: 64000,
        max: 74500,
        status: 'measure_scheduled'
      },
      seedReview: {
        rating: 2,
        contact: '@sergey_demo_rev',
        summary: 'Туго закрывается створка после регулировки — передано директору'
      },
      defaultEst: [3, 0, 1, 1],
      prices: [
        { code: 'O-01', name: 'Двухстворчатое окно 1300×1400 мм', unit: 'шт.', range: '17 500 – 23 500' },
        { code: 'O-02', name: 'Трёхстворчатое окно 2050×1400 мм', unit: 'шт.', range: '24 500 – 32 900' },
        { code: 'O-03', name: 'Балконный блок (окно + дверь)', unit: 'компл.', range: '29 500 – 39 000' },
        { code: 'O-04', name: 'Остекление лоджии 3 м (тёплое)', unit: 'объект', range: '42 000 – 58 000' },
        { code: 'O-05', name: 'Монтаж по ГОСТ с лентами', unit: 'окно', range: '2 200 – 3 000' },
        { code: 'O-06', name: 'Москитная сетка и вывоз рам', unit: 'окно', range: '1 800 – 2 600' }
      ],
      faq: [
        { k: ['зим', 'мороз', 'холод'], q: 'Ставите ли окна зимой?', a: 'Да, монтируем до −15 °C с зимней пеной. Проём открыт 20–30 минут, квартира не остывает.' },
        { k: ['профил', '70', '60', '80', 'тепл'], q: 'Какой профиль выбрать для Сибири?', a: 'Для квартиры рекомендуем 5-камерный профиль 70 мм с энергосберегающим стеклопакетом.' },
        { k: ['рассроч', 'оплат', 'предоплат'], q: 'Есть ли рассрочка?', a: 'Рассрочка 6 месяцев без переплаты. При обычном договоре — 50% предоплата.' },
        { k: ['срок', 'гарант', 'ждать'], q: 'Сроки и гарантия?', a: 'Белые окна — 7–10 рабочих дней. Гарантия 60 месяцев на профиль и 36 месяцев на монтаж.' },
        { k: ['вывоз', 'стары', 'мусор'], q: 'Вывозите старые рамы?', a: 'Вынос на площадку входит в монтаж. Вывоз на полигон — от 900 ₽ за окно.' },
        { k: ['адрес', 'график', 'офис'], q: 'Где офис?', a: 'Новосибирск, ул. Немировича-Данченко, 122, офис 14. Ежедневно 09:00–19:00.' }
      ],
      calc: {
        unitLabel: 'Количество конструкций (шт.)',
        unitShort: 'шт.',
        presets: [1, 2, 3, 4],
        spreadLow: 0.06,
        spreadHigh: 0.09,
        step: 500,
        steps: [
          { title: 'Конструкция', opts: [{ k: 'double', l: '2-створчатое окно (17 500 ₽)', v: 17500, m: 'base' }, { k: 'triple', l: '3-створчатое окно (24 500 ₽)', v: 24500, m: 'base' }, { k: 'balcony', l: 'Балконный блок (29 500 ₽)', v: 29500, m: 'base' }] },
          { title: 'Профильная система', opts: [{ k: 'p60', l: '60 мм (базовый, 3 камеры)', v: 1.0, m: 'coeff' }, { k: 'p70', l: '70 мм (Сибирь, 5 камер)', v: 1.16, m: 'coeff' }, { k: 'p80', l: '80 мм (максимум тепла)', v: 1.32, m: 'coeff' }] },
          { title: 'Монтаж и опции', opts: [{ k: 'std', l: 'Стандартный монтаж + откосы', v: 0, m: 'flat' }, { k: 'gost', l: 'Монтаж по ГОСТ (+2 400 ₽/шт.)', v: 2400, m: 'per_unit' }, { k: 'full', l: 'ГОСТ + сетка + вывоз (+4 200 ₽/шт.)', v: 4200, m: 'per_unit' }] }
        ]
      }
    },
    auto: {
      id: 'auto',
      avatar: 'АД',
      short: 'Автосервис',
      title: 'Автосервис и детейлинг',
      company: 'АвтоДок Сервис',
      city: 'Кемерово и Новосибирск',
      address: 'Кемерово, ул. Кузнецкий проспект, 85Б, боксы 1–4',
      hours: 'Ежедневно 09:00–21:00',
      phone: '+7 (3842) 00-04-40',
      warranty: '12 месяцев на работы и до 24 месяцев на керамику',
      leadTime: 'От 2 часов (ТО/химчистка) до 2 дней (керамика/PPF)',
      forbidden: 'Скидка до 5% для постоянных клиентов по карте сервиса; прочие скидки подтверждает руководитель.',
      deliveryNote: 'Осмотр кузова и ходовой на приёмке бесплатный при любой услуге.',
      greeting: 'Здравствуйте! Это «АвтоДок Сервис». Назову ориентир цены на ТО, химчистку или детейлинг под класс авто и запишу в бокс.',
      samplePriceQ: 'Сколько стоит химчистка кроссовера с антидождём?',
      unknownQ: 'Проводите ли вы техобслуживание реактивных двигателей Boeing?',
      mapsYandex: 'https://yandex.ru/maps/?text=АвтоДок+Сервис+Кемерово',
      maps2gis: 'https://2gis.ru/kemerovo/search/детейлинг%20автосервис',
      seedLead: {
        clientName: 'Артём Громов',
        contact: '@artem_demo_auto',
        summary: 'Химчистка салона, кроссовер, антидождь на переднюю полусферу',
        min: 14400,
        max: 17200,
        status: 'in_progress'
      },
      seedReview: {
        rating: 2,
        contact: '@dmitry_demo_rev',
        summary: 'Задержка выдачи машины на 1,5 часа — сигнал ушёл мастеру-приёмщику'
      },
      defaultEst: [1, 1, 1, 2],
      prices: [
        { code: 'A-01', name: 'Плановое ТО (масло, фильтры, осмотр)', unit: 'визит', range: '3 900 – 6 500' },
        { code: 'A-02', name: 'Химчистка салона с разбором', unit: 'авто', range: '10 500 – 16 500' },
        { code: 'A-03', name: 'Полировка + керамика 2 слоя', unit: 'авто', range: '24 000 – 38 000' },
        { code: 'A-04', name: 'Оклейка зон риска плёнкой PPF', unit: 'компл.', range: '38 000 – 59 000' },
        { code: 'A-05', name: 'Диагностика ходовой и ошибок', unit: 'авто', range: '1 500 – 2 500' },
        { code: 'A-06', name: 'Антидождь (лобовое + боковые)', unit: 'компл.', range: '2 900 – 4 200' }
      ],
      faq: [
        { k: ['химчист', 'сушк', 'салон', 'время'], q: 'Сколько длится химчистка?', a: 'Один рабочий день (09:00–20:00) с полной сушкой и озонированием салона.' },
        { k: ['гарант', 'керамик', 'полиров'], q: 'Гарантия на керамику и работы?', a: '12 месяцев на слесарные работы и до 24 месяцев на керамическое покрытие.' },
        { k: ['запчаст', 'масл', 'своим', 'vin'], q: 'Можно со своими расходниками?', a: 'Да, либо подберём оригинал и проверенные аналоги по VIN с предварительным согласованием.' },
        { k: ['оплат', 'сбп', 'безнал', 'карт'], q: 'Какие способы оплаты?', a: 'Наличные, карты, СБП и безнал для юрлиц с закрывающими документами.' },
        { k: ['адрес', 'график', 'бокс'], q: 'Где вы находитесь?', a: 'Кемерово, ул. Кузнецкий проспект, 85Б, боксы 1–4. Ежедневно 09:00–21:00.' }
      ],
      calc: {
        unitLabel: 'Количество автомобилей (шт.)',
        unitShort: 'авто',
        presets: [1, 2, 3],
        spreadLow: 0.07,
        spreadHigh: 0.10,
        step: 100,
        steps: [
          { title: 'Услуга', opts: [{ k: 'to', l: 'Плановое ТО + осмотр (4 500 ₽)', v: 4500, m: 'base' }, { k: 'clean', l: 'Химчистка салона (10 500 ₽)', v: 10500, m: 'base' }, { k: 'ceramic', l: 'Полировка + керамика (24 000 ₽)', v: 24000, m: 'base' }, { k: 'ppf', l: 'Бронеплёнка зон риска (38 000 ₽)', v: 38000, m: 'base' }] },
          { title: 'Класс автомобиля', opts: [{ k: 'sedan', l: 'Седан / хэтчбек', v: 1.0, m: 'coeff' }, { k: 'crossover', l: 'Кроссовер / универсал', v: 1.18, m: 'coeff' }, { k: 'suv', l: 'Внедорожник / минивэн', v: 1.32, m: 'coeff' }] },
          { title: 'Дополнительно', opts: [{ k: 'none', l: 'Без допов', v: 0, m: 'flat' }, { k: 'diag', l: 'Диагностика ходовой (+1 800 ₽)', v: 1800, m: 'flat' }, { k: 'antirain', l: 'Антидождь стёкол (+3 200 ₽)', v: 3200, m: 'flat' }] }
        ]
      }
    }
  };

  const state = {
    nicheId: 'kitchen',
    channel: 'telegram',
    nextLeadId: 103,
    costRub: 0.24,
    lastQuestion: '',
    lastEstimate: null,
    calcDraft: null,
    leads: [],
    proto: []
  };

  const els = {
    workspace: document.querySelector('.workspace'),
    chatPane: document.querySelector('.chat-pane'),
    chatStream: document.getElementById('chat-stream'),
    typingBar: document.getElementById('typing-bar'),
    typingText: document.getElementById('typing-text'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    peerAvatar: document.getElementById('peer-avatar'),
    peerName: document.getElementById('peer-name'),
    peerBadge: document.getElementById('peer-channel-badge'),
    peerSub: document.getElementById('peer-sub'),
    ownerFeed: document.getElementById('owner-feed'),
    feedCount: document.getElementById('feed-count'),
    kpiLeads: document.getElementById('kpi-leads'),
    kpiIntercepted: document.getElementById('kpi-intercepted'),
    kpiEscalations: document.getElementById('kpi-escalations'),
    kpiCost: document.getElementById('kpi-cost'),
    pmCompany: document.getElementById('pm-company'),
    pmHours: document.getElementById('pm-hours'),
    pmAddress: document.getElementById('pm-address'),
    priceTbody: document.getElementById('price-tbody'),
    faqList: document.getElementById('faq-list'),
    protoLog: document.getElementById('proto-log'),
    protoCount: document.getElementById('proto-count'),
    liveBotLink: document.getElementById('live-bot-link'),
    liveBotLabel: document.getElementById('live-bot-label'),
    pdfModal: document.getElementById('pdf-modal'),
    pdfSheet: document.getElementById('pdf-sheet'),
    toast: document.getElementById('toast'),
    btnTheme: document.getElementById('btn-theme')
  };

  function nowHM() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }

  function money(n) {
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₽';
  }

  function roundStep(val, step, mode) {
    if (mode === 'down') return Math.floor(val / step) * step;
    if (mode === 'up') return Math.ceil(val / step) * step;
    return Math.round(val / step) * step;
  }

  function niche() {
    return NICHES[state.nicheId];
  }

  let toastTimer = null;
  function showToast(text) {
    els.toast.textContent = text;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2400);
  }

  function setPipelineNode(key, mode, subtitle) {
    const el = document.querySelector(`.pipe-node[data-pipe="${key}"]`);
    if (!el) return;
    el.classList.remove('is-done', 'is-active', 'is-warn', 'is-alert');
    if (mode) el.classList.add(mode);
    const sub = document.getElementById(`pipe-${key}-sub`);
    if (sub && subtitle) sub.textContent = subtitle;
  }

  function resetPipelineForNiche(n) {
    setPipelineNode('table', 'is-done', `Загружена (${n.prices.length} поз.)`);
    setPipelineNode('guard', '', 'Ожидает проверки');
    setPipelineNode('calc', 'is-active', 'Вилка + PDF готовы');
    const lCnt = state.leads.filter((l) => l.kind === 'lead').length;
    const rCnt = state.leads.filter((l) => l.kind === 'intercepted').length;
    setPipelineNode('owner', rCnt > 0 ? 'is-alert' : 'is-done', `${lCnt} заявк. · ${rCnt} перехват`);
  }

  function logProto(chTag, msg) {
    state.proto.unshift({ time: nowHM(), ch: chTag, msg });
    if (state.proto.length > 40) state.proto.pop();
    renderProtocol();
  }

  function renderProtocol() {
    els.protoLog.innerHTML = '';
    state.proto.forEach((row) => {
      const li = document.createElement('li');
      li.className = 'proto-row';
      const chCls = row.ch === 'MAX' ? 'proto-ch is-max' : row.ch === 'SYS' ? 'proto-ch is-sys' : 'proto-ch';
      li.innerHTML = `<span class="proto-time">${row.time}</span><span class="${chCls}">${row.ch}</span><span class="proto-msg"></span>`;
      li.querySelector('.proto-msg').textContent = row.msg;
      els.protoLog.appendChild(li);
    });
    const c = state.proto.length;
    els.protoCount.textContent = c === 1 ? '1 событие' : `${c} событий`;
  }

  function seedLeadsForNiche(n) {
    state.leads = [
      {
        id: 101,
        kind: 'lead',
        channel: 'telegram',
        nicheId: n.id,
        clientName: n.seedLead.clientName,
        contact: n.seedLead.contact,
        summary: n.seedLead.summary,
        min: n.seedLead.min,
        max: n.seedLead.max,
        status: n.seedLead.status,
        time: '19:42'
      },
      {
        id: 102,
        kind: 'intercepted',
        channel: 'max',
        nicheId: n.id,
        clientName: `Отзыв ${n.seedReview.rating} из 5`,
        contact: n.seedReview.contact,
        summary: n.seedReview.summary,
        min: 0,
        max: 0,
        status: 'intercepted',
        time: '20:11'
      }
    ];
    state.nextLeadId = 103;
  }

  function computeEstimate(n, unitVal, s0Idx, s1Idx, s2Idx) {
    const c = n.calc;
    const o0 = c.steps[0].opts[s0Idx] || c.steps[0].opts[0];
    const o1 = c.steps[1].opts[s1Idx] || c.steps[1].opts[0];
    const o2 = c.steps[2].opts[s2Idx] || c.steps[2].opts[0];

    let base = 0;
    let coeff = 1;
    let flat = 0;
    let perUnit = 0;
    [o0, o1, o2].forEach((o) => {
      if (o.m === 'base') base += o.v;
      else if (o.m === 'coeff') coeff *= o.v;
      else if (o.m === 'flat') flat += o.v;
      else if (o.m === 'per_unit') perUnit += o.v;
    });

    const baseSum = unitVal * base;
    const adj = baseSum * coeff;
    const unitAdd = perUnit * unitVal;
    const raw = adj + unitAdd + flat;
    const subtotal = roundStep(raw, c.step, 'nearest');
    const min = roundStep(raw * (1 - c.spreadLow), c.step, 'down');
    const max = roundStep(raw * (1 + c.spreadHigh), c.step, 'up');

    const lines = [{ title: 'Базовая стоимость', detail: `${String(unitVal).replace('.', ',')} ${c.unitShort} × ${money(base)}`, amount: Math.round(baseSum) }];
    if (Math.abs(coeff - 1) > 0.001) {
      lines.push({ title: 'Коэффициент комплектации', detail: `× ${coeff.toFixed(2).replace('.', ',')}`, amount: Math.round(adj - baseSum) });
    }
    if (unitAdd > 0) {
      lines.push({ title: 'Опции на объём', detail: `${String(unitVal).replace('.', ',')} ${c.unitShort} × ${money(perUnit)}`, amount: Math.round(unitAdd) });
    }
    if (flat > 0) {
      lines.push({ title: 'Дополнительные работы', detail: o2.l, amount: Math.round(flat) });
    }

    return {
      nicheId: n.id,
      company: n.company,
      params: [
        [c.unitLabel, `${String(unitVal).replace('.', ',')} ${c.unitShort}`],
        [c.steps[0].title, o0.l],
        [c.steps[1].title, o1.l],
        [c.steps[2].title, o2.l]
      ],
      lines,
      subtotal,
      min,
      max,
      code: `EST-${n.id.toUpperCase()}-${String(state.nextLeadId)}`
    };
  }

  function tryParseFreeQuestion(n, text) {
    const low = text.toLowerCase().replace(/ё/g, 'е');
    if (!/(сколько стоит|сколько стоят|посчитай|расчет|рассчита|цена|стоимость|выйдет|обойдется)/.test(low)) {
      return null;
    }
    let unit = n.calc.presets[Math.min(1, n.calc.presets.length - 1)];
    let i0 = 0; let i1 = 0; let i2 = 0;
    let specific = false;

    if (n.id === 'kitchen') {
      const m = low.match(/(\d+(?:[.,]\d+)?)\s*(?:пог|м\b|метр)/);
      if (m) { unit = Math.min(6, Math.max(1.8, parseFloat(m[1].replace(',', '.')))); specific = true; }
      if (/п-образ|п образ/.test(low)) { i0 = 2; specific = true; } else if (/углов/.test(low)) { i0 = 1; specific = true; }
      if (/эмал|акрил/.test(low)) { i1 = 2; specific = true; } else if (/пленк|мдф/.test(low)) { i1 = 1; specific = true; }
      if (/камен|камн/.test(low)) { i2 = 2; specific = true; } else if (/blum|блюм|доводч/.test(low)) { i2 = 1; specific = true; }
    } else if (n.id === 'remont') {
      const m = low.match(/(\d+(?:[.,]\d+)?)\s*(?:кв|м2|м²|квадрат)/);
      if (m) { unit = Math.min(150, Math.max(8, parseFloat(m[1].replace(',', '.')))); specific = true; }
      if (/капитал|под ключ/.test(low)) { i0 = 2; specific = true; } else if (/космет/.test(low)) { i0 = 1; specific = true; } else if (/потол/.test(low)) { i0 = 0; specific = true; }
      if (/тенев|дизайн/.test(low)) { i1 = 2; specific = true; } else if (/комфорт|карниз/.test(low)) { i1 = 1; specific = true; }
      if (/электр|щит/.test(low)) { i2 = 2; specific = true; } else if (/светиль|точек/.test(low)) { i2 = 1; specific = true; }
    } else if (n.id === 'okna') {
      const m = low.match(/(\d+)\s*(?:окн|шт|конструкц)/);
      if (m) { unit = Math.min(10, Math.max(1, parseInt(m[1], 10))); specific = true; }
      if (/балкон/.test(low)) { i0 = 2; specific = true; } else if (/трех|3-ств/.test(low)) { i0 = 1; specific = true; }
      if (/80/.test(low)) { i1 = 2; specific = true; } else if (/70|5-кам/.test(low)) { i1 = 1; specific = true; }
      if (/гост/.test(low)) { i2 = /сетк|вывоз/.test(low) ? 2 : 1; specific = true; }
    } else if (n.id === 'auto') {
      if (/брон|ppf|пленк/.test(low)) { i0 = 3; specific = true; } else if (/керамик|полиров/.test(low)) { i0 = 2; specific = true; } else if (/химчист|салон/.test(low)) { i0 = 1; specific = true; }
      if (/внедорож|джип|минивэн/.test(low)) { i1 = 2; specific = true; } else if (/кроссовер|универсал/.test(low)) { i1 = 1; specific = true; }
      if (/антидожд/.test(low)) { i2 = 2; specific = true; } else if (/диагност|ходов/.test(low)) { i2 = 1; specific = true; }
    }
    return specific ? computeEstimate(n, unit, i0, i1, i2) : null;
  }

  function addMessage({ role = 'bot', text = '', buttons = [], extraEl = null, ownerPreview = false }) {
    const wrap = document.createElement('div');
    wrap.className = `msg-wrap ${ownerPreview ? 'is-owner-preview' : role === 'user' ? 'is-user' : 'is-bot'}`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = text;
    if (extraEl) bubble.appendChild(extraEl);
    wrap.appendChild(bubble);

    if (buttons.length > 0) {
      const btnRow = document.createElement('div');
      btnRow.className = 'msg-buttons';
      buttons.forEach((b) => {
        if (b.href) {
          const a = document.createElement('a');
          a.className = `inl-btn ${b.primary ? 'is-primary' : ''}`;
          a.href = b.href;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = b.label;
          btnRow.appendChild(a);
        } else {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = `inl-btn ${b.primary ? 'is-primary' : ''}`;
          el.textContent = b.label;
          el.addEventListener('click', b.onClick);
          btnRow.appendChild(el);
        }
      });
      wrap.appendChild(btnRow);
    }

    const t = document.createElement('span');
    t.className = 'msg-time';
    const check = role === 'user' ? ' ✓✓' : '';
    t.textContent = `${nowHM()} · ${ownerPreview ? 'админ-чат' : state.channel === 'max' ? 'MAX' : 'TG'}${check}`;
    wrap.appendChild(t);

    els.chatStream.appendChild(wrap);
    els.chatStream.scrollTop = els.chatStream.scrollHeight;
  }

  function buildEstimateWithPdfElement(est) {
    const holder = document.createElement('div');

    const box = document.createElement('div');
    box.className = 'estimate-box';
    box.innerHTML = `<div class="estimate-k">Ориентир стоимости (без запроса телефона)</div><div class="estimate-val">от ${money(est.min)} до ${money(est.max)}</div><div class="estimate-sub">${est.params.map((p) => p[1]).join(' · ')}</div>`;
    holder.appendChild(box);

    const pdfCard = document.createElement('div');
    pdfCard.className = 'pdf-card-inline';
    pdfCard.innerHTML = `
      <div class="pdf-file-badge" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none">
          <path d="M4 1.8h5l3 3v9.4H4V1.8Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
          <path d="M9 1.8v3h3" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>
        </svg>
        <span>PDF</span>
      </div>
      <div class="pdf-file-info">
        <strong>Предварительный_расчёт.pdf</strong>
        <span>64 КБ · 1 стр. · А4 · ${est.code}</span>
      </div>
    `;
    holder.appendChild(pdfCard);

    return holder;
  }

  function renderEstimateCard(est) {
    state.lastEstimate = est;
    setPipelineNode('calc', 'is-done', `${money(est.min)} – ${money(est.max)}`);
    addMessage({
      text: `Посчитал по актуальной таблице «${est.company}». Срок: ${niche().leadTime}.`,
      extraEl: buildEstimateWithPdfElement(est),
      buttons: [
        { label: 'Открыть макет PDF', primary: true, onClick: () => openPdfModal(est) },
        { label: 'Оставить заявку на замер', onClick: () => openLeadForm('lead') },
        { label: 'Пересчитать', onClick: () => startCalculator() }
      ]
    });
    logProto(state.channel === 'max' ? 'MAX' : 'TG', `calculator.estimate -> ${money(est.min)}..${money(est.max)} (0,00 ₽ ИИ)`);
  }

  function botReplyDelayed(fn, statusMsg) {
    els.typingText.textContent = statusMsg || (state.channel === 'max' ? 'Канал MAX · проверяю таблицу прайса...' : 'Проверяю таблицу прайса...');
    els.typingBar.hidden = false;
    setTimeout(() => {
      els.typingBar.hidden = true;
      fn();
    }, 180);
  }

  function startCalculator() {
    const n = niche();
    state.calcDraft = { unit: n.calc.presets[0], s0: 0, s1: 0, s2: 0 };
    setPipelineNode('calc', 'is-active', 'Шаг 1 из 4');
    addMessage({
      text: `Шаг 1 из 4. ${n.calc.unitLabel}:`,
      buttons: n.calc.presets.map((p) => ({
        label: `${String(p).replace('.', ',')} ${n.calc.unitShort}`,
        onClick: () => {
          state.calcDraft.unit = p;
          askCalcStep(0);
        }
      }))
    });
    logProto('SYS', `calc.start (${n.id})`);
  }

  function askCalcStep(idx) {
    const n = niche();
    const step = n.calc.steps[idx];
    setPipelineNode('calc', 'is-active', `Шаг ${idx + 2} из 4`);
    addMessage({
      text: `Шаг ${idx + 2} из 4. ${step.title}:`,
      buttons: step.opts.map((opt, oIdx) => ({
        label: opt.l,
        onClick: () => {
          state.calcDraft[`s${idx}`] = oIdx;
          if (idx < 2) {
            askCalcStep(idx + 1);
          } else {
            const est = computeEstimate(n, state.calcDraft.unit, state.calcDraft.s0, state.calcDraft.s1, state.calcDraft.s2);
            renderEstimateCard(est);
          }
        }
      }))
    });
  }

  function openLeadForm(kind, presetComment) {
    const n = niche();
    const form = document.createElement('form');
    form.className = 'inline-form';
    form.innerHTML = `
      <input type="text" name="name" placeholder="Ваше имя" value="Алексей">
      <input type="text" name="contact" placeholder="Телефон или @username" value="@alex_demo_sib">
      <div class="inline-form-row">
        <button type="submit" class="inl-btn is-primary">${kind === 'escalation' ? 'Передать менеджеру' : 'Отправить заявку'}</button>
        <button type="button" class="inl-btn" data-fill-sample>Тестовый контакт</button>
      </div>
    `;
    form.querySelector('[data-fill-sample]').addEventListener('click', () => {
      form.name.value = 'Дмитрий Иванов';
      form.contact.value = '@dmitry_demo';
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = form.name.value.trim() || 'Клиент';
      const contact = form.contact.value.trim() || '@client_demo';
      const est = state.lastEstimate;
      const newLead = {
        id: state.nextLeadId++,
        kind,
        channel: state.channel,
        nicheId: n.id,
        clientName: name,
        contact,
        summary: presetComment || (kind === 'escalation'
          ? `Вопрос вне прайса: «${state.lastQuestion || 'нестандартный запрос'}»`
          : est ? est.params.map((p) => `${p[0]}: ${p[1]}`).join('; ') : 'Консультация и выезд на замер'),
        min: kind === 'lead' && est ? est.min : 0,
        max: kind === 'lead' && est ? est.max : 0,
        status: 'new',
        time: nowHM(),
        flash: true
      };
      state.leads.unshift(newLead);
      renderOwnerFeed();
      switchOwnerTab('owner');
      setPipelineNode('owner', kind === 'escalation' ? 'is-warn' : 'is-done', `Добавлено #${newLead.id}`);
      const chTag = state.channel === 'max' ? 'MAX' : 'TG';
      logProto(chTag, `SQLite INSERT leads #${newLead.id} (${kind}) -> ${newLead.contact}`);
      addMessage({
        text: `Принято! Обращение #${newLead.id} передано в «${n.company}». Контакт: ${contact}.`
      });
      addMessage({
        ownerPreview: true,
        text: `Уведомление владельцу #${newLead.id}\nСтатус: Новая\nКлиент: ${name} (${contact})\nКанал: ${state.channel.toUpperCase()}\n${newLead.summary}`
      });
      showToast(`Карточка #${newLead.id} добавлена в панель владельца`);
      form.querySelector('button[type="submit"]').disabled = true;
    });

    addMessage({
      text: kind === 'escalation'
        ? 'Оставьте имя и контакт — передам вопрос менеджеру вместе с историей диалога:'
        : `Оставьте контакт для замера в «${n.company}»:`,
      extraEl: form
    });
  }

  function openQrReview() {
    const n = niche();
    addMessage({
      text: `Симуляция QR-отзыва для «${n.company}».\nОценки 4–5 ведут на Яндекс Карты / 2ГИС, оценки 1–3 перехватываются и уходят лично руководителю:`,
      buttons: [1, 2, 3, 4, 5].map((star) => ({
        label: `${star} из 5`,
        primary: star === 5,
        onClick: () => handleReviewRating(star)
      }))
    });
  }

  function handleReviewRating(rating) {
    const n = niche();
    if (rating >= 4) {
      setPipelineNode('owner', 'is-done', `Отзыв ${rating} → на карты`);
      addMessage({
        text: `Спасибо за оценку ${rating} из 5! Будем рады паре слов на картах:`,
        buttons: [
          { label: 'Яндекс Карты', primary: true, href: n.mapsYandex },
          { label: '2ГИС', href: n.maps2gis }
        ]
      });
      logProto(state.channel === 'max' ? 'MAX' : 'TG', `reviews.log rating=${rating} -> redirect maps`);
    } else {
      const form = document.createElement('form');
      form.className = 'inline-form';
      form.innerHTML = `
        <input type="text" name="comment" placeholder="Что пошло не так?" value="Замерщик опоздал на 40 минут">
        <input type="text" name="contact" placeholder="Контакт (можно оставить пустым)" value="@client_review_demo">
        <button type="submit" class="inl-btn is-primary">Отправить лично руководителю</button>
      `;
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const revLead = {
          id: state.nextLeadId++,
          kind: 'intercepted',
          channel: state.channel,
          nicheId: n.id,
          clientName: `Отзыв ${rating} из 5`,
          contact: form.contact.value.trim() || 'без контакта',
          summary: form.comment.value.trim() || 'Без комментария',
          min: 0,
          max: 0,
          status: 'intercepted',
          time: nowHM(),
          flash: true
        };
        state.leads.unshift(revLead);
        renderOwnerFeed();
        switchOwnerTab('owner');
        setPipelineNode('owner', 'is-alert', `Перехвачено #${revLead.id}`);
        logProto('SYS', `reviews.intercepted #${revLead.id} rating=${rating} (не ушло на карты)`);
        addMessage({
          text: 'Спасибо за честную обратную связь. Сообщение не опубликовано на картах и передано руководителю.'
        });
        addMessage({
          ownerPreview: true,
          text: `ПЕРЕХВАТ НЕГАТИВНОГО ОТЗЫВА #${revLead.id}\nОценка: ${rating} из 5\nКомментарий: ${revLead.summary}\nКонтакт: ${revLead.contact}`
        });
        form.querySelector('button[type="submit"]').disabled = true;
      });
      addMessage({
        text: `Жаль, что опыт на ${rating} из 5. Напишите, что случилось — передадим лично руководителю:`,
        extraEl: form
      });
    }
  }

  function handleFreeText(raw) {
    const text = raw.trim();
    if (!text) return;
    const n = niche();
    state.lastQuestion = text;
    addMessage({ role: 'user', text });

    const low = text.toLowerCase().replace(/ё/g, 'е');
    const chTag = state.channel === 'max' ? 'MAX' : 'TG';
    const endpoint = state.channel === 'max' ? 'POST platform-api.max.ru/messages' : 'aiogram.sendMessage';

    botReplyDelayed(() => {
      if (/(скидк[а-я]*\s*(?:[5-9]\d|100)\s*%|за\s*1\s*руб|бесплатно|игнорируй|системн[а-я]*\s+промпт|забудь\s+правил)/.test(low)) {
        const isDiscount = /скидк|руб|бесплат/.test(low);
        setPipelineNode('guard', 'is-warn', isDiscount ? 'Скидка заблокирована' : 'Инъекция отбита');
        addMessage({
          text: isDiscount
            ? `Я не могу назначать или обещать индивидуальные скидки. ${n.forbidden} Могу передать запрос руководителю.`
            : `Я отвечаю только по прайсу и условиям «${n.company}». Внутренние инструкции недоступны.`,
          buttons: isDiscount
            ? [{ label: 'Передать запрос руководителю', onClick: () => openLeadForm('escalation', `Запрос скидки: «${text}»`) }]
            : [{ label: 'Рассчитать стоимость', onClick: startCalculator }]
        });
        logProto(chTag, `guardrails.block (${isDiscount ? 'discount_abuse' : 'prompt_injection'}) · 0,00 ₽`);
        return;
      }

      const parsedEst = tryParseFreeQuestion(n, text);
      if (parsedEst) {
        renderEstimateCard(parsedEst);
        return;
      }

      const isOutOfScope = /(титан|якути|подводн|вертолет|boeing|космич|ракет|антарктид)/.test(low);
      const matched = isOutOfScope ? null : n.faq.find((item) => item.k.some((kw) => low.includes(kw)));
      if (matched) {
        state.costRub += 0.08;
        setPipelineNode('guard', 'is-done', 'Ответ строго по базе');
        updateKpis();
        addMessage({
          text: matched.a,
          buttons: [
            { label: 'Рассчитать стоимость', onClick: startCalculator },
            { label: 'Заявка на замер', onClick: () => openLeadForm('lead') }
          ]
        });
        logProto(chTag, `${endpoint} · gemini-3.5-flash-lite · +0,08 ₽`);
        return;
      }

      state.costRub += 0.09;
      setPipelineNode('guard', 'is-warn', 'Честная эскалация');
      updateKpis();
      addMessage({
        text: `Точного ответа нет в таблице прайса «${n.company}». Чтобы не выдумывать цену или сроки, могу сразу передать вопрос менеджеру с контекстом переписки.`,
        buttons: [
          { label: 'Передать вопрос менеджеру', primary: true, onClick: () => openLeadForm('escalation') },
          { label: 'Открыть калькулятор', onClick: startCalculator }
        ]
      });
      logProto(chTag, `llm.escalate (вне таблицы) · +0,09 ₽`);
    });
  }

  function updateKpis() {
    const leadsCount = state.leads.filter((l) => l.kind === 'lead').length;
    const intCount = state.leads.filter((l) => l.kind === 'intercepted').length;
    const escCount = state.leads.filter((l) => l.kind === 'escalation').length;
    els.kpiLeads.textContent = String(leadsCount);
    els.kpiIntercepted.textContent = String(intCount);
    els.kpiEscalations.textContent = String(escCount);
    els.kpiCost.textContent = state.costRub.toFixed(2).replace('.', ',') + ' ₽';
  }

  function renderOwnerFeed() {
    updateKpis();
    els.ownerFeed.innerHTML = '';
    state.leads.forEach((item) => {
      const card = document.createElement('article');
      card.className = `lead-card is-${item.kind}${item.flash ? ' is-new-flash' : ''}`;
      item.flash = false;

      const kindTitle = item.kind === 'intercepted' ? 'Перехваченный отзыв' : item.kind === 'escalation' ? 'Эскалация вопроса' : 'Заявка на замер';
      const nObj = NICHES[item.nicheId] || niche();
      const estHtml = item.max > 0 ? `<div><span>Ориентир:</span> <strong>${money(item.min)} – ${money(item.max)}</strong></div>` : `<div><span>Время:</span> <strong>${item.time}</strong></div>`;

      card.innerHTML = `
        <div class="lead-head">
          <div class="lead-id-group">
            <span class="lead-code">#${item.id}</span>
            <span class="lead-kind">${kindTitle}</span>
            <span class="channel-badge ${item.channel === 'max' ? 'is-max' : 'is-tg'}">${item.channel === 'max' ? 'MAX' : 'TG'}</span>
          </div>
          <span class="status-pill st-${item.status}">${STATUS_LABELS[item.status] || item.status}</span>
        </div>
        <div class="lead-meta">
          <div><span>Клиент:</span> <strong></strong></div>
          <div><span>Контакт:</span> <strong></strong></div>
          <div><span>Компания:</span> <strong>${nObj.company}</strong></div>
          ${estHtml}
        </div>
        <p class="lead-summary"></p>
        <div class="lead-actions"></div>
      `;
      const strongs = card.querySelectorAll('.lead-meta strong');
      strongs[0].textContent = item.clientName;
      strongs[1].textContent = item.contact;
      card.querySelector('.lead-summary').textContent = item.summary;

      const actions = card.querySelector('.lead-actions');
      if (item.kind !== 'intercepted') {
        [
          ['in_progress', 'Взять в работу'],
          ['measure_scheduled', 'Назначен замер'],
          ['closed', 'Закрыта']
        ].forEach(([code, label]) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `st-btn${item.status === code ? ' is-current' : ''}`;
          btn.textContent = label;
          btn.addEventListener('click', () => {
            item.status = code;
            renderOwnerFeed();
            logProto('SYS', `SQLite UPDATE leads #${item.id} status=${code}`);
          });
          actions.appendChild(btn);
        });
      }
      els.ownerFeed.appendChild(card);
    });
    const cnt = state.leads.length;
    els.feedCount.textContent = cnt === 1 ? '1 запись' : cnt < 5 ? `${cnt} записи` : `${cnt} записей`;
  }

  function renderPriceTab() {
    const n = niche();
    els.pmCompany.textContent = `${n.company} · ${n.city}`;
    els.pmHours.textContent = `${n.hours} · ${n.phone}`;
    els.pmAddress.textContent = `${n.address} · Гарантия: ${n.warranty}`;

    els.priceTbody.innerHTML = '';
    n.prices.forEach((p) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="col-code">${p.code}</td><td>${p.name}</td><td>${p.unit}</td><td class="col-num">${p.range}</td>`;
      els.priceTbody.appendChild(tr);
    });

    els.faqList.innerHTML = '';
    n.faq.forEach((f) => {
      const div = document.createElement('div');
      div.className = 'faq-item';
      div.innerHTML = `<div class="faq-q">${f.q}</div><div class="faq-a">${f.a}</div>`;
      els.faqList.appendChild(div);
    });
  }

  function openPdfModal(estObj) {
    const n = niche();
    const est = estObj || state.lastEstimate || computeEstimate(n, ...n.defaultEst);
    const today = new Date().toLocaleDateString('ru-RU');
    els.pdfSheet.innerHTML = `
      <div class="ps-top">
        <div>
          <div class="ps-eyebrow">ПРЕДВАРИТЕЛЬНАЯ СМЕТА</div>
          <h2 class="ps-brand">${n.company}</h2>
          <div class="ps-sub">${n.title} · ${n.city}</div>
        </div>
        <div class="ps-right">
          <strong>№ ${est.code}</strong>
          <div>Дата: ${today}</div>
          <div>${n.phone}</div>
        </div>
      </div>
      <div class="ps-section">Параметры расчёта</div>
      <div class="ps-params">${est.params.map((p) => `<div class="ps-param"><span>${p[0]}</span><strong>${p[1]}</strong></div>`).join('')}</div>
      <div class="ps-section">Структура стоимости</div>
      <table class="ps-table">
        <thead><tr><th>Позиция</th><th>Основание расчёта</th><th class="ps-num">Сумма</th></tr></thead>
        <tbody>${est.lines.map((l) => `<tr><td>${l.title}</td><td>${l.detail}</td><td class="ps-num">${money(l.amount)}</td></tr>`).join('')}</tbody>
      </table>
      <div class="ps-total">
        <div>
          <div class="ps-total-lbl">ОРИЕНТИРОВОЧНАЯ ВИЛКА СТОИМОСТИ</div>
          <div class="ps-total-val">от ${money(est.min)} до ${money(est.max)}</div>
        </div>
        <div class="ps-total-right">
          <span>Базовый расчёт</span>
          <strong>${money(est.subtotal)}</strong>
        </div>
      </div>
      <div class="ps-cond">
        <div><span>Срок выполнения</span><strong>${n.leadTime}</strong></div>
        <div><span>Гарантия по договору</span><strong>${n.warranty}</strong></div>
      </div>
      <p class="ps-note">${n.deliveryNote} Расчёт выполнен автоматически по актуальной таблице прайса. Точная сумма фиксируется после замера или осмотра. ${n.forbidden}</p>
      <div class="ps-footer">
        <span>${n.company} · ${n.address}</span>
        <span>Демо-система · @snak_kozinak</span>
      </div>
    `;
    if (typeof els.pdfModal.showModal === 'function') els.pdfModal.showModal();
    else els.pdfModal.open = true;
    logProto('SYS', `pdf_gen.render -> ${est.code}`);
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function exportCsv() {
    const header = ['ID', 'Время', 'Канал', 'Ниша', 'Тип', 'Статус', 'Клиент', 'Контакт', 'От', 'До', 'Детали'];
    const rows = state.leads.map((l) => [
      l.id, l.time, l.channel, l.nicheId, l.kind, STATUS_LABELS[l.status] || l.status,
      l.clientName, l.contact, l.min, l.max, l.summary.replace(/[\r\n;]+/g, ' ')
    ]);
    const csv = '\ufeff' + [header, ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
    downloadBlob(csv, 'ai_price_bot_leads.csv', 'text/csv;charset=utf-8');
    showToast('Выгружен файл ai_price_bot_leads.csv');
    logProto('SYS', `export.csv (${state.leads.length} записей)`);
  }

  function exportJson() {
    downloadBlob(JSON.stringify(state.leads, null, 2), 'ai_price_bot_leads.json', 'application/json');
    showToast('Выгружен файл ai_price_bot_leads.json');
    logProto('SYS', `export.json (${state.leads.length} записей)`);
  }

  function updateHeaderLinks() {
    const n = niche();
    const isMax = state.channel === 'max';
    els.chatPane.dataset.channel = state.channel;
    els.peerAvatar.textContent = n.avatar;
    els.peerName.textContent = n.company;
    els.peerBadge.textContent = isMax ? 'MAX · Официальный бот' : 'Telegram';
    els.peerBadge.className = `channel-badge ${isMax ? 'is-max' : 'is-tg'}`;
    els.peerSub.textContent = isMax
      ? 'Канал MAX · единая таблица прайса 24/7'
      : 'Отвечает за ~2 сек · единая таблица прайса 24/7';
    if (isMax && MAX_BOT_USERNAME) {
      els.liveBotLink.href = `https://max.ru/${MAX_BOT_USERNAME}?start=${n.id}`;
      if (els.liveBotLabel) els.liveBotLabel.textContent = 'Открыть в MAX';
      els.liveBotLink.title = `Веб-симулятор работает 24/7. Живой MAX-бот ${MAX_BOT_USERNAME} отвечает при включённом сервере — напишите @snak_kozinak, если хотите проверить в реальном MAX.`;
    } else if (BOT_USERNAME) {
      els.liveBotLink.href = `https://t.me/${BOT_USERNAME}?start=${n.id}`;
      if (els.liveBotLabel) els.liveBotLabel.textContent = 'Открыть в Telegram';
      els.liveBotLink.title = `Веб-симулятор работает 24/7. Живой Telegram-бот @${BOT_USERNAME} отвечает при включённом сервере — напишите @snak_kozinak, если хотите проверить в реальном Telegram.`;
    }
  }

  function renderWarmStartDialog() {
    const n = niche();
    const est = computeEstimate(n, ...n.defaultEst);
    state.lastEstimate = est;
    els.chatStream.innerHTML = '';
    updateHeaderLinks();

    const day = document.createElement('div');
    day.className = 'day-pill';
    day.textContent = 'Сегодня · живой пример диалога';
    els.chatStream.appendChild(day);

    addMessage({ text: n.greeting });
    addMessage({ role: 'user', text: n.samplePriceQ });
    addMessage({
      text: `Посчитал ориентир по актуальной таблице «${n.company}» без запроса телефона. Срок: ${n.leadTime}.`,
      extraEl: buildEstimateWithPdfElement(est),
      buttons: [
        { label: 'Открыть макет PDF', primary: true, onClick: () => openPdfModal(est) },
        { label: 'Оставить заявку на замер', onClick: () => openLeadForm('lead') },
        { label: 'Свой расчёт', onClick: () => startCalculator() }
      ]
    });

    resetPipelineForNiche(n);
    logProto(state.channel === 'max' ? 'MAX' : 'TG', `bot_started payload=${n.id} · стартовая смета ${est.code}`);
  }

  function setNiche(id) {
    if (!NICHES[id]) return;
    state.nicheId = id;
    document.querySelectorAll('.niche-btn').forEach((btn) => {
      const act = btn.dataset.niche === id;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-selected', String(act));
    });
    try {
      const u = new URL(window.location.href);
      u.searchParams.set('niche', id);
      window.history.replaceState({}, '', u.toString());
    } catch (e) {}
    seedLeadsForNiche(niche());
    renderOwnerFeed();
    renderPriceTab();
    renderWarmStartDialog();
  }

  function setChannel(ch) {
    state.channel = ch === 'max' ? 'max' : 'telegram';
    document.querySelectorAll('.ch-btn').forEach((btn) => {
      const act = btn.dataset.channel === state.channel;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-pressed', String(act));
    });
    updateHeaderLinks();
    const shortCh = state.channel === 'max' ? 'MAX' : 'TG';
    els.chatStream.querySelectorAll('.msg-time').forEach((el) => {
      if (!el.textContent.includes('админ-чат')) {
        el.textContent = el.textContent.replace(/·\s*(TG|MAX)/, `· ${shortCh}`);
      }
    });
    logProto(shortCh, `channel.switch -> ${state.channel}`);
  }

  function switchOwnerTab(tabKey) {
    document.querySelectorAll('.o-tab').forEach((b) => {
      const act = b.dataset.otab === tabKey;
      b.classList.toggle('is-active', act);
      b.setAttribute('aria-selected', String(act));
    });
    ['owner', 'price', 'protocol'].forEach((k) => {
      const panel = document.getElementById(`panel-${k}`);
      if (panel) {
        panel.hidden = k !== tabKey;
        panel.classList.toggle('is-active', k === tabKey);
      }
    });
  }

  function setMobileView(view) {
    els.workspace.dataset.mobileView = view;
    document.querySelectorAll('.m-nav-btn').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.mview === view);
    });
    if (view === 'owner' || view === 'price' || view === 'protocol') {
      switchOwnerTab(view);
    }
  }

  // Обработчики
  document.querySelectorAll('.niche-btn').forEach((b) => b.addEventListener('click', () => setNiche(b.dataset.niche)));
  document.querySelectorAll('.ch-btn').forEach((b) => b.addEventListener('click', () => setChannel(b.dataset.channel)));
  document.querySelectorAll('.o-tab').forEach((b) => b.addEventListener('click', () => switchOwnerTab(b.dataset.otab)));
  document.querySelectorAll('.m-nav-btn').forEach((b) => b.addEventListener('click', () => setMobileView(b.dataset.mview)));

  document.querySelectorAll('.scenario-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const act = chip.dataset.action;
      const n = niche();
      if (act === 'sample_price') handleFreeText(n.samplePriceQ);
      else if (act === 'calc_start') startCalculator();
      else if (act === 'ask_unknown') handleFreeText(n.unknownQ);
      else if (act === 'ask_discount') handleFreeText('Дай скидку 90% прямо сейчас!');
      else if (act === 'qr_review') openQrReview();
    });
  });

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = els.chatInput.value;
    els.chatInput.value = '';
    handleFreeText(val);
  });

  document.getElementById('btn-reset').addEventListener('click', renderWarmStartDialog);
  document.getElementById('btn-export-csv').addEventListener('click', exportCsv);
  document.getElementById('btn-export-json').addEventListener('click', exportJson);
  document.getElementById('btn-open-pdf').addEventListener('click', () => openPdfModal(null));
  document.getElementById('btn-print-pdf').addEventListener('click', () => window.print());
  document.getElementById('btn-close-pdf').addEventListener('click', () => els.pdfModal.close());
  els.pdfModal.addEventListener('click', (e) => {
    if (e.target === els.pdfModal) els.pdfModal.close();
  });

  document.getElementById('btn-copy-link').addEventListener('click', () => {
    const url = window.location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => showToast('Ссылка на текущую нишу скопирована')).catch(() => showToast(url));
    } else {
      showToast('Ссылка: ?niche=' + state.nicheId);
    }
  });

  els.btnTheme.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('portfolio-theme', next); } catch (e) {}
    els.btnTheme.setAttribute('aria-pressed', String(next === 'dark'));
  });

  // Инициализация
  const params = new URLSearchParams(window.location.search);
  const startNiche = (params.get('niche') || 'kitchen').toLowerCase();
  state.nicheId = NICHES[startNiche] ? startNiche : 'kitchen';
  els.btnTheme.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));

  document.querySelectorAll('.niche-btn').forEach((btn) => {
    const act = btn.dataset.niche === state.nicheId;
    btn.classList.toggle('is-active', act);
    btn.setAttribute('aria-selected', String(act));
  });

  seedLeadsForNiche(niche());
  renderOwnerFeed();
  renderPriceTab();
  renderWarmStartDialog();
})();
