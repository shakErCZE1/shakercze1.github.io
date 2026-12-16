/**
 * Интерактивная инженерная кейс-страница проекта «Живые персонажи».
 * Данные собраны по фактическому коду ядра и отчёту E2E-аудитора от 06.12.2026.
 */

(function () {
  const ARCH_NODES = [
    {
      id: 'stt',
      step: '01 · Голос (STT + VAD)',
      module: 'tts/stt_worker.py',
      short: 'faster-whisper + anti-echo + тихая речь от 0.004 RMS',
      title: 'Потоковое распознавание речи (STT + VAD + Anti-Echo)',
      role: 'Слушает микрофон, отсекает фоновый шум и собственную озвучку персонажей, распознаёт имя-активатор и свободную речь.',
      points: [
        'Откалиброванный VAD захватывает даже тихую речь на уровне 0.004 RMS (точность 92.3% на живом тесте через VB-Cable).',
        'Anti-echo фильтрация блокирует ложные срабатывания, когда персонаж сам говорит в колонки.',
        'Защита от галлюцинаций Whisper в тишине (0 срабатываний при фоновом шуме 0.0035 RMS).',
        'Латентность от фразы до распознанного текста: 5.5–7.6 с для команд с wake-word.'
      ],
      metrics: ['faster-whisper', 'VB-Cable PASS (7/7)', 'Тихая речь: 92.3%', 'Anti-echo: PASS']
    },
    {
      id: 'router',
      step: '02 · Быстрый Intent Router',
      module: 'src/main/intent_router.js',
      short: 'Системные команды Windows и Steam < 200 мс за 0 ₽',
      title: 'Локальный маршрутизатор команд без вызова LLM',
      role: 'Перехватывает понятные голосовые и текстовые команды на Node.js ещё до обращения к платному API.',
      points: [
        'Индексирует ярлыки Рабочего стола, меню «Пуск» и библиотеки Steam (libraryfolders.vdf + appmanifest_*.acf) со словарём RU/EN-синонимов.',
        'Управляет громкостью, медиаплеером, сворачиванием окон и запуском программ/игр напрямую на ОС.',
        'Экономит токены и убирает сетевую задержку: простые команды выполняются быстрее 200 мс.'
      ],
      metrics: ['Задержка < 200 мс', 'Расход API: 0 ₽', '987 строк', 'Steam + Win32']
    },
    {
      id: 'llm',
      step: '03 · LLM-мозг + Vision + Бюджет',
      module: 'src/main/llm_client.js · game_assistant.js',
      short: 'Скриншот экрана, разделение моделей и лимит рублей',
      title: 'Мультимодальный LLM-клиент с контролем расходов',
      role: 'Получает контекст активного окна и скриншот экрана, выбирает нужную модель и держит жёсткий суточный бюджет.',
      points: [
        'Захват активного окна (Electron desktopCapturer + fallback Python) с чистым PNG-детектором чёрного кадра.',
        'Роутинг моделей: лёгкая Flash 3.5 ведёт фоновые групповые сценки за ~0.57 ₽, а основная модель отвечает на личные и технические вопросы (средний ответ T_llm = 1.95 с).',
        'Жёсткий лимит bandDailyBudgetRub: при достижении порога фоновые реплики блокируются с расходом 0 ₽, но личный чат пользователя продолжает работать.'
      ],
      metrics: ['T_llm среднее: 1.95 с', 'Сценка Flash: 0.57 ₽', 'Стоп бюджета: 0 ₽', 'Vision PNG']
    },
    {
      id: 'tools',
      step: '04 · Инструменты ФС (Function Calling)',
      module: 'src/main/fs_tools.js',
      short: 'Безопасный read-only доступ с защитой от symlink-обхода',
      title: 'Песочница файловых инструментов для AI-агента',
      role: 'Позволяет агенту читать код проектов и контекст задач по запросу, исключая случайный вред или утечку секретов.',
      points: [
        'Строгий режим только для чтения — полный запрет на запись, переименование и удаление файлов.',
        'Проверка реальных путей и защита от symlink/junction bypass за пределы разрешённых корней.',
        'Жёсткий blacklist системных папок и секретных файлов (.env, SSH-ключи, куки браузеров, secrets.json, бинарники и *.db).'
      ],
      metrics: ['720 строк', 'Strict read-only', 'Anti-symlink bypass', 'Blacklist секретов']
    },
    {
      id: 'memory',
      step: '05 · Память и мультиагентность',
      module: 'src/main/memory_store.js · band_director.js',
      short: 'Память на 11 героев + режиссура диалогов до 3 агентов',
      title: 'Долговременная память и режиссёр банды',
      role: 'Хранит характер и историю каждого из 11 героев, формирует живые споры между 2–3 персонажами на экране.',
      points: [
        'Атомарное хранение памяти для 11 профилей с автоматической суммаризацией старых сообщений.',
        'BandDirector управляет очередью речи без наложения дорожек (0.0 мс перекрытия), разными эмоциями и задержками перебивания.',
        'Наведение взгляда (lookAt) VRM и PBR-моделей на говорящего напарника (2549/2554 совпадений направления в аудите).'
      ],
      metrics: ['До 3 героев сразу', '11 профилей памяти', 'Перекрытие аудио: 0.0 мс', 'lookAt 99.8%']
    },
    {
      id: 'tts',
      step: '06 · Синтез F5-TTS + RVC',
      module: 'tts/engine.py · prepare_datasets.py · train_rvc_10.py',
      short: '11 обученных с нуля RVC-моделей + выгрузка GPU VRAM',
      title: 'Локальный голосовой конвейер на RTX 4060 Ti',
      role: 'Генерирует русскую речь через F5-TTS, прогоняет её через собственную RVC-модель персонажа и добавляет Web Audio DSP.',
      points: [
        'С нуля подготовлены датасеты и обучены 11 пар RVC-моделей (*.pth + *.index) с проверкой сходства через resemblyzer и по F0.',
        'Предсинтез lookahead заранее готовит следующую реплику в диалоге, убирая паузы между фразами (6/6 попаданий).',
        'Автоматическая выгрузка моделей с GPU возвращает PyTorch VRAM в простое до 18.4 МБ.'
      ],
      metrics: ['11/11 RVC с нуля', 'Сходство 87.0%', 'T_tts: 2.94 с', 'VRAM простой: 18.4 МБ']
    }
  ];

  const VOICES = [
    {
      id: 'kira_oni',
      name: 'Кира «Они»',
      badge: 'VRM · f5_rvc',
      sim: '93.9%',
      tLlm: '1.75 с',
      tTts: '2.88 с',
      f0: '263.7 / 247.1 Гц',
      src: './media/kira_oni.mp3',
      transcript: '«Мои датчики держат связь стабильно, нейро-контур в норме и готов к работе, Костя.»'
    },
    {
      id: 'ghost_cod',
      name: 'Гоуст TF-141',
      badge: 'PBR GLB · f5_rvc',
      sim: '89.8%',
      tLlm: '1.53 с',
      tTts: '3.32 с',
      f0: '156.9 / 132.5 Гц',
      src: './media/ghost_cod.mp3',
      transcript: '«Периметр чист, контактов не обнаружено, держим сектора под наблюдением.»'
    },
    {
      id: 'ghost_radio',
      name: 'Гоуст · Рация CoD',
      badge: 'Web Audio DSP',
      sim: 'Рация PASS',
      tLlm: 'Biquad FX',
      tTts: 'Loopback',
      f0: 'Тактический фильтр',
      src: './media/ghost_cod_radio.mp3',
      transcript: 'Живая проверка полосового фильтра тактической рации (Worker DSP) поверх RVC-голоса Гоуста.'
    },
    {
      id: 'price',
      name: 'Капитан Прайс',
      badge: 'PBR GLB · f5_rvc',
      sim: '93.0%',
      tLlm: '2.25 с',
      tTts: '3.10 с',
      f0: '223.7 / 221.7 Гц',
      src: './media/price.mp3',
      transcript: '«Браво-6 на связи: проверяем логи, закрываем текущие задачи и держим строй без лишнего шума.»'
    },
    {
      id: 'anya',
      name: 'Аня Форджер',
      badge: 'VRM · f5_rvc',
      sim: '71.4%',
      tLlm: '1.41 с',
      tTts: '2.98 с',
      f0: '327.8 / 498.8 Гц',
      src: './media/anya.mp3',
      transcript: '«Ваку-ваку, орешков у Ани хватит даже на самую длинную секретную миссию!»'
    }
  ];

  const BAND_TURNS = [
    {
      petClass: 'pet-anya',
      who: 'Аня Форджер',
      meta: 'excited · jump · 0 мс',
      line: 'Ваку-ваку! Костя слушает про пупырчатые кнопки! Аня тоже хочет клацать!'
    },
    {
      petClass: 'pet-ghost',
      who: 'Гоуст TF-141',
      meta: 'focused · shrug · +120 мс',
      line: 'Тихие свитчи? Бред. Оружие и клавиатура должны щелкать так, чтобы враги глохли в радиусе километра.'
    },
    {
      petClass: 'pet-kira',
      who: 'Кира «Они»',
      meta: 'playful · tease · +60 мс',
      line: 'Ой, Саймон, не ворчи. Косте просто надоело слушать, как твой пластик грохочет по ночам во время каток.'
    },
    {
      petClass: 'pet-ghost',
      who: 'Гоуст TF-141',
      meta: 'angry · fist · +140 мс',
      line: 'Это не грохот, это тактическая отдача. А эти розовые сопли с силиконовой смазкой — для слабаков.'
    },
    {
      petClass: 'pet-anya',
      who: 'Аня Форджер',
      meta: 'laugh · laugh · +50 мс',
      line: 'Хе-хе! У дяди Гоуста сгорел процессор!'
    },
    {
      petClass: 'pet-kira',
      who: 'Кира «Они»',
      meta: 'work · point · +180 мс',
      line: 'Кость, не слушай его старые военные байки. Заказывай смазку для свитчей и давай уже монтировать ролик.'
    }
  ];

  const GALLERY_ITEMS = [
    {
      src: './media/roster_11.webp',
      title: 'Состав 11 3D-героев (6 VRM + 5 PBR GLB)',
      desc: 'Проверка посадки всех 11 персонажей на кромке окна (Sit) в масштабе 1:1 — 0 px отклонений.'
    },
    {
      src: './media/overlay_band.webp',
      title: 'Режим банды (Фаза 2): 3 агента на одном окне',
      desc: 'Кира «Они», Гоуст и Аня одновременно сидят на верхней рамке активного окна и ведут диалог.'
    },
    {
      src: './media/ui_panel.webp',
      title: 'Панель управления оверлеем',
      desc: 'Управление слотами (до 3 героев), размерами, режимом микрофона, рацией CoD и 3D-атрибутами.'
    }
  ];

  const QA_ROWS = [
    {
      contour: 'Стабильность Watchdog + UI',
      check: '477 с работы, проверка blur-рамки, утечек памяти и event loop lag',
      result: 'Средний FPS 162.3 · макс. lag 182.7 мс · 0 ошибок/крашей · VRAM после выгрузки 18.4 МБ',
      status: 'PASS'
    },
    {
      contour: 'Микрофон (STT + VAD + Anti-Echo)',
      check: 'Инъекция 7 аудиокейсов через VB-Audio Virtual Cable (в т.ч. тихая речь 0.004 RMS)',
      result: '7/7 кейсов пройдены · точность 92.3–100% · 0 ложных галлюцинаций в тишине',
      status: 'PASS'
    },
    {
      contour: '11 RVC-голосов + WASAPI Loopback',
      check: 'Полный цикл LLM → F5-TTS → RVC → воспроизведение → проверка Whisper и resemblyzer',
      result: '11/11 голосов · сходство в среднем 87.0% · T_llm 1.95 с · T_tts 2.94 с · рация CoD OK',
      status: 'PASS'
    },
    {
      contour: 'Физика окон и альфа-посадка',
      check: '136 кадров трекинга по верхним/узким окнам и панели задач + gl.readPixels на ногах',
      result: '0 выходов за экран · 0 плавающих срывов · отклонение по вертикали 0.0 px',
      status: 'PASS'
    },
    {
      contour: 'Фаза 2: Режим банды и бюджет',
      check: 'Спаун 3 моделей (VRM + GLB), живая сценка на контекст YouTube, стоп при бюджете 0 ₽',
      result: 'Сценка 6 реплик за 0.57 ₽ · перекрытие аудио 0.0 мс · наведение взгляда lookAt 2549/2554',
      status: 'PASS'
    },
    {
      contour: 'Фаза 3: 582 MoCap-клипа',
      check: 'Паркур по окну, ходьба по кромке (delta 0.2 px), танец из 90 клипов, жесты, закрытие Блокнота',
      result: 'Все сцены и LRU-кэш клипов (48/48) отработали чисто с чёрным списком explorer',
      status: 'PASS'
    }
  ];

  let activeNodeId = ARCH_NODES[0].id;
  let activeVoiceId = VOICES[0].id;

  const el = {
    archNodes: document.getElementById('archNodes'),
    archDetail: document.getElementById('archDetail'),
    voiceTabs: document.getElementById('voiceTabs'),
    voiceTitle: document.getElementById('voiceTitle'),
    voiceMeta: document.getElementById('voiceMeta'),
    voiceSim: document.getElementById('voiceSim'),
    voiceTranscript: document.getElementById('voiceTranscript'),
    voiceAudio: document.getElementById('voiceAudio'),
    bandTurns: document.getElementById('bandTurns'),
    galleryGrid: document.getElementById('galleryGrid'),
    qaTableBody: document.getElementById('qaTableBody'),
    lightboxDialog: document.getElementById('lightboxDialog'),
    lightboxCaption: document.getElementById('lightboxCaption'),
    lightboxMedia: document.getElementById('lightboxMedia'),
    lightboxClose: document.getElementById('lightboxClose')
  };

  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderArch() {
    el.archNodes.innerHTML = '';
    ARCH_NODES.forEach((n) => {
      const btn = createEl('button', 'arch-node-btn');
      btn.type = 'button';
      btn.dataset.node = n.id;
      btn.setAttribute('role', 'tab');
      const isAct = n.id === activeNodeId;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');

      const top = createEl('div', 'arch-node-top');
      top.appendChild(createEl('span', 'arch-node-title', n.step));
      top.appendChild(createEl('span', 'arch-node-file', n.module.split(' · ')[0]));
      btn.appendChild(top);
      btn.appendChild(createEl('span', 'arch-node-sub', n.short));

      btn.addEventListener('click', () => {
        activeNodeId = n.id;
        renderArch();
      });
      el.archNodes.appendChild(btn);
    });

    const cur = ARCH_NODES.find((x) => x.id === activeNodeId) || ARCH_NODES[0];
    el.archDetail.innerHTML = '';

    const head = createEl('div', 'arch-detail-head');
    head.appendChild(createEl('h3', '', cur.title));
    head.appendChild(createEl('span', 'arch-module-tag', cur.module));
    el.archDetail.appendChild(head);

    el.archDetail.appendChild(createEl('p', 'arch-role', cur.role));

    const ul = createEl('ul', 'arch-list');
    cur.points.forEach((pt) => ul.appendChild(createEl('li', '', pt)));
    el.archDetail.appendChild(ul);

    const metrics = createEl('div', 'arch-metrics');
    cur.metrics.forEach((m) => metrics.appendChild(createEl('span', 'meta-chip', m)));
    el.archDetail.appendChild(metrics);
  }

  function renderVoices(autoPlay) {
    el.voiceTabs.innerHTML = '';
    VOICES.forEach((v) => {
      const btn = createEl('button', 'voice-tab');
      btn.type = 'button';
      btn.dataset.voice = v.id;
      btn.setAttribute('role', 'tab');
      const isAct = v.id === activeVoiceId;
      btn.classList.toggle('is-active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');

      const top = createEl('div', 'voice-tab-top');
      top.appendChild(createEl('span', 'voice-tab-name', v.name));
      top.appendChild(createEl('span', 'voice-tab-sim', v.sim));
      btn.appendChild(top);
      btn.appendChild(createEl('span', 'voice-tab-sub', `${v.badge} · F0 ${v.f0}`));

      btn.addEventListener('click', () => {
        activeVoiceId = v.id;
        renderVoices(true);
      });
      el.voiceTabs.appendChild(btn);
    });

    const cur = VOICES.find((x) => x.id === activeVoiceId) || VOICES[0];
    el.voiceTitle.textContent = cur.name;
    el.voiceMeta.textContent = `${cur.badge} · LLM: ${cur.tLlm} · TTS+RVC: ${cur.tTts} · F0: ${cur.f0}`;
    el.voiceSim.textContent = `Сходство ${cur.sim}`;
    el.voiceTranscript.textContent = cur.transcript;

    if (el.voiceAudio.getAttribute('src') !== cur.src) {
      el.voiceAudio.setAttribute('src', cur.src);
      el.voiceAudio.load();
    }
    if (autoPlay) {
      el.voiceAudio.play().catch(() => {});
    }
  }

  function renderBandTurns() {
    el.bandTurns.innerHTML = '';
    BAND_TURNS.forEach((t) => {
      const row = createEl('div', 'turn-row');
      const head = createEl('div', 'turn-head');
      const who = createEl('span', 'turn-who');
      who.appendChild(createEl('span', `pet-dot ${t.petClass}`));
      who.appendChild(createEl('span', '', t.who));
      head.appendChild(who);
      head.appendChild(createEl('span', 'turn-tags', t.meta));
      row.appendChild(head);
      row.appendChild(createEl('p', 'turn-line', t.line));
      el.bandTurns.appendChild(row);
    });
  }

  function openLightbox(item) {
    el.lightboxCaption.textContent = `${item.title} — ${item.desc}`;
    el.lightboxMedia.innerHTML = '';
    const img = document.createElement('img');
    img.className = 'lightbox-img';
    img.src = item.src;
    img.alt = item.title;
    el.lightboxMedia.appendChild(img);
    el.lightboxDialog.showModal();
  }

  function renderGallery() {
    el.galleryGrid.innerHTML = '';
    GALLERY_ITEMS.forEach((g) => {
      const card = createEl('article', 'gallery-card');
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Открыть кадр: ${g.title}`);

      const thumb = createEl('div', 'gallery-thumb');
      const img = document.createElement('img');
      img.src = g.src;
      img.alt = g.title;
      img.loading = 'eager';
      thumb.appendChild(img);

      const cap = createEl('div', 'gallery-caption');
      cap.appendChild(createEl('strong', '', g.title));
      cap.appendChild(createEl('span', '', g.desc));

      card.append(thumb, cap);
      card.addEventListener('click', () => openLightbox(g));
      card.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openLightbox(g);
        }
      });
      el.galleryGrid.appendChild(card);
    });
  }

  function renderQaTable() {
    el.qaTableBody.innerHTML = '';
    QA_ROWS.forEach((r) => {
      const tr = document.createElement('tr');
      const td1 = createEl('td', '');
      td1.appendChild(createEl('strong', '', r.contour));
      const td2 = createEl('td', '', r.check);
      const td3 = createEl('td', '', r.result);
      const td4 = createEl('td', '');
      td4.appendChild(createEl('span', 'qa-status', r.status));
      tr.append(td1, td2, td3, td4);
      el.qaTableBody.appendChild(tr);
    });
  }

  function closeLightbox() {
    if (el.lightboxDialog.open) el.lightboxDialog.close();
    el.lightboxMedia.innerHTML = '';
  }

  el.lightboxClose.addEventListener('click', closeLightbox);
  el.lightboxDialog.addEventListener('click', (ev) => {
    if (ev.target === el.lightboxDialog) closeLightbox();
  });

  renderArch();
  renderVoices(false);
  renderBandTurns();
  renderGallery();
  renderQaTable();
})();
