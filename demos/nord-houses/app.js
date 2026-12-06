'use strict';

/* Справочник комплектаций и материалов стен */
const TIERS = {
  box: {
    id: 'box',
    label: 'Коробка и кровля'
  },
  warm: {
    id: 'warm',
    label: 'Тёплый контур'
  },
  turnkey: {
    id: 'turnkey',
    label: 'Под ключ'
  }
};

const MATERIALS = {
  gazobeton: {
    id: 'gazobeton',
    label: 'Газобетон',
    badge: 'Газобетон D400',
    wallSpec: 'Блок 400 мм (D400 B2.5) на тонкошовном клее с монолитными армопоясами',
    foundationSpec: 'Утеплённая монолитная ж/б плита 250 мм с подготовкой 300 мм и гильзами ввода'
  },
  karkas: {
    id: 'karkas',
    label: 'Каркас',
    badge: 'Каркас 195+50',
    wallSpec: 'Силовой каркас из строганой доски камерной сушки 195×45 мм с перекрёстным бруском 50 мм',
    foundationSpec: 'Монолитная ж/б плита 250 мм или ж/б свайный ростверк с утеплённым цокольным перекрытием'
  },
  brus: {
    id: 'brus',
    label: 'Клеёный брус',
    badge: 'Клеёный брус 220',
    wallSpec: 'Стеновой комплект из северной сосны и ели 220×185 мм с заводской ЧПУ-зарезкой чаш',
    foundationSpec: 'Монолитная ж/б плита 250 мм или ленточно-плитный фундамент с гидроотсечкой'
  }
};

/* Массив из 8 типовых проектов с фото фасадов и геометрией планировок */
const PROJECTS = [
  {
    id: 'nh-094',
    code: 'NH-094',
    name: 'Онега 94',
    image: 'assets/img/nh-094.jpg',
    material: 'karkas',
    floors: 1,
    area: 94,
    footprint: '11,4 × 8,8 м',
    widthMm: '11 400',
    depthMm: '8 800',
    bedrooms: 2,
    baths: 1,
    terraceArea: 14,
    ceiling: '2,85 м',
    roofType: 'gable',
    roofPitch: '22°',
    ridgeHeight: '5,4 м',
    facadeFinish: 'Планкен лиственницы, фальцевая кровля',
    tiers: {
      box: { price: 5600000, months: '2,5 мес.' },
      warm: { price: 7400000, months: '4 мес.' },
      turnkey: { price: 9800000, months: '6 мес.' }
    },
    roomsFloor1: [
      { label: 'Кухня-гостиная', area: '34,2 м²', x: 34, y: 34, w: 128, h: 112, door: 'right' },
      { label: 'Спальня 1', area: '14,8 м²', x: 162, y: 34, w: 84, h: 66, door: 'bottom' },
      { label: 'Спальня 2', area: '13,4 м²', x: 246, y: 34, w: 80, h: 66, door: 'bottom' },
      { label: 'Санузел', area: '6,8 м²', x: 162, y: 100, w: 56, h: 46, door: 'top' },
      { label: 'Котельная', area: '5,4 м²', x: 218, y: 100, w: 50, h: 46, door: 'top' },
      { label: 'Прихожая', area: '7,4 м²', x: 268, y: 100, w: 58, h: 46, door: 'left' }
    ],
    terrace: { x: 34, y: 146, w: 128, h: 32, label: 'Терраса 14 м²' }
  },
  {
    id: 'nh-118',
    code: 'NH-118',
    name: 'Ладога 118',
    image: 'assets/img/nh-118.jpg',
    material: 'gazobeton',
    floors: 1,
    area: 118,
    footprint: '13,2 × 9,6 м',
    widthMm: '13 200',
    depthMm: '9 600',
    bedrooms: 3,
    baths: 2,
    terraceArea: 16,
    ceiling: '3,0 м',
    roofType: 'asym',
    roofPitch: '16°',
    ridgeHeight: '5,2 м',
    facadeFinish: 'Минеральная штукатурка + вставки планкена',
    tiers: {
      box: { price: 7200000, months: '3,5 мес.' },
      warm: { price: 9500000, months: '5 мес.' },
      turnkey: { price: 12900000, months: '7,5 мес.' }
    },
    roomsFloor1: [
      { label: 'Гостиная-кухня', area: '38,6 м²', x: 34, y: 34, w: 136, h: 114, door: 'right' },
      { label: 'Мастер-спальня', area: '16,4 м²', x: 170, y: 34, w: 80, h: 64, door: 'bottom' },
      { label: 'Спальня 2', area: '12,8 м²', x: 250, y: 34, w: 76, h: 56, door: 'left' },
      { label: 'Спальня 3', area: '12,6 м²', x: 250, y: 90, w: 76, h: 58, door: 'left' },
      { label: 'С/У + Котельная', area: '11,2 м²', x: 170, y: 98, w: 80, h: 50, door: 'top' }
    ],
    terrace: { x: 34, y: 148, w: 152, h: 30, label: 'Крытая терраса 16 м²' }
  },
  {
    id: 'nh-136',
    code: 'NH-136',
    name: 'Вуокса 136',
    image: 'assets/img/nh-136.jpg',
    material: 'brus',
    floors: 1,
    area: 136,
    footprint: '14,0 × 10,4 м',
    widthMm: '14 000',
    depthMm: '10 400',
    bedrooms: 3,
    baths: 2,
    terraceArea: 22,
    ceiling: '3,2 м',
    roofType: 'gable',
    roofPitch: '24°',
    ridgeHeight: '5,9 м',
    facadeFinish: 'Клеёный брус с лессирующей защитой',
    tiers: {
      box: { price: 9400000, months: '3 мес.' },
      warm: { price: 12100000, months: '4,5 мес.' },
      turnkey: { price: 15600000, months: '7 мес.' }
    },
    roomsFloor1: [
      { label: 'Зал со вторым светом', area: '42,5 м²', x: 34, y: 34, w: 146, h: 112, door: 'right' },
      { label: 'Спальня 1', area: '16,8 м²', x: 180, y: 34, w: 76, h: 62, door: 'bottom' },
      { label: 'Спальня 2', area: '14,2 м²', x: 256, y: 34, w: 70, h: 62, door: 'left' },
      { label: 'Спальня 3', area: '13,6 м²', x: 256, y: 96, w: 70, h: 50, door: 'left' },
      { label: 'Сауна и С/У', area: '14,5 м²', x: 180, y: 96, w: 76, h: 50, door: 'top' }
    ],
    terrace: { x: 34, y: 146, w: 196, h: 32, label: 'Терраса под вылетом 22 м²' }
  },
  {
    id: 'nh-148',
    code: 'NH-148',
    name: 'Сайма 148',
    image: 'assets/img/nh-148.jpg',
    material: 'karkas',
    floors: 2,
    area: 148,
    footprint: '10,2 × 8,6 м',
    widthMm: '10 200',
    depthMm: '8 600',
    bedrooms: 4,
    baths: 2,
    terraceArea: 14,
    ceiling: '2,80 м',
    roofType: 'barn',
    roofPitch: '32°',
    ridgeHeight: '7,6 м',
    facadeFinish: 'Кликфальц графит + термососна',
    tiers: {
      box: { price: 7900000, months: '3 мес.' },
      warm: { price: 10400000, months: '4,5 мес.' },
      turnkey: { price: 13800000, months: '7 мес.' }
    },
    roomsFloor1: [
      { label: 'Кухня-столовая', area: '36,4 м²', x: 46, y: 34, w: 144, h: 112, door: 'right' },
      { label: 'Гостевая спальня', area: '13,2 м²', x: 190, y: 34, w: 124, h: 60, door: 'bottom' },
      { label: 'Холл и лестница', area: '12,4 м²', x: 190, y: 94, w: 66, h: 52, door: 'top' },
      { label: 'Котельная и С/У', area: '12,0 м²', x: 256, y: 94, w: 58, h: 52, door: 'left' }
    ],
    roomsFloor2: [
      { label: 'Мастер-спальня', area: '19,4 м²', x: 46, y: 34, w: 112, h: 66, door: 'bottom' },
      { label: 'Детская 1', area: '14,8 м²', x: 158, y: 34, w: 78, h: 66, door: 'bottom' },
      { label: 'Детская 2', area: '14,6 м²', x: 236, y: 34, w: 78, h: 66, door: 'bottom' },
      { label: 'Гардероб и холл', area: '15,2 м²', x: 46, y: 100, w: 168, h: 46, door: 'top' },
      { label: 'Ванная 2 эт.', area: '10,0 м²', x: 214, y: 100, w: 100, h: 46, door: 'left' }
    ],
    terrace: { x: 46, y: 146, w: 144, h: 30, label: 'Терраса 14 м²' }
  },
  {
    id: 'nh-164',
    code: 'NH-164',
    name: 'Ильмень 164',
    image: 'assets/img/nh-164.jpg',
    material: 'gazobeton',
    floors: 1,
    area: 164,
    footprint: '16,2 × 11,0 м',
    widthMm: '16 200',
    depthMm: '11 000',
    bedrooms: 3,
    baths: 2,
    terraceArea: 24,
    ceiling: '3,1 м',
    roofType: 'flat',
    roofPitch: '3°',
    ridgeHeight: '4,2 м',
    facadeFinish: 'Песочная штукатурка + ригельный клинкер',
    tiers: {
      box: { price: 9800000, months: '4 мес.' },
      warm: { price: 12800000, months: '6 мес.' },
      turnkey: { price: 17200000, months: '8,5 мес.' }
    },
    roomsFloor1: [
      { label: 'Гостиная-кухня', area: '49,0 м²', x: 34, y: 34, w: 136, h: 112, door: 'right' },
      { label: 'Кабинет', area: '13,5 м²', x: 170, y: 34, w: 74, h: 52, door: 'bottom' },
      { label: 'Мастер-блок', area: '22,4 м²', x: 244, y: 34, w: 82, h: 64, door: 'left' },
      { label: 'Спальня 2', area: '15,1 м²', x: 244, y: 98, w: 82, h: 48, door: 'left' },
      { label: 'Спальня 3 + С/У', area: '27,8 м²', x: 170, y: 86, w: 74, h: 60, door: 'top' }
    ],
    terrace: { x: 34, y: 146, w: 204, h: 32, label: 'Угловая терраса 24 м²' }
  },
  {
    id: 'nh-186',
    code: 'NH-186',
    name: 'Валдай 186',
    image: 'assets/img/nh-186.jpg',
    material: 'gazobeton',
    floors: 2,
    area: 186,
    footprint: '11,6 × 9,8 м',
    widthMm: '11 600',
    depthMm: '9 800',
    bedrooms: 4,
    baths: 3,
    terraceArea: 18,
    ceiling: '3,0 м',
    roofType: 'hip',
    roofPitch: '20°',
    ridgeHeight: '8,1 м',
    facadeFinish: 'Ригельный кирпич 1 эт. + штукатурка 2 эт.',
    tiers: {
      box: { price: 10900000, months: '4,5 мес.' },
      warm: { price: 14300000, months: '6,5 мес.' },
      turnkey: { price: 19400000, months: '9,5 мес.' }
    },
    roomsFloor1: [
      { label: 'Гостиная и кухня', area: '46,2 м²', x: 40, y: 34, w: 152, h: 112, door: 'right' },
      { label: 'Гостевая комната', area: '15,4 м²', x: 192, y: 34, w: 128, h: 56, door: 'bottom' },
      { label: 'Холл и лестница', area: '17,2 м²', x: 192, y: 90, w: 72, h: 56, door: 'top' },
      { label: 'Котельная / С/У', area: '14,2 м²', x: 264, y: 90, w: 56, h: 56, door: 'left' }
    ],
    roomsFloor2: [
      { label: 'Мастер-спальня', area: '22,8 м²', x: 40, y: 34, w: 116, h: 66, door: 'bottom' },
      { label: 'Спальня 2', area: '16,5 м²', x: 156, y: 34, w: 82, h: 66, door: 'bottom' },
      { label: 'Спальня 3', area: '16,2 м²', x: 238, y: 34, w: 82, h: 66, door: 'bottom' },
      { label: 'Холл 2 эт.', area: '15,5 м²', x: 40, y: 100, w: 162, h: 46, door: 'top' },
      { label: 'Две ванные', area: '16,0 м²', x: 202, y: 100, w: 118, h: 46, door: 'left' }
    ],
    terrace: { x: 40, y: 146, w: 152, h: 30, label: 'Терраса 18 м²' }
  },
  {
    id: 'nh-204',
    code: 'NH-204',
    name: 'Карелия 204',
    image: 'assets/img/nh-204.jpg',
    material: 'brus',
    floors: 2,
    area: 204,
    footprint: '12,8 × 10,6 м',
    widthMm: '12 800',
    depthMm: '10 600',
    bedrooms: 4,
    baths: 3,
    terraceArea: 26,
    ceiling: '3,0 м',
    roofType: 'gable',
    roofPitch: '26°',
    ridgeHeight: '8,4 м',
    facadeFinish: 'Массив клеёного бруса с широкими свесами',
    tiers: {
      box: { price: 13600000, months: '4 мес.' },
      warm: { price: 17400000, months: '6 мес.' },
      turnkey: { price: 22800000, months: '9 мес.' }
    },
    roomsFloor1: [
      { label: 'Каминный зал', area: '48,8 м²', x: 38, y: 34, w: 154, h: 112, door: 'right' },
      { label: 'Спальня 1 эт.', area: '16,2 м²', x: 192, y: 34, w: 130, h: 56, door: 'bottom' },
      { label: 'Парная и душевая', area: '16,4 м²', x: 192, y: 90, w: 72, h: 56, door: 'top' },
      { label: 'Топочная и тамбур', area: '18,6 м²', x: 264, y: 90, w: 58, h: 56, door: 'left' }
    ],
    roomsFloor2: [
      { label: 'Главная спальня', area: '24,6 м²', x: 38, y: 34, w: 120, h: 66, door: 'bottom' },
      { label: 'Спальня 2', area: '17,4 м²', x: 158, y: 34, w: 82, h: 66, door: 'bottom' },
      { label: 'Спальня 3', area: '17,0 м²', x: 240, y: 34, w: 82, h: 66, door: 'bottom' },
      { label: 'Галерея 2 света', area: '24,0 м²', x: 38, y: 100, w: 168, h: 46, door: 'top' },
      { label: 'Ванная + прачечная', area: '21,0 м²', x: 206, y: 100, w: 116, h: 46, door: 'left' }
    ],
    terrace: { x: 38, y: 146, w: 204, h: 32, label: 'Терраса с навесом 26 м²' }
  },
  {
    id: 'nh-232',
    code: 'NH-232',
    name: 'Селигер 232',
    image: 'assets/img/nh-232.jpg',
    material: 'gazobeton',
    floors: 2,
    area: 232,
    footprint: '14,6 × 10,8 м',
    widthMm: '14 600',
    depthMm: '10 800',
    bedrooms: 5,
    baths: 3,
    terraceArea: 28,
    ceiling: '3,1 м',
    roofType: 'flat',
    roofPitch: '3°',
    ridgeHeight: '7,4 м',
    facadeFinish: 'Штукатурка известняк + ламели термоясеня',
    tiers: {
      box: { price: 13900000, months: '5 мес.' },
      warm: { price: 18200000, months: '7 мес.' },
      turnkey: { price: 24600000, months: '10,5 мес.' }
    },
    roomsFloor1: [
      { label: 'Кухня-гостиная', area: '56,4 м²', x: 34, y: 34, w: 148, h: 112, door: 'right' },
      { label: 'Кабинет / гостевая', area: '16,8 м²', x: 182, y: 34, w: 72, h: 62, door: 'bottom' },
      { label: 'Крытый навес 2 авто', area: '36,0 м²', x: 254, y: 34, w: 72, h: 112, door: 'left' },
      { label: 'Холл и котельная', area: '25,8 м²', x: 182, y: 96, w: 72, h: 50, door: 'top' }
    ],
    roomsFloor2: [
      { label: 'Мастер-сьют', area: '28,4 м²', x: 34, y: 34, w: 122, h: 66, door: 'bottom' },
      { label: 'Спальня 2', area: '17,6 м²', x: 156, y: 34, w: 84, h: 66, door: 'bottom' },
      { label: 'Спальня 3', area: '17,2 м²', x: 240, y: 34, w: 86, h: 66, door: 'bottom' },
      { label: 'Спальня 4 + холл', area: '29,8 м²', x: 34, y: 100, w: 178, h: 46, door: 'top' },
      { label: 'Две ванные комнаты', area: '20,0 м²', x: 212, y: 100, w: 114, h: 46, door: 'left' }
    ],
    terrace: { x: 34, y: 146, w: 224, h: 32, label: 'Терраса 28 м²' }
  }
];

/* Данные по стеновым узлам для интерактивного переключения */
const WALL_SYSTEMS = {
  gazobeton: {
    title: 'Газобетон D400 толщиной 400 мм без дополнительного утепления',
    summary: 'Однородная минеральная стена с высокими теплоаккумулирующими свойствами, замкнутыми монолитными поясами под перекрытиями и паропроницаемой фасадной штукатуркой.',
    rValue: '3,68 м²·°C/Вт',
    thickness: '425 мм (с отделкой)',
    foundation: 'Монолитная ж/б плита 250 мм',
    serviceLife: 'От 75 лет',
    layers: [
      'Силиконовая фасадная штукатурка с армирующей сеткой — 15 мм',
      'Автоклавный газобетон D400 B2.5 на тонкошовном клее — 400 мм',
      'Выравнивающая гипсовая или цементно-известковая штукатурка — 10 мм'
    ],
    diagramLayers: [
      { label: 'Фасад 15 мм', width: 24, fill: '#EAE4D7' },
      { label: 'Газобетон D400 · 400 мм', innerLabel: 'D400 · 400 мм', width: 204, fill: '#E4EDE8' },
      { label: 'Штукатурка 10 мм', width: 20, fill: '#F8ECE6' }
    ]
  },
  karkas: {
    title: 'Сухой строганый каркас 195 мм с перекрёстным утеплением 50 мм',
    summary: 'Лёгкая энергоэффективная конструкция с минимальными сроками монтажа и отсутствием мокрых процессов. Все мостики холода перекрываются наружной ветрозащитной плитой или контрутеплением.',
    rValue: '5,12 м²·°C/Вт',
    thickness: '295 мм (с вентзазором)',
    foundation: 'Утеплённая ж/б плита / свайный ростверк',
    serviceLife: 'От 50 лет',
    layers: [
      'Вентилируемый фасад (планкен лиственницы или фиброцемент) — 22 мм',
      'Ветрозащитная плита МДВП 25 мм + контробрешётка 30 мм',
      'Несущий каркас 195×45 мм с базальтовой плитой 200 мм',
      'Пароизоляция с проклейкой швов + перекрёстное утепление 50 мм + ГКЛ 12,5 мм'
    ],
    diagramLayers: [
      { label: 'Фасад + вентзазор', width: 34, fill: '#DFCBB9' },
      { label: 'МДВП 25 мм', width: 26, fill: '#D0DFD7' },
      { label: 'Каркас + вата 195 мм', innerLabel: '195 мм', width: 124, fill: '#E4EDE8' },
      { label: 'Контрслой 50 + ГКЛ', width: 48, fill: '#F8ECE6' }
    ]
  },
  brus: {
    title: 'Клеёный профилированный брус сечением 220×185 мм',
    summary: 'Заводская калиброванная древесина камерной сушки 10–12% влажности с беззазорным гребёнчатым профилем, стяжками на шпильках и минимальной усадкой до 1%.',
    rValue: '2,45 м²·°C/Вт (дерево + кровля 250 мм)',
    thickness: '220 мм (массив клеёный)',
    foundation: 'Монолитная ж/б плита 250 мм',
    serviceLife: 'От 70 лет',
    layers: [
      'Двухслойная лессирующая защита фасада на водно-масляной основе',
      'Ламели отборной сосны/ели склеенные на конструкционном клее PUR — 220 мм',
      'Межвенцовое уплотнение ПСУЛ и утепление угловых чаш холофайбером',
      'Шлифовка внутренней поверхности стен и покрытие интерьерным воском'
    ],
    diagramLayers: [
      { label: 'Масло/защита', width: 18, fill: '#E2C3B2' },
      { label: 'Клеёный брус · 220 мм (6 ламелей)', innerLabel: 'Брус · 220 мм', width: 194, fill: '#EFE4D0' },
      { label: 'Воск внутри', width: 18, fill: '#F8ECE6' }
    ]
  }
};

/* Состояние приложения */
const state = {
  globalTier: 'warm',
  cardTiers: {},
  cardMediaView: {},
  filters: {
    material: 'all',
    floors: 'all',
    area: 'all',
    budgetM: 25
  },
  sortBy: 'series',
  activeWallTab: 'gazobeton',
  activeModalProjectId: null,
  activeModalTab: 'photo',
  quickProjectId: 'nh-118',
  quickTier: 'warm',
  quickCustomArea: 150,
  quickCustomMaterial: 'gazobeton'
};

PROJECTS.forEach((p) => {
  state.cardTiers[p.id] = 'warm';
  state.cardMediaView[p.id] = 'photo';
});

/* Утилиты форматирования и экранирования */
function formatRub(amount) {
  return `${Math.round(amount).toLocaleString('ru-RU')} ₽`;
}

function formatBedrooms(count) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} спальня`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} спальни`;
  return `${count} спален`;
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getTierData(project, tierId) {
  return project.tiers[tierId] || project.tiers.warm;
}

/* Рисует оконный проём и дверную дугу для архитектурной детализации */
function renderDoorArc(room) {
  const r = 10;
  if (room.door === 'right') {
    const x = room.x + room.w;
    const y = room.y + Math.min(26, room.h * 0.4);
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + r}" stroke="#FAF6ED" stroke-width="2.2"/>
            <line x1="${x}" y1="${y}" x2="${x - r}" y2="${y}" stroke="#B85D3B" stroke-width="1"/>
            <path d="M ${x - r} ${y} A ${r} ${r} 0 0 0 ${x} ${y + r}" fill="none" stroke="#B85D3B" stroke-width="0.8" stroke-dasharray="2 1.5"/>`;
  }
  if (room.door === 'left') {
    const x = room.x;
    const y = room.y + Math.min(22, room.h * 0.35);
    return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + r}" stroke="#FAF6ED" stroke-width="2.2"/>
            <line x1="${x}" y1="${y}" x2="${x + r}" y2="${y}" stroke="#B85D3B" stroke-width="1"/>
            <path d="M ${x + r} ${y} A ${r} ${r} 0 0 1 ${x} ${y + r}" fill="none" stroke="#B85D3B" stroke-width="0.8" stroke-dasharray="2 1.5"/>`;
  }
  if (room.door === 'top') {
    const x = room.x + Math.min(18, room.w * 0.25);
    const y = room.y;
    return `<line x1="${x}" y1="${y}" x2="${x + r}" y2="${y}" stroke="#FAF6ED" stroke-width="2.2"/>
            <line x1="${x}" y1="${y}" x2="${x}" y2="${y + r}" stroke="#B85D3B" stroke-width="1"/>
            <path d="M ${x} ${y + r} A ${r} ${r} 0 0 0 ${x + r} ${y}" fill="none" stroke="#B85D3B" stroke-width="0.8" stroke-dasharray="2 1.5"/>`;
  }
  const x = room.x + Math.min(18, room.w * 0.25);
  const y = room.y + room.h;
  return `<line x1="${x}" y1="${y}" x2="${x + r}" y2="${y}" stroke="#FAF6ED" stroke-width="2.2"/>
          <line x1="${x}" y1="${y}" x2="${x}" y2="${y - r}" stroke="#B85D3B" stroke-width="1"/>
          <path d="M ${x} ${y - r} A ${r} ${r} 0 0 1 ${x + r} ${y}" fill="none" stroke="#B85D3B" stroke-width="0.8" stroke-dasharray="2 1.5"/>`;
}

function renderFacadePath(roofType, w, h) {
  if (roofType === 'flat') {
    return `<rect x="4" y="${h * 0.36}" width="${w - 8}" height="${h * 0.56}" fill="none" stroke="#1F3D33" stroke-width="1.4"/>
            <line x1="2" y1="${h * 0.36}" x2="${w - 2}" y2="${h * 0.36}" stroke="#B85D3B" stroke-width="1.9"/>`;
  }
  if (roofType === 'asym') {
    return `<polygon points="3,${h * 0.44} ${w * 0.62},${h * 0.14} ${w - 3},${h * 0.48} ${w - 7},${h * 0.48} ${w - 7},${h * 0.9} 7,${h * 0.9} 7,${h * 0.44}" fill="none" stroke="#1F3D33" stroke-width="1.35"/>`;
  }
  if (roofType === 'barn') {
    return `<polygon points="5,${h * 0.46} ${w * 0.5},${h * 0.1} ${w - 5},${h * 0.46} ${w - 5},${h * 0.9} 5,${h * 0.9}" fill="none" stroke="#1F3D33" stroke-width="1.35"/>`;
  }
  if (roofType === 'hip') {
    return `<polygon points="3,${h * 0.46} ${w * 0.25},${h * 0.18} ${w * 0.75},${h * 0.18} ${w - 3},${h * 0.46} ${w - 7},${h * 0.46} ${w - 7},${h * 0.9} 7,${h * 0.9} 7,${h * 0.46}" fill="none" stroke="#1F3D33" stroke-width="1.35"/>`;
  }
  return `<polygon points="3,${h * 0.46} ${w * 0.5},${h * 0.16} ${w - 3},${h * 0.46} ${w - 7},${h * 0.46} ${w - 7},${h * 0.9} 7,${h * 0.9} 7,${h * 0.46}" fill="none" stroke="#1F3D33" stroke-width="1.35"/>`;
}

/* Разбивает подпись помещения на строки с автоподбором кегля под ширину комнаты */
function renderRoomLabelMarkup(r, large) {
  const availW = Math.max(28, r.w - 10);
  let fontSize = large ? 8.8 : 7.3;
  const words = r.label.split(' ');
  const lines = [];
  let currentLine = '';

  words.forEach((word) => {
    const candidate = currentLine ? `${currentLine} ${word}` : word;
    if (candidate.length * fontSize * 0.60 <= availW || !currentLine) {
      currentLine = candidate;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  });
  if (currentLine) lines.push(currentLine);

  const maxLineChars = Math.max(...lines.map((line) => line.length));
  if (maxLineChars * fontSize * 0.62 > availW) {
    fontSize = Math.max(6.0, Number((availW / (maxLineChars * 0.62)).toFixed(2)));
  }

  const areaSize = Math.min(large ? 8.3 : 6.9, Number((fontSize * 0.94).toFixed(2)));
  const lineStep = fontSize + 2;
  const totalLines = lines.length + 1;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const startY = cy - ((totalLines - 1) * lineStep) / 2;

  const textLines = lines
    .map(
      (line, idx) =>
        `<text x="${cx}" y="${(startY + idx * lineStep).toFixed(1)}" text-anchor="middle" dominant-baseline="central" font-family="Inter, sans-serif" font-size="${fontSize}" font-weight="600" fill="#1C1F1D">${escapeHtml(line)}</text>`
    )
    .join('');

  const areaY = (startY + lines.length * lineStep).toFixed(1);
  return `${textLines}<text x="${cx}" y="${areaY}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="${areaSize}" font-weight="600" fill="#1F3D33">${escapeHtml(r.area)}</text>`;
}

/* Генератор точного архитектурного SVG-чертежа на кремово-бумажном фоне #FAF6ED (16:9) */
function renderPlanSvg(project, mode = 'floor1', large = false) {
  const uid = `${project.id}-${mode}-${large ? 'lg' : 'sm'}`;
  if (mode === 'facade') {
    return renderFullFacadeSvg(project, uid);
  }

  const rooms = mode === 'floor2' && project.roomsFloor2 ? project.roomsFloor2 : project.roomsFloor1;
  const floorLabel = mode === 'floor2' ? '2 ЭТАЖ' : '1 ЭТАЖ';
  const showTerrace = mode === 'floor1' && project.terrace;

  const minX = Math.min(...rooms.map((r) => r.x));
  const minY = Math.min(...rooms.map((r) => r.y));
  const maxX = Math.max(...rooms.map((r) => r.x + r.w));
  const maxY = Math.max(...rooms.map((r) => r.y + r.h));

  const roomsMarkup = rooms
    .map((r) => {
      const labelMarkup = renderRoomLabelMarkup(r, large);

      // Оконные проёмы на верхнем/боковом периметре
      const topWindow = r.y === minY && r.w >= 48
        ? `<rect x="${r.x + r.w * 0.3}" y="${r.y - 1.6}" width="${Math.min(26, r.w * 0.4)}" height="3.2" fill="#E4EDE8" stroke="#1F3D33" stroke-width="0.9"/>`
        : '';
      const bottomWindow = r.y + r.h === maxY && r.w >= 70
        ? `<rect x="${r.x + r.w * 0.28}" y="${r.y + r.h - 1.6}" width="${Math.min(32, r.w * 0.42)}" height="3.2" fill="#E4EDE8" stroke="#1F3D33" stroke-width="0.9"/>`
        : '';

      return `
        <g>
          <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="#FFFFFF" stroke="#5E6560" stroke-width="1.15"/>
          ${renderDoorArc(r)}
          ${topWindow}
          ${bottomWindow}
          ${labelMarkup}
        </g>
      `;
    })
    .join('');

  const terraceMarkup = showTerrace
    ? `
      <g>
        <rect x="${project.terrace.x}" y="${project.terrace.y}" width="${project.terrace.w}" height="${project.terrace.h}" fill="url(#hatch-${uid})" stroke="#707772" stroke-width="1" stroke-dasharray="3 2"/>
        <text x="${project.terrace.x + project.terrace.w / 2}" y="${project.terrace.y + project.terrace.h / 2 + 3}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="${large ? 8.8 : 7.5}" fill="#4B524D">${escapeHtml(project.terrace.label)}</text>
      </g>
    `
    : '';

  const stampMarkup = large
    ? `
      <!-- Технический штамп чертежа (только в модальном окне, ниже контура стен) -->
      <g class="plan-stamp" transform="translate(264, 155)">
        <rect x="0" y="0" width="88" height="38" fill="#FFFFFF" stroke="#C4BCAA" stroke-width="0.9"/>
        <g transform="translate(6, 4)">
          ${renderFacadePath(project.roofType, 32, 22)}
        </g>
        <text x="44" y="12.5" font-family="JetBrains Mono, monospace" font-size="7" font-weight="600" fill="#1F3D33">${escapeHtml(project.code)}</text>
        <text x="44" y="22.5" font-family="JetBrains Mono, monospace" font-size="6.8" fill="#B85D3B">${project.area} м²</text>
        <text x="44" y="32.5" font-family="JetBrains Mono, monospace" font-size="6.5" fill="#4B524D">${floorLabel}</text>
      </g>
    `
    : '';

  return `
    <svg viewBox="0 0 360 202" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Архитектурная планировка проекта ${escapeHtml(project.name)}">
      <defs>
        <pattern id="grid-fine-${uid}" width="6" height="6" patternUnits="userSpaceOnUse">
          <path d="M 6 0 L 0 0 0 6" fill="none" stroke="#EFE9DA" stroke-width="0.45"/>
        </pattern>
        <pattern id="grid-main-${uid}" width="30" height="30" patternUnits="userSpaceOnUse">
          <rect width="30" height="30" fill="url(#grid-fine-${uid})"/>
          <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#E2D9C5" stroke-width="0.8"/>
        </pattern>
        <pattern id="hatch-${uid}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="8" stroke="#D3C8B2" stroke-width="1.2"/>
        </pattern>
      </defs>

      <!-- Непрозрачный кремово-бумажный фон с миллиметровой сеткой -->
      <rect width="360" height="202" fill="#FAF6ED"/>
      <rect width="360" height="202" fill="url(#grid-main-${uid})"/>

      <!-- Координатные оси -->
      <g font-family="JetBrains Mono, monospace" font-size="8" fill="#707772">
        <circle cx="${minX}" cy="12" r="6" fill="#FFFFFF" stroke="#C4BCAA" stroke-width="0.9"/>
        <text x="${minX}" y="14.7" text-anchor="middle">1</text>
        <line x1="${minX}" y1="18" x2="${minX}" y2="${maxY + 8}" stroke="#D9D0BD" stroke-width="0.8" stroke-dasharray="3 3"/>

        <circle cx="${maxX}" cy="12" r="6" fill="#FFFFFF" stroke="#C4BCAA" stroke-width="0.9"/>
        <text x="${maxX}" y="14.7" text-anchor="middle">2</text>
        <line x1="${maxX}" y1="18" x2="${maxX}" y2="${maxY + 8}" stroke="#D9D0BD" stroke-width="0.8" stroke-dasharray="3 3"/>

        <circle cx="13" cy="${minY}" r="6" fill="#FFFFFF" stroke="#C4BCAA" stroke-width="0.9"/>
        <text x="13" y="${minY + 2.7}" text-anchor="middle">А</text>
        <circle cx="13" cy="${maxY}" r="6" fill="#FFFFFF" stroke="#C4BCAA" stroke-width="0.9"/>
        <text x="13" y="${maxY + 2.7}" text-anchor="middle">Б</text>
      </g>

      <!-- Размерные линии -->
      <g font-family="JetBrains Mono, monospace" font-size="8" font-weight="600" fill="#1F3D33">
        <line x1="${minX}" y1="23" x2="${maxX}" y2="23" stroke="#707772" stroke-width="0.9"/>
        <line x1="${minX}" y1="20" x2="${minX}" y2="26" stroke="#707772" stroke-width="0.9"/>
        <line x1="${maxX}" y1="20" x2="${maxX}" y2="26" stroke="#707772" stroke-width="0.9"/>
        <rect x="${(minX + maxX) / 2 - 22}" y="18" width="44" height="10" fill="#FAF6ED"/>
        <text x="${(minX + maxX) / 2}" y="25.5" text-anchor="middle">${escapeHtml(project.widthMm)}</text>

        <line x1="25" y1="${minY}" x2="25" y2="${maxY}" stroke="#707772" stroke-width="0.9"/>
        <line x1="22" y1="${minY}" x2="28" y2="${minY}" stroke="#707772" stroke-width="0.9"/>
        <line x1="22" y1="${maxY}" x2="28" y2="${maxY}" stroke="#707772" stroke-width="0.9"/>
        <rect x="20" y="${(minY + maxY) / 2 - 20}" width="10" height="40" fill="#FAF6ED"/>
        <text x="25" y="${(minY + maxY) / 2}" text-anchor="middle" dominant-baseline="central" transform="rotate(-90 25 ${(minY + maxY) / 2})">${escapeHtml(project.depthMm)}</text>
      </g>

      <!-- Контур здания, терраса и помещения -->
      ${terraceMarkup}
      ${roomsMarkup}
      <rect x="${minX}" y="${minY}" width="${maxX - minX}" height="${maxY - minY}" fill="none" stroke="#1C1F1D" stroke-width="2.4"/>

      ${stampMarkup}
    </svg>
  `;
}

function renderFullFacadeSvg(project, uid) {
  const isTwo = project.floors === 2;
  const wallTop = isTwo ? 74 : 96;
  const roofPeak = isTwo ? 36 : 56;
  const baseLine = 166;

  let roofMarkup = '';
  if (project.roofType === 'flat') {
    roofMarkup = `
      <rect x="58" y="${wallTop - 10}" width="244" height="10" fill="#EAE4D7" stroke="#1C1F1D" stroke-width="1.6"/>
      <rect x="64" y="${wallTop}" width="232" height="${baseLine - wallTop}" fill="#FFFFFF" stroke="#1C1F1D" stroke-width="1.8"/>
    `;
  } else if (project.roofType === 'asym') {
    roofMarkup = `
      <polygon points="50,${wallTop + 2} 214,${roofPeak} 310,${wallTop + 6} 296,${wallTop + 12} 296,${baseLine} 64,${baseLine} 64,${wallTop + 8}" fill="#FFFFFF" stroke="#1C1F1D" stroke-width="1.8"/>
      <polyline points="48,${wallTop + 4} 214,${roofPeak} 312,${wallTop + 8}" fill="none" stroke="#1F3D33" stroke-width="2.8"/>
    `;
  } else if (project.roofType === 'hip') {
    roofMarkup = `
      <polygon points="52,${wallTop} 118,${roofPeak} 242,${roofPeak} 308,${wallTop}" fill="#E4EDE8" stroke="#1C1F1D" stroke-width="1.6"/>
      <rect x="64" y="${wallTop}" width="232" height="${baseLine - wallTop}" fill="#FFFFFF" stroke="#1C1F1D" stroke-width="1.8"/>
    `;
  } else {
    roofMarkup = `
      <polygon points="50,${wallTop + 2} 180,${roofPeak} 310,${wallTop + 2} 296,${wallTop + 2} 296,${baseLine} 64,${baseLine} 64,${wallTop + 2}" fill="#FFFFFF" stroke="#1C1F1D" stroke-width="1.8"/>
      <polyline points="48,${wallTop + 4} 180,${roofPeak} 312,${wallTop + 4}" fill="none" stroke="#1F3D33" stroke-width="2.8"/>
    `;
  }

  const floor2Windows = isTwo
    ? `
      <rect x="86" y="${wallTop + 10}" width="44" height="24" fill="#E4EDE8" stroke="#1F3D33" stroke-width="1.2"/>
      <rect x="158" y="${wallTop + 10}" width="44" height="24" fill="#E4EDE8" stroke="#1F3D33" stroke-width="1.2"/>
      <rect x="230" y="${wallTop + 10}" width="44" height="24" fill="#E4EDE8" stroke="#1F3D33" stroke-width="1.2"/>
      <line x1="64" y1="${wallTop + 42}" x2="296" y2="${wallTop + 42}" stroke="#C4BCAA" stroke-width="0.9" stroke-dasharray="4 3"/>
    `
    : '';

  return `
    <svg viewBox="0 0 360 202" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Архитектурный фасад проекта ${escapeHtml(project.name)}">
      <defs>
        <pattern id="grid-${uid}" width="18" height="18" patternUnits="userSpaceOnUse">
          <path d="M 18 0 L 0 0 0 18" fill="none" stroke="#E8E0CE" stroke-width="0.7"/>
        </pattern>
      </defs>
      <rect width="360" height="202" fill="#FAF6ED"/>
      <rect width="360" height="202" fill="url(#grid-${uid})"/>

      <!-- Уровень грунта -->
      <line x1="24" y1="${baseLine}" x2="336" y2="${baseLine}" stroke="#1C1F1D" stroke-width="1.8"/>
      <line x1="60" y1="${baseLine + 4}" x2="300" y2="${baseLine + 4}" stroke="#707772" stroke-width="1" stroke-dasharray="4 2"/>

      ${roofMarkup}
      ${floor2Windows}

      <!-- Окна 1 этажа и входная группа -->
      <rect x="84" y="${baseLine - 46}" width="54" height="36" fill="#E4EDE8" stroke="#1F3D33" stroke-width="1.3"/>
      <line x1="111" y1="${baseLine - 46}" x2="111" y2="${baseLine - 10}" stroke="#1F3D33" stroke-width="0.9"/>
      <rect x="164" y="${baseLine - 46}" width="32" height="46" fill="#F8ECE6" stroke="#B85D3B" stroke-width="1.4"/>
      <rect x="218" y="${baseLine - 46}" width="58" height="36" fill="#E4EDE8" stroke="#1F3D33" stroke-width="1.3"/>
      <line x1="247" y1="${baseLine - 46}" x2="247" y2="${baseLine - 10}" stroke="#1F3D33" stroke-width="0.9"/>

      <!-- Высотные отметки -->
      <g font-family="JetBrains Mono, monospace" font-size="8" fill="#1F3D33">
        <line x1="34" y1="${roofPeak}" x2="34" y2="${baseLine}" stroke="#707772" stroke-width="0.9"/>
        <line x1="30" y1="${roofPeak}" x2="38" y2="${roofPeak}" stroke="#707772" stroke-width="0.9"/>
        <line x1="30" y1="${baseLine}" x2="38" y2="${baseLine}" stroke="#707772" stroke-width="0.9"/>
        <text x="27" y="${(roofPeak + baseLine) / 2}" text-anchor="middle" transform="rotate(-90 27 ${(roofPeak + baseLine) / 2})">Конёк ${escapeHtml(project.ridgeHeight)}</text>

        <text x="180" y="186" text-anchor="middle">ГЛАВНЫЙ ФАСАД · УКЛОН КРОВЛИ ${escapeHtml(project.roofPitch)} · ПОТОЛОК ${escapeHtml(project.ceiling)}</text>
      </g>
    </svg>
  `;
}

/* Генератор состава 4 этапов комплектации для выбранного проекта и контура */
function getProjectStages(project, tierId) {
  const mat = MATERIALS[project.material];
  const isWarmOrHigher = tierId === 'warm' || tierId === 'turnkey';
  const isTurnkey = tierId === 'turnkey';

  return [
    {
      code: 'Этап 01',
      title: 'Фундамент и нулевой цикл',
      statusType: 'included',
      statusText: 'Входит полностью',
      desc: `${mat.foundationSpec}. В комплектации «${TIERS[tierId].label}» выполняется вынос осей, песчано-щебёночная трамбовка и устройство закладных под коммуникации.`
    },
    {
      code: 'Этап 02',
      title: 'Стеновой комплект и перекрытия',
      statusType: 'included',
      statusText: 'Входит полностью',
      desc: `${mat.wallSpec}. Для ${project.floors === 2 ? 'двухэтажного контура' : 'одноэтажного контура'} монтируются силовые перекрытия, межкомнатные несущие перегородки и ветровые связи.`
    },
    {
      code: 'Этап 03',
      title: 'Кровля, остекление и фасад',
      statusType: isWarmOrHigher ? 'included' : 'prep',
      statusText: isWarmOrHigher ? 'Входит полностью' : 'Кровля и стропила',
      desc: isWarmOrHigher
        ? `Стропильная система с кровлей (уклон ${project.roofPitch}), водосток, энергосберегающие окна ПВХ 70–82 мм, входная дверь с терморазрывом и чистовая фасадная отделка.`
        : `Монтаж стропильной системы, мембраны и кровельного покрытия (уклон ${project.roofPitch}). Монтаж оконных блоков, входной двери и фасадной отделки относится к контуру «Тёплый контур».`
    },
    {
      code: 'Этап 04',
      title: 'Инженерные системы и внутренний контур',
      statusType: isTurnkey ? 'included' : isWarmOrHigher ? 'prep' : 'excluded',
      statusText: isTurnkey ? 'Входит полностью' : isWarmOrHigher ? 'Теплоизоляция контура' : 'В контуре «Под ключ»',
      desc: isTurnkey
        ? 'Скрытая разводка электрики с распределительным щитом, ХВС/ГВС, котельная с коллекторным узлом, водяной тёплый пол, вентиляция и финишная подготовка стен и полов.'
        : isWarmOrHigher
          ? 'Утепление перекрытий 250 мм, замкнутый пароизоляционный контур и черновые полы. Полная разводка котельной, воды, электрики и предчистовая отделка выполняются в контуре «Под ключ».'
          : 'На уровне «Коробка и кровля» закладываются только вводные гильзы под фундаментом для последующего подключения инженерных систем.'
    }
  ];
}

/* Фильтрация и сортировка */
function matchesArea(area, areaFilter) {
  if (areaFilter === 'small') return area < 125;
  if (areaFilter === 'medium') return area >= 125 && area <= 180;
  if (areaFilter === 'large') return area > 180;
  return true;
}

function getFilteredProjects() {
  const maxBudget = state.filters.budgetM * 1000000;

  const list = PROJECTS.filter((p) => {
    if (state.filters.material !== 'all' && p.material !== state.filters.material) return false;
    if (state.filters.floors !== 'all' && String(p.floors) !== state.filters.floors) return false;
    if (!matchesArea(p.area, state.filters.area)) return false;

    const currentTier = state.cardTiers[p.id] || state.globalTier;
    const price = getTierData(p, currentTier).price;
    if (price > maxBudget) return false;
    return true;
  });

  const sorted = [...list];
  if (state.sortBy === 'price-asc') {
    sorted.sort((a, b) => getTierData(a, state.cardTiers[a.id]).price - getTierData(b, state.cardTiers[b.id]).price);
  } else if (state.sortBy === 'price-desc') {
    sorted.sort((a, b) => getTierData(b, state.cardTiers[b.id]).price - getTierData(a, state.cardTiers[a.id]).price);
  } else {
    sorted.sort((a, b) => a.area - b.area);
  }

  return sorted;
}

function countActiveFilters() {
  let count = 0;
  if (state.filters.material !== 'all') count += 1;
  if (state.filters.floors !== 'all') count += 1;
  if (state.filters.area !== 'all') count += 1;
  if (state.filters.budgetM < 25) count += 1;
  return count;
}

function renderFilterStatus(visibleCount) {
  const countEl = document.getElementById('results-count');
  const tagsEl = document.getElementById('active-tags');
  const resetBtn = document.getElementById('reset-filters-btn');
  const badgeEl = document.getElementById('header-filter-badge');

  countEl.textContent = `Показано проектов: ${visibleCount} из ${PROJECTS.length}`;

  const tags = [];
  if (state.filters.material !== 'all') {
    tags.push(MATERIALS[state.filters.material].label);
  }
  if (state.filters.floors !== 'all') {
    tags.push(state.filters.floors === '1' ? '1 этаж' : '2 этажа');
  }
  if (state.filters.area !== 'all') {
    const areaLabels = { small: 'До 125 м²', medium: '125–180 м²', large: 'От 180 м²' };
    tags.push(areaLabels[state.filters.area]);
  }
  if (state.filters.budgetM < 25) {
    tags.push(`до ${state.filters.budgetM.toString().replace('.', ',')} млн ₽`);
  }

  tagsEl.innerHTML = tags.map((t) => `<span class="filter-tag">${escapeHtml(t)}</span>`).join('');

  const activeCount = countActiveFilters();
  resetBtn.hidden = activeCount === 0;
  if (badgeEl) {
    badgeEl.hidden = activeCount === 0;
    badgeEl.textContent = String(activeCount);
  }
}

/* Рендер каталога карточек с фото фасада и чертежом */
function renderCatalog() {
  const grid = document.getElementById('catalog-grid');
  const emptyState = document.getElementById('empty-state');
  const filtered = getFilteredProjects();

  renderFilterStatus(filtered.length);

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyState.hidden = false;
    return;
  }

  emptyState.hidden = true;
  grid.innerHTML = filtered
    .map((p) => {
      const mat = MATERIALS[p.material];
      const activeTier = state.cardTiers[p.id] || state.globalTier;
      const tierInfo = getTierData(p, activeTier);
      const sqmPrice = Math.round(tierInfo.price / p.area);
      const isPlan = state.cardMediaView[p.id] === 'plan';

      return `
        <article class="project-card" data-project-id="${p.id}">
          <div class="card-media${isPlan ? ' is-plan-view' : ''}">
            <button
              type="button"
              class="card-media-trigger"
              data-open-project="${p.id}"
              aria-label="Открыть проект «${escapeHtml(p.name)}» — фото фасада, планировку и смету"
            >
              <div class="card-photo-layer">
                <img
                  src="${escapeHtml(p.image)}"
                  alt="Фасад дома «${escapeHtml(p.name)}» (${escapeHtml(mat.label)}, ${p.floors} эт.)"
                  loading="eager"
                  decoding="async"
                >
              </div>
              <div class="card-plan-layer">
                ${renderPlanSvg(p, 'floor1', false)}
              </div>
            </button>

            <span class="card-material-pill">${escapeHtml(mat.label)}</span>

            <div class="card-view-switch" role="group" aria-label="Вид карточки проекта ${escapeHtml(p.name)}">
              <button
                type="button"
                class="card-view-btn${!isPlan ? ' is-active' : ''}"
                data-media-toggle="photo"
                data-project-id="${p.id}"
                aria-pressed="${!isPlan}"
              >Фото</button>
              <button
                type="button"
                class="card-view-btn${isPlan ? ' is-active' : ''}"
                data-media-toggle="plan"
                data-project-id="${p.id}"
                aria-pressed="${isPlan}"
              >План</button>
            </div>
          </div>

          <div class="card-body">
            <div class="card-head">
              <h3 class="card-title">
                <button type="button" class="card-title-link" data-open-project="${p.id}">${escapeHtml(p.name)}</button>
              </h3>
              <p class="card-params">${p.area} м² · ${formatBedrooms(p.bedrooms)} · ${p.floors === 1 ? '1 этаж' : '2 этажа'}</p>
            </div>

            <div class="card-tier-switch" role="group" aria-label="Комплектация проекта ${escapeHtml(p.name)}">
              ${['box', 'warm', 'turnkey']
                .map((tid) => {
                  const isActive = activeTier === tid;
                  return `<button type="button" class="card-tier-btn${isActive ? ' is-active' : ''}" data-card-tier="${tid}" data-project-id="${p.id}" aria-pressed="${isActive}">${escapeHtml(TIERS[tid].label)}</button>`;
                })
                .join('')}
            </div>

            <div class="card-pricing">
              <div class="card-price-block">
                <span class="card-price-label" data-role="card-tier-label">Комплектация «${escapeHtml(TIERS[activeTier].label)}»</span>
                <div class="card-price" data-role="card-price">${formatRub(tierInfo.price)}</div>
              </div>
              <div class="card-term-block">
                <span class="card-term-text">Срок <strong data-role="card-term">${escapeHtml(tierInfo.months)}</strong></span>
                <span class="card-sqm" data-role="card-sqm">${formatRub(sqmPrice)} / м²</span>
              </div>
            </div>

            <div class="card-footer">
              <button type="button" class="btn btn-outline btn-block" data-open-project="${p.id}">Планировка и смета</button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

/* Точечное переключение Фото / План в одной карточке */
function toggleCardMediaView(projectId, mode) {
  state.cardMediaView[projectId] = mode;
  const card = document.querySelector(`.project-card[data-project-id="${projectId}"]`);
  if (!card) return;

  const media = card.querySelector('.card-media');
  if (media) {
    media.classList.toggle('is-plan-view', mode === 'plan');
  }

  card.querySelectorAll('.card-view-btn').forEach((btn) => {
    const active = btn.dataset.mediaToggle === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

/* Точечное обновление цены и комплектации внутри одной карточки */
function updateCardTierUI(projectId, newTier) {
  state.cardTiers[projectId] = newTier;
  const project = PROJECTS.find((item) => item.id === projectId);
  if (!project) return;

  const card = document.querySelector(`.project-card[data-project-id="${projectId}"]`);
  if (!card) return;

  const tierInfo = getTierData(project, newTier);
  const sqmPrice = Math.round(tierInfo.price / project.area);

  card.querySelectorAll('.card-tier-btn').forEach((btn) => {
    const active = btn.dataset.cardTier === newTier;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  const priceEl = card.querySelector('[data-role="card-price"]');
  const tierLabelEl = card.querySelector('[data-role="card-tier-label"]');
  const sqmEl = card.querySelector('[data-role="card-sqm"]');
  const termEl = card.querySelector('[data-role="card-term"]');
  if (priceEl) priceEl.textContent = formatRub(tierInfo.price);
  if (tierLabelEl) tierLabelEl.textContent = `Комплектация «${TIERS[newTier].label}»`;
  if (sqmEl) sqmEl.textContent = `${formatRub(sqmPrice)} / м²`;
  if (termEl) termEl.textContent = tierInfo.months;
}

/* Рендер секции стеновых узлов */
function renderWallSystem(wallKey) {
  const data = WALL_SYSTEMS[wallKey];
  const container = document.getElementById('wall-detail-box');
  if (!data || !container) return;

  let cursorX = 28;
  const bars = data.diagramLayers
    .map((layer, idx) => {
      const rect = `<rect x="${cursorX}" y="48" width="${layer.width}" height="104" fill="${layer.fill}" stroke="#1C1F1D" stroke-width="1.2"/>`;
      const cx = cursorX + layer.width / 2;
      const badgeY = idx % 2 === 0 ? 16 : 31;
      const line = `<line x1="${cx}" y1="48" x2="${cx}" y2="${badgeY + 8}" stroke="#1F3D33" stroke-width="1"/>`;
      const badge = `
        <circle class="wall-callout-circle" cx="${cx}" cy="${badgeY}" r="8" fill="#1F3D33"/>
        <text class="wall-callout-text" x="${cx}" y="${badgeY}" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="8.5" font-weight="600" fill="#FFFFFF">${idx + 1}</text>
      `;
      const inner = layer.innerLabel && layer.width >= 90
        ? `<text x="${cx}" y="100" text-anchor="middle" dominant-baseline="central" font-family="JetBrains Mono, monospace" font-size="9" font-weight="600" fill="#1F3D33">${escapeHtml(layer.innerLabel)}</text>`
        : '';
      cursorX += layer.width;
      return rect + line + badge + inner;
    })
    .join('');

  container.innerHTML = `
    <div class="wall-diagram-wrap">
      <svg viewBox="0 0 310 182" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Схема конструкции стены: ${escapeHtml(data.title)}">
        <rect width="310" height="182" fill="#FAF6ED"/>
        <text x="28" y="170" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#707772">УЛИЦА</text>
        <text x="${Math.max(150, cursorX - 58)}" y="170" font-family="JetBrains Mono, monospace" font-size="8.5" fill="#1F3D33">ПОМЕЩЕНИЕ</text>
        ${bars}
      </svg>
    </div>

    <div class="wall-info">
      <h3>${escapeHtml(data.title)}</h3>
      <p>${escapeHtml(data.summary)}</p>

      <div class="wall-metrics">
        <div class="wall-metric">
          <span>Приведённое R₀</span>
          <strong>${escapeHtml(data.rValue)}</strong>
        </div>
        <div class="wall-metric">
          <span>Общая толщина</span>
          <strong>${escapeHtml(data.thickness)}</strong>
        </div>
        <div class="wall-metric">
          <span>Базовый фундамент</span>
          <strong>${escapeHtml(data.foundation)}</strong>
        </div>
        <div class="wall-metric">
          <span>Расчётный ресурс</span>
          <strong>${escapeHtml(data.serviceLife)}</strong>
        </div>
      </div>

      <ol class="wall-layers">
        ${data.layers.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
      </ol>
    </div>
  `;
}

/* Копирование телефона с подсказкой «Скопировано» */
function copyPhoneWithFeedback(btn) {
  const phone = btn.dataset.copyPhone || '+7 (495) 012-34-56';
  const toast = btn.querySelector('.copy-toast');

  const showToast = () => {
    if (!toast) return;
    toast.hidden = false;
    clearTimeout(btn._toastTimer);
    btn._toastTimer = setTimeout(() => {
      toast.hidden = true;
    }, 2000);
  };

  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(phone).then(showToast).catch(() => {
      fallbackCopyText(phone);
      showToast();
    });
  } else {
    fallbackCopyText(phone);
    showToast();
  }
}

function fallbackCopyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } catch (e) {
    // Игнорируем отказ окружения
  }
  document.body.removeChild(ta);
}

/* Модальное окно детального просмотра проекта */
function openProjectModal(projectId) {
  const project = PROJECTS.find((p) => p.id === projectId);
  if (!project) return;

  state.activeModalProjectId = projectId;
  state.activeModalTab = state.cardMediaView[projectId] === 'plan' ? 'floor1' : 'photo';

  const modal = document.getElementById('project-modal');
  const mat = MATERIALS[project.material];
  const tierId = state.cardTiers[project.id] || state.globalTier;

  document.getElementById('modal-code').textContent = project.code;
  document.getElementById('modal-material').textContent = mat.badge;
  document.getElementById('modal-floors').textContent = project.floors === 1 ? '1 этаж' : '2 этажа';
  document.getElementById('modal-project-title').textContent = `Проект «${project.name}» — ${project.area} м²`;

  document.getElementById('modal-specs-strip').innerHTML = `
    <div class="strip-item"><span>Габариты</span><strong>${escapeHtml(project.footprint)}</strong></div>
    <div class="strip-item"><span>Спальни / С/У</span><strong>${project.bedrooms} / ${project.baths}</strong></div>
    <div class="strip-item"><span>Терраса</span><strong>${project.terraceArea} м²</strong></div>
    <div class="strip-item"><span>Потолок</span><strong>${escapeHtml(project.ceiling)}</strong></div>
    <div class="strip-item"><span>Конёк</span><strong>${escapeHtml(project.ridgeHeight)}</strong></div>
  `;

  // Вкладки между фото фасада и чертежами
  const tabs = [
    { id: 'photo', label: 'Фото фасада' },
    { id: 'floor1', label: 'План 1 этажа' }
  ];
  if (project.floors === 2 && project.roomsFloor2) {
    tabs.push({ id: 'floor2', label: 'План 2 этажа' });
  }
  tabs.push({ id: 'facade', label: 'Силуэт фасада' });

  const tabsContainer = document.getElementById('modal-view-tabs');
  tabsContainer.innerHTML = tabs
    .map((t) => `<button type="button" class="seg-btn${t.id === state.activeModalTab ? ' is-active' : ''}" role="tab" aria-selected="${t.id === state.activeModalTab}" data-view-tab="${t.id}">${t.label}</button>`)
    .join('');

  resetFormErrors(document.getElementById('project-estimate-form'));
  document.getElementById('project-estimate-form').hidden = false;
  document.getElementById('project-form-result').hidden = true;

  renderModalTier(project, tierId);
  renderModalBlueprint(project, state.activeModalTab);

  modal.hidden = false;
  document.body.classList.add('modal-open');
  document.getElementById('modal-close-btn').focus();
}

function renderModalBlueprint(project, tabId) {
  state.activeModalTab = tabId;
  const frame = document.getElementById('modal-blueprint');
  const explTitle = document.getElementById('modal-explication-title');
  const explGrid = document.getElementById('modal-explication');

  document.querySelectorAll('#modal-view-tabs .seg-btn').forEach((btn) => {
    const active = btn.dataset.viewTab === tabId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  if (tabId === 'photo') {
    frame.innerHTML = `
      <img
        class="modal-photo-img"
        src="${escapeHtml(project.image)}"
        alt="Фото фасада дома «${escapeHtml(project.name)}»"
      >
    `;
    explTitle.textContent = 'Паспорт экстерьера и архитектуры';
    explGrid.innerHTML = `
      <div class="explication-row explication-row--full"><span class="explication-name">Фасадное решение</span><span class="explication-area explication-area--wrap">${escapeHtml(project.facadeFinish)}</span></div>
      <div class="explication-row"><span class="explication-name">Габариты застройки</span><span class="explication-area">${escapeHtml(project.footprint)}</span></div>
      <div class="explication-row"><span class="explication-name">Высота потолка 1 эт.</span><span class="explication-area">${escapeHtml(project.ceiling)}</span></div>
      <div class="explication-row"><span class="explication-name">Высота в коньке</span><span class="explication-area">${escapeHtml(project.ridgeHeight)}</span></div>
      <div class="explication-row"><span class="explication-name">Уклон кровли</span><span class="explication-area">${escapeHtml(project.roofPitch)}</span></div>
    `;
    return;
  }

  frame.innerHTML = renderPlanSvg(project, tabId, true);

  if (tabId === 'facade') {
    explTitle.textContent = 'Архитектурные параметры фасада';
    explGrid.innerHTML = `
      <div class="explication-row"><span class="explication-name">Высота в коньке</span><span class="explication-area">${escapeHtml(project.ridgeHeight)}</span></div>
      <div class="explication-row"><span class="explication-name">Уклон скатов кровли</span><span class="explication-area">${escapeHtml(project.roofPitch)}</span></div>
      <div class="explication-row"><span class="explication-name">Высота потолка 1 эт.</span><span class="explication-area">${escapeHtml(project.ceiling)}</span></div>
      <div class="explication-row"><span class="explication-name">Открытая терраса</span><span class="explication-area">${project.terraceArea} м²</span></div>
    `;
    return;
  }

  const rooms = tabId === 'floor2' && project.roomsFloor2 ? project.roomsFloor2 : project.roomsFloor1;
  explTitle.textContent = tabId === 'floor2' ? 'Экспликация помещений 2 этажа' : 'Экспликация помещений 1 этажа';

  const rows = rooms.map(
    (r) => `<div class="explication-row"><span class="explication-name">${escapeHtml(r.label)}</span><span class="explication-area">${escapeHtml(r.area)}</span></div>`
  );
  if (tabId === 'floor1') {
    rows.push(`<div class="explication-row"><span class="explication-name">Терраса при доме</span><span class="explication-area">${project.terraceArea} м²</span></div>`);
  }
  explGrid.innerHTML = rows.join('');
}

function renderModalTier(project, tierId) {
  document.querySelectorAll('#modal-tier-switch .seg-btn').forEach((btn) => {
    const active = btn.dataset.tier === tierId;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  document.getElementById('modal-stage-tier-label').textContent = `Контур: ${TIERS[tierId].label}`;

  const stages = getProjectStages(project, tierId);
  document.getElementById('modal-stages').innerHTML = stages
    .map((s) => {
      const cls = s.statusType === 'included' ? 'is-included' : s.statusType === 'prep' ? 'is-prep' : 'is-excluded';
      return `
        <div class="stage-item${s.statusType === 'excluded' ? ' is-muted' : ''}">
          <div class="stage-top">
            <span class="stage-name">${escapeHtml(s.code)} · ${escapeHtml(s.title)}</span>
            <span class="stage-status ${cls}">${escapeHtml(s.statusText)}</span>
          </div>
          <p class="stage-desc">${escapeHtml(s.desc)}</p>
        </div>
      `;
    })
    .join('');

  recalculateProjectEstimate();
}

function recalculateProjectEstimate() {
  const project = PROJECTS.find((p) => p.id === state.activeModalProjectId);
  if (!project) return;

  const tierId = state.cardTiers[project.id] || 'warm';
  const tierInfo = getTierData(project, tierId);
  const basePrice = tierInfo.price;
  const sqmPrice = Math.round(basePrice / project.area);

  const distCost = Number(document.getElementById('site-distance').value) || 0;
  const reliefCost = Number(document.getElementById('site-relief').value) || 0;
  const septicCost = document.getElementById('opt-septic').checked ? 280000 : 0;
  const wellCost = document.getElementById('opt-well').checked ? 310000 : 0;

  const totalPrice = basePrice + distCost + reliefCost + septicCost + wellCost;

  document.getElementById('modal-total-price').textContent = formatRub(totalPrice);
  document.getElementById('modal-base-price').textContent = formatRub(basePrice);
  document.getElementById('modal-sqm-price').textContent = `${formatRub(sqmPrice)} / м²`;
  document.getElementById('modal-duration').textContent = tierInfo.months;

  const breakdownRows = [`<div class="breakdown-row"><span>Комплектация «${escapeHtml(TIERS[tierId].label)}»</span><span>${formatRub(basePrice)}</span></div>`];
  if (distCost > 0) breakdownRows.push(`<div class="breakdown-row"><span>Логистика до участка</span><span>+${formatRub(distCost)}</span></div>`);
  if (reliefCost > 0) breakdownRows.push(`<div class="breakdown-row"><span>Адаптация нулевого цикла</span><span>+${formatRub(reliefCost)}</span></div>`);
  if (septicCost > 0) breakdownRows.push(`<div class="breakdown-row"><span>Биоочистка и дренаж</span><span>+${formatRub(septicCost)}</span></div>`);
  if (wellCost > 0) breakdownRows.push(`<div class="breakdown-row"><span>Водозаборная скважина</span><span>+${formatRub(wellCost)}</span></div>`);

  document.getElementById('modal-breakdown').innerHTML = breakdownRows.join('');
}

function syncBodyScrollLock() {
  const anyOpen =
    !document.getElementById('project-modal').hidden ||
    !document.getElementById('quick-modal').hidden ||
    !document.getElementById('callback-modal').hidden;
  document.body.classList.toggle('modal-open', anyOpen);
}

function closeProjectModal() {
  document.getElementById('project-modal').hidden = true;
  syncBodyScrollLock();
}

/* Быстрый расчёт */
function populateQuickProjectSelect() {
  const select = document.getElementById('quick-project-select');
  const options = PROJECTS.map(
    (p) => `<option value="${p.id}">${escapeHtml(p.code)} «${escapeHtml(p.name)}» — ${p.area} м² (${escapeHtml(MATERIALS[p.material].label)})</option>`
  );
  options.push('<option value="custom">Индивидуальная площадь (80–260 м²)</option>');
  select.innerHTML = options.join('');
  select.value = state.quickProjectId;
}

function openQuickModal(preselectId) {
  if (preselectId) {
    state.quickProjectId = preselectId;
  }
  const modal = document.getElementById('quick-modal');
  const select = document.getElementById('quick-project-select');
  select.value = state.quickProjectId;

  resetFormErrors(document.getElementById('quick-estimate-form'));
  document.getElementById('quick-estimate-form').hidden = false;
  document.getElementById('quick-form-result').hidden = true;

  recalculateQuickEstimate();
  modal.hidden = false;
  syncBodyScrollLock();
  document.getElementById('quick-close-btn').focus();
}

function closeQuickModal() {
  document.getElementById('quick-modal').hidden = true;
  syncBodyScrollLock();
}

/* Модальное окно «Заказать звонок» */
function openCallbackModal() {
  const modal = document.getElementById('callback-modal');
  const form = document.getElementById('callback-form');
  resetFormErrors(form);
  form.hidden = false;
  document.getElementById('callback-form-result').hidden = true;
  modal.hidden = false;
  syncBodyScrollLock();
  document.getElementById('cb-name').focus();
}

function closeCallbackModal() {
  document.getElementById('callback-modal').hidden = true;
  syncBodyScrollLock();
}

function getQuickMetrics() {
  const selectedId = document.getElementById('quick-project-select').value;
  const tierId = state.quickTier;
  const distCost = Number(document.getElementById('quick-distance').value) || 0;
  const reliefCost = Number(document.getElementById('quick-relief').value) || 0;

  if (selectedId !== 'custom') {
    const p = PROJECTS.find((item) => item.id === selectedId) || PROJECTS[0];
    const t = getTierData(p, tierId);
    const total = t.price + distCost + reliefCost;
    return {
      label: `${p.code} «${p.name}» (${p.area} м², ${MATERIALS[p.material].label})`,
      area: p.area,
      base: t.price,
      total,
      months: t.months,
      sqm: Math.round(t.price / p.area),
      distCost,
      reliefCost
    };
  }

  const area = Number(document.getElementById('quick-custom-area').value) || 150;
  const matKey = document.getElementById('quick-custom-material').value;
  const rateByMaterial = {
    gazobeton: { box: 59000, warm: 78500, turnkey: 106000 },
    karkas: { box: 55000, warm: 73000, turnkey: 97000 },
    brus: { box: 67500, warm: 87000, turnkey: 114000 }
  };
  const monthsByTier = { box: '3–4 мес.', warm: '5–6 мес.', turnkey: '7,5–9 мес.' };
  const rate = rateByMaterial[matKey][tierId];
  const base = Math.round((area * rate) / 50000) * 50000;
  return {
    label: `Индивидуальный расчёт (${area} м², ${MATERIALS[matKey].label})`,
    area,
    base,
    total: base + distCost + reliefCost,
    months: monthsByTier[tierId],
    sqm: Math.round(base / area),
    distCost,
    reliefCost
  };
}

function recalculateQuickEstimate() {
  const selectedId = document.getElementById('quick-project-select').value;
  state.quickProjectId = selectedId;
  document.getElementById('quick-custom-fields').hidden = selectedId !== 'custom';
  document.getElementById('quick-area-val').textContent = `${document.getElementById('quick-custom-area').value} м²`;

  const m = getQuickMetrics();
  document.getElementById('quick-total-price').textContent = formatRub(m.total);
  document.getElementById('quick-duration').textContent = m.months;
  document.getElementById('quick-sqm-price').textContent = `${formatRub(m.sqm)} / м²`;
}

/* Валидация форм и генерация ведомости (.txt) */
function setFieldError(form, fieldName, message) {
  const errEl = form.querySelector(`[data-error-for="${fieldName}"]`);
  const input = form.querySelector(`[name="${fieldName}"]`);
  if (errEl) errEl.textContent = message;
  if (input && input.type !== 'checkbox') {
    input.classList.toggle('is-invalid', Boolean(message));
  }
}

function resetFormErrors(form) {
  if (!form) return;
  form.querySelectorAll('.field-error').forEach((el) => {
    el.textContent = '';
  });
  form.querySelectorAll('.is-invalid').forEach((el) => {
    el.classList.remove('is-invalid');
  });
}

function validateEstimateForm(form, requireLocation = true) {
  resetFormErrors(form);
  let valid = true;

  const nameVal = (form.querySelector('[name="clientName"]').value || '').trim();
  const phoneVal = (form.querySelector('[name="clientPhone"]').value || '').trim();
  const locationEl = form.querySelector('[name="siteLocation"]');
  const locationVal = locationEl ? (locationEl.value || '').trim() : '';
  const consentChecked = form.querySelector('[name="consent"]').checked;

  if (nameVal.length < 2) {
    setFieldError(form, 'clientName', 'Укажите имя (не менее 2 символов).');
    valid = false;
  }

  const digits = phoneVal.replace(/\D/g, '');
  if (digits.length < 10) {
    setFieldError(form, 'clientPhone', 'Введите корректный телефон (минимум 10 цифр).');
    valid = false;
  }

  if (requireLocation && locationEl && locationVal.length < 3) {
    setFieldError(form, 'siteLocation', 'Укажите район или ориентир участка.');
    valid = false;
  }

  if (!consentChecked) {
    setFieldError(form, 'consent', 'Необходимо подтвердить параметры для отправки.');
    valid = false;
  }

  return valid;
}

function downloadTextSummary(filename, textContent) {
  const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showEstimateSuccess(form, resultContainer, payload) {
  const docId = `СМ-${payload.code}-${String(Date.now()).slice(-4)}`;
  form.hidden = true;
  resultContainer.hidden = false;

  resultContainer.innerHTML = `
    <div class="result-head">
      <span class="result-title">Ведомость расчёта сформирована</span>
      <span class="mono-tag">${escapeHtml(docId)}</span>
    </div>
    <div class="result-details">
      <div><strong>Объект:</strong> ${escapeHtml(payload.projectTitle)}</div>
      <div><strong>Комплектация:</strong> ${escapeHtml(payload.tierLabel)} (${escapeHtml(payload.months)})</div>
      <div><strong>Участок:</strong> ${escapeHtml(payload.location)}</div>
      <div><strong>Заказчик:</strong> ${escapeHtml(payload.clientName)} (${escapeHtml(payload.phone)})</div>
      <div><strong>Итоговая смета:</strong> ${formatRub(payload.totalPrice)}</div>
    </div>
    <div class="result-actions">
      <button type="button" class="btn btn-outline btn-sm" data-action="download-txt">Скачать ведомость (.txt)</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="edit-form">Изменить параметры</button>
    </div>
  `;

  const reportText = [
    `NORD HOUSES — ДЕМОНСТРАЦИОННАЯ ВЕДОМОСТЬ РАСЧЁТА ${docId}`,
    '============================================================',
    `Объект: ${payload.projectTitle}`,
    `Комплектация: ${payload.tierLabel}`,
    `Ориентировочный срок строительства: ${payload.months}`,
    `Базовая стоимость контура: ${formatRub(payload.basePrice)}`,
    `Дополнительные работы и логистика: ${formatRub(payload.totalPrice - payload.basePrice)}`,
    `ИТОГОВАЯ ПРЕДВАРИТЕЛЬНАЯ СМЕТА: ${formatRub(payload.totalPrice)}`,
    '------------------------------------------------------------',
    `Заказчик: ${payload.clientName}`,
    `Телефон (тестовое поле): ${payload.phone}`,
    `Локация участка: ${payload.location}`,
    `Планируемый старт: ${payload.horizon}`,
    '============================================================',
    'Примечание: расчёт сформирован в портфолио-демо NORD HOUSES.'
  ].join('\n');

  resultContainer.querySelector('[data-action="download-txt"]').addEventListener('click', () => {
    downloadTextSummary(`${docId}.txt`, reportText);
  });

  resultContainer.querySelector('[data-action="edit-form"]').addEventListener('click', () => {
    resultContainer.hidden = true;
    form.hidden = false;
  });
}

function showCallbackSuccess(form, resultContainer, payload) {
  const reqId = `ЗВ-NH-${String(Date.now()).slice(-4)}`;
  form.hidden = true;
  resultContainer.hidden = false;

  resultContainer.innerHTML = `
    <div class="result-head">
      <span class="result-title">Демо-заявка на звонок принята</span>
      <span class="mono-tag">${escapeHtml(reqId)}</span>
    </div>
    <div class="result-details">
      <div><strong>Имя:</strong> ${escapeHtml(payload.clientName)}</div>
      <div><strong>Телефон:</strong> ${escapeHtml(payload.phone)}</div>
      <div><strong>Время звонка:</strong> ${escapeHtml(payload.callTime)}</div>
      <div><strong>Тема:</strong> ${escapeHtml(payload.callTopic)}</div>
    </div>
    <div class="result-actions">
      <button type="button" class="btn btn-outline btn-sm" data-action="new-callback">Новое обращение</button>
      <button type="button" class="btn btn-ghost btn-sm" data-action="close-callback">Закрыть</button>
    </div>
  `;

  resultContainer.querySelector('[data-action="new-callback"]').addEventListener('click', () => {
    resultContainer.hidden = true;
    form.hidden = false;
    form.reset();
    resetFormErrors(form);
  });

  resultContainer.querySelector('[data-action="close-callback"]').addEventListener('click', closeCallbackModal);
}

/* Привязка всех обработчиков событий */
function bindEvents() {
  // Мобильное меню
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const siteNav = document.getElementById('site-nav');
  mobileBtn.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('is-open');
    mobileBtn.setAttribute('aria-expanded', String(isOpen));
  });

  siteNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      siteNav.classList.remove('is-open');
      mobileBtn.setAttribute('aria-expanded', 'false');
    });
  });

  // Копирование демо-номеров телефона
  document.addEventListener('click', (e) => {
    const copyBtn = e.target.closest('[data-copy-phone]');
    if (copyBtn) {
      copyPhoneWithFeedback(copyBtn);
    }
  });

  // Глобальный переключатель контура комплектации
  document.getElementById('global-tier-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tier]');
    if (!btn) return;
    const tier = btn.dataset.tier;
    state.globalTier = tier;

    document.querySelectorAll('#global-tier-switch .seg-btn').forEach((item) => {
      const active = item.dataset.tier === tier;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });

    PROJECTS.forEach((p) => {
      state.cardTiers[p.id] = tier;
    });
    renderCatalog();
  });

  // Фильтр по материалу стен
  document.getElementById('filter-material').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-material]');
    if (!btn) return;
    state.filters.material = btn.dataset.material;
    document.querySelectorAll('#filter-material .seg-btn').forEach((item) => {
      const active = item.dataset.material === state.filters.material;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    renderCatalog();
  });

  // Фильтр по этажности
  document.getElementById('filter-floors').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-floors]');
    if (!btn) return;
    state.filters.floors = btn.dataset.floors;
    document.querySelectorAll('#filter-floors .seg-btn').forEach((item) => {
      const active = item.dataset.floors === state.filters.floors;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    renderCatalog();
  });

  // Фильтр по площади
  document.getElementById('filter-area').addEventListener('change', (e) => {
    state.filters.area = e.target.value;
    renderCatalog();
  });

  // Фильтр по бюджету
  const budgetRange = document.getElementById('filter-budget');
  const budgetOutput = document.getElementById('budget-output');
  budgetRange.addEventListener('input', (e) => {
    const val = Number(e.target.value);
    state.filters.budgetM = val;
    budgetOutput.textContent = `до ${val.toFixed(1).replace('.', ',')} млн ₽`;
    renderCatalog();
  });

  // Сортировка
  document.getElementById('sort-select').addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderCatalog();
  });

  // Сброс фильтров
  const resetFilters = () => {
    state.filters = { material: 'all', floors: 'all', area: 'all', budgetM: 25 };
    document.getElementById('filter-area').value = 'all';
    budgetRange.value = '25';
    budgetOutput.textContent = 'до 25,0 млн ₽';
    document.querySelectorAll('#filter-material .seg-btn').forEach((b) => {
      const active = b.dataset.material === 'all';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('#filter-floors .seg-btn').forEach((b) => {
      const active = b.dataset.floors === 'all';
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    renderCatalog();
  };

  document.getElementById('reset-filters-btn').addEventListener('click', resetFilters);
  document.getElementById('empty-reset-btn').addEventListener('click', resetFilters);

  // Делегирование кликов по карточкам каталога
  document.getElementById('catalog-grid').addEventListener('click', (e) => {
    const mediaBtn = e.target.closest('[data-media-toggle]');
    if (mediaBtn) {
      toggleCardMediaView(mediaBtn.dataset.projectId, mediaBtn.dataset.mediaToggle);
      return;
    }

    const tierBtn = e.target.closest('[data-card-tier]');
    if (tierBtn) {
      updateCardTierUI(tierBtn.dataset.projectId, tierBtn.dataset.cardTier);
      return;
    }

    const openBtn = e.target.closest('[data-open-project]');
    if (openBtn) {
      openProjectModal(openBtn.dataset.openProject);
    }
  });

  // Вкладки стеновых узлов
  document.getElementById('wall-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-wall]');
    if (!tab) return;
    state.activeWallTab = tab.dataset.wall;
    document.querySelectorAll('#wall-tabs .seg-btn').forEach((item) => {
      const active = item.dataset.wall === state.activeWallTab;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', String(active));
    });
    renderWallSystem(state.activeWallTab);
  });

  // События внутри модалки проекта
  document.getElementById('modal-close-btn').addEventListener('click', closeProjectModal);
  document.getElementById('project-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeProjectModal();
  });

  document.getElementById('modal-view-tabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-view-tab]');
    if (!tab) return;
    const project = PROJECTS.find((p) => p.id === state.activeModalProjectId);
    if (project) renderModalBlueprint(project, tab.dataset.viewTab);
  });

  document.getElementById('modal-tier-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tier]');
    if (!btn) return;
    const project = PROJECTS.find((p) => p.id === state.activeModalProjectId);
    if (!project) return;
    const newTier = btn.dataset.tier;
    updateCardTierUI(project.id, newTier);
    renderModalTier(project, newTier);
  });

  ['site-distance', 'site-relief', 'opt-septic', 'opt-well'].forEach((id) => {
    document.getElementById(id).addEventListener('change', recalculateProjectEstimate);
  });

  const projectForm = document.getElementById('project-estimate-form');
  projectForm.addEventListener('input', (e) => {
    if (e.target.name) setFieldError(projectForm, e.target.name, '');
  });
  projectForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateEstimateForm(projectForm, true)) return;

    const project = PROJECTS.find((p) => p.id === state.activeModalProjectId);
    if (!project) return;
    const tierId = state.cardTiers[project.id] || 'warm';
    const tierInfo = getTierData(project, tierId);
    const distCost = Number(document.getElementById('site-distance').value) || 0;
    const reliefCost = Number(document.getElementById('site-relief').value) || 0;
    const septicCost = document.getElementById('opt-septic').checked ? 280000 : 0;
    const wellCost = document.getElementById('opt-well').checked ? 310000 : 0;

    showEstimateSuccess(projectForm, document.getElementById('project-form-result'), {
      code: project.code,
      projectTitle: `${project.code} «${project.name}» (${project.area} м², ${MATERIALS[project.material].label})`,
      tierLabel: TIERS[tierId].label,
      months: tierInfo.months,
      basePrice: tierInfo.price,
      totalPrice: tierInfo.price + distCost + reliefCost + septicCost + wellCost,
      clientName: projectForm.querySelector('[name="clientName"]').value.trim(),
      phone: projectForm.querySelector('[name="clientPhone"]').value.trim(),
      location: projectForm.querySelector('[name="siteLocation"]').value.trim(),
      horizon: document.getElementById('build-horizon').value
    });
  });

  // События модального окна быстрого расчёта
  document.getElementById('open-quick-calc').addEventListener('click', () => openQuickModal());
  document.getElementById('mobile-quick-calc').addEventListener('click', () => openQuickModal());
  document.getElementById('open-site-calc-btn').addEventListener('click', () => openQuickModal());
  document.querySelectorAll('[data-open-quick-calc]').forEach((btn) => {
    btn.addEventListener('click', () => openQuickModal());
  });
  document.getElementById('quick-close-btn').addEventListener('click', closeQuickModal);
  document.getElementById('quick-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeQuickModal();
  });

  document.getElementById('quick-project-select').addEventListener('change', recalculateQuickEstimate);
  document.getElementById('quick-custom-area').addEventListener('input', recalculateQuickEstimate);
  document.getElementById('quick-custom-material').addEventListener('change', recalculateQuickEstimate);
  document.getElementById('quick-distance').addEventListener('change', recalculateQuickEstimate);
  document.getElementById('quick-relief').addEventListener('change', recalculateQuickEstimate);

  document.getElementById('quick-tier-switch').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-tier]');
    if (!btn) return;
    state.quickTier = btn.dataset.tier;
    document.querySelectorAll('#quick-tier-switch .seg-btn').forEach((item) => {
      const active = item.dataset.tier === state.quickTier;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    recalculateQuickEstimate();
  });

  const quickForm = document.getElementById('quick-estimate-form');
  quickForm.addEventListener('input', (e) => {
    if (e.target.name) setFieldError(quickForm, e.target.name, '');
  });
  quickForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateEstimateForm(quickForm, true)) return;

    const m = getQuickMetrics();
    showEstimateSuccess(quickForm, document.getElementById('quick-form-result'), {
      code: 'EXP',
      projectTitle: m.label,
      tierLabel: TIERS[state.quickTier].label,
      months: m.months,
      basePrice: m.base,
      totalPrice: m.total,
      clientName: quickForm.querySelector('[name="clientName"]').value.trim(),
      phone: quickForm.querySelector('[name="clientPhone"]').value.trim(),
      location: quickForm.querySelector('[name="siteLocation"]').value.trim(),
      horizon: 'Предварительный расчёт'
    });
  });

  // События модального окна «Заказать звонок»
  document.getElementById('open-callback-btn').addEventListener('click', openCallbackModal);
  document.querySelectorAll('[data-open-callback]').forEach((btn) => {
    btn.addEventListener('click', openCallbackModal);
  });
  document.getElementById('callback-close-btn').addEventListener('click', closeCallbackModal);
  document.getElementById('callback-modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeCallbackModal();
  });

  const callbackForm = document.getElementById('callback-form');
  callbackForm.addEventListener('input', (e) => {
    if (e.target.name) setFieldError(callbackForm, e.target.name, '');
  });
  callbackForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validateEstimateForm(callbackForm, false)) return;

    showCallbackSuccess(callbackForm, document.getElementById('callback-form-result'), {
      clientName: callbackForm.querySelector('[name="clientName"]').value.trim(),
      phone: callbackForm.querySelector('[name="clientPhone"]').value.trim(),
      callTime: document.getElementById('cb-time').value,
      callTopic: document.getElementById('cb-topic').value
    });
  });

  // Закрытие модалок по Escape
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!document.getElementById('callback-modal').hidden) {
      closeCallbackModal();
    } else if (!document.getElementById('project-modal').hidden) {
      closeProjectModal();
    } else if (!document.getElementById('quick-modal').hidden) {
      closeQuickModal();
    }
  });
}

/* Инициализация */
document.addEventListener('DOMContentLoaded', () => {
  populateQuickProjectSelect();
  renderCatalog();
  renderWallSystem(state.activeWallTab);
  bindEvents();
});
