/**
 * Логика витрины выполненных работ:
 * - чтение проектов из window.PROJECTS (data/projects.js)
 * - переключение темы (светлая #F6F6F4 / угольная #0D0E11)
 * - фильтрация с анимированным индикатором активной вкладки
 * - рендер детализированных векторных/CSS-мокапов (16:10) или реальных скриншотов
 * - модальное окно с разбором задачи
 */

(function () {
  const CATEGORY_NAMES = {
    all: 'Все',
    sites: 'Сайты и лендинги',
    bots: 'Telegram-боты',
    scripts: 'AI-агенты и скрипты'
  };

  const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];

  const gridEl = document.getElementById('projects-grid');
  const emptyStateEl = document.getElementById('empty-state');
  const emptyTextEl = document.getElementById('empty-state-text');
  const resetFilterBtn = document.getElementById('reset-filter-btn');
  const filterBarEl = document.querySelector('.filter-bar');
  const tabIndicatorEl = document.getElementById('tab-indicator');
  const tabButtons = Array.from(document.querySelectorAll('.filter-tab'));

  const themeToggleBtn = document.getElementById('theme-toggle');
  const themeToggleLabelEl = document.getElementById('theme-toggle-label');

  const modalEl = document.getElementById('project-modal');
  const modalSurfaceEl = document.getElementById('modal-surface');
  const modalCloseBtn = document.getElementById('modal-close');
  const modalCategoryEl = document.getElementById('modal-category');
  const modalTitleEl = document.getElementById('modal-title');
  const modalPriceEl = document.getElementById('modal-price');
  const modalDurationEl = document.getElementById('modal-duration');
  const modalStackEl = document.getElementById('modal-stack');
  const modalPreviewEl = document.getElementById('modal-preview');
  const modalNeededEl = document.getElementById('modal-needed');
  const modalDoneEl = document.getElementById('modal-done');
  const modalLinksEl = document.getElementById('modal-links');
  const modalDemoLinkEl = document.getElementById('modal-demo-link');
  const modalCodeLinkEl = document.getElementById('modal-code-link');

  let activeFilter = 'all';
  let lastFocusedTrigger = null;

  /**
   * Создаёт DOM-элемент с классом и текстовым содержимым.
   */
  function createEl(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /**
   * Создаёт SVG-элемент по указанному viewBox и пути.
   */
  function createSvgIcon(size, viewBox, paths) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('viewBox', viewBox);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('aria-hidden', 'true');

    paths.forEach((p) => {
      const el = document.createElementNS(svgNS, p.tag || 'path');
      Object.keys(p.attrs).forEach((attr) => {
        el.setAttribute(attr, p.attrs[attr]);
      });
      svg.appendChild(el);
    });
    return svg;
  }

  /**
   * Синхронизирует UI-состояние кнопки переключения темы.
   */
  function syncThemeUI() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    themeToggleBtn.setAttribute('aria-pressed', isDark ? 'true' : 'false');
    themeToggleLabelEl.textContent = isDark ? 'Светлая' : 'Тёмная';
  }

  /**
   * Переключает цветовую тему и сохраняет выбор.
   */
  function toggleTheme() {
    const isDark = document.documentElement.dataset.theme === 'dark';
    const nextTheme = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    try {
      localStorage.setItem('portfolio-theme', nextTheme);
    } catch (e) {}
    syncThemeUI();
  }

  /**
   * Обновляет позицию скользящего индикатора под активной вкладкой.
   */
  function updateTabIndicator(activeBtn) {
    if (!tabIndicatorEl || !activeBtn) return;
    const width = activeBtn.offsetWidth;
    const left = activeBtn.offsetLeft;
    tabIndicatorEl.style.width = `${width}px`;
    tabIndicatorEl.style.transform = `translateX(${left}px)`;
    tabIndicatorEl.classList.add('is-ready');
  }

  /**
   * Обновляет счётчики проектов на вкладках.
   */
  function updateCounts() {
    const counts = { all: projects.length, sites: 0, bots: 0, scripts: 0 };
    projects.forEach((item) => {
      if (Object.prototype.hasOwnProperty.call(counts, item.category)) {
        counts[item.category] += 1;
      }
    });

    Object.keys(counts).forEach((key) => {
      const badge = document.querySelector(`[data-count-for="${key}"]`);
      if (badge) badge.textContent = String(counts[key]);
    });
  }

  /**
   * Стилизованный мокап Telegram-бота (окно чата с карточкой заказа и кнопками).
   */
  function buildBotMockup(project) {
    const win = createEl('div', 'ui-window');

    const header = createEl('div', 'tg-header');
    const botId = createEl('div', 'tg-bot-id');

    const avatar = createEl('div', 'tg-avatar');
    avatar.appendChild(
      createSvgIcon(13, '0 0 16 16', [
        {
          attrs: {
            d: 'M14 2.5L2 7.2l4.2 1.6L11.5 5 7.7 9.6l3.7 2.8L14 2.5Z',
            stroke: 'currentColor',
            'stroke-width': '1.35',
            'stroke-linejoin': 'round'
          }
        }
      ])
    );

    const botMeta = createEl('div', 'tg-bot-meta');
    const isKwork = project.mockup === 'kwork-bot';
    botMeta.appendChild(createEl('span', 'tg-bot-name', isKwork ? 'Kwork Monitor' : project.title));
    botMeta.appendChild(
      createEl('span', 'tg-bot-status', isKwork ? 'онлайн · интервал 3 мин' : 'Telegram-бот · активен')
    );

    botId.append(avatar, botMeta);
    header.appendChild(botId);
    header.appendChild(
      createEl('span', 'tg-filter-pill', isKwork ? '4 000 – 25 000 ₽' : project.price)
    );

    const body = createEl('div', 'tg-chat-body');
    body.appendChild(
      createEl(
        'div',
        'tg-system-chip',
        isKwork ? 'Рубрики: 4 активны · SQLite без дублей' : (project.stack || []).slice(0, 3).join(' · ')
      )
    );

    const messageGroup = createEl('div', 'tg-message-group');
    const bubble = createEl('div', 'tg-bubble');

    const bubbleHead = createEl('div', 'tg-bubble-head');
    bubbleHead.appendChild(createEl('span', 'tg-order-tag', isKwork ? 'НОВЫЙ ПРОЕКТ' : 'УВЕДОМЛЕНИЕ'));
    bubbleHead.appendChild(createEl('span', 'tg-order-price', isKwork ? '12 000 ₽' : project.price));

    const orderTitle = createEl(
      'div',
      'tg-order-title',
      isKwork ? 'Разработка парсера каталога и выгрузка в Excel' : project.title
    );

    const lines = createEl('div', 'tg-order-lines');
    lines.appendChild(createEl('div', 'tg-skeleton-line'));
    lines.appendChild(createEl('div', 'tg-skeleton-line is-short'));

    bubble.append(bubbleHead, orderTitle, lines);

    const inlineRow = createEl('div', 'tg-inline-row');
    inlineRow.appendChild(createEl('div', 'tg-inline-btn', isKwork ? 'Бюджет от / до' : 'Настройки'));
    inlineRow.appendChild(
      createEl('div', 'tg-inline-btn is-accent', isKwork ? 'Открыть отклик ↗' : 'Перейти ↗')
    );

    messageGroup.append(bubble, inlineRow);
    body.appendChild(messageGroup);
    win.append(header, body);
    return win;
  }

  /**
   * Стилизованный мокап браузерного окна для сайтов и лендингов.
   */
  function buildSiteMockup(project) {
    const win = createEl('div', 'ui-window');

    const bar = createEl('div', 'browser-bar');
    const dots = createEl('div', 'browser-dots');
    dots.append(
      createEl('span', 'browser-dot'),
      createEl('span', 'browser-dot'),
      createEl('span', 'browser-dot')
    );

    const urlBox = createEl('div', 'browser-url');
    urlBox.appendChild(
      createSvgIcon(10, '0 0 14 14', [
        {
          tag: 'rect',
          attrs: {
            x: '3',
            y: '6',
            width: '8',
            height: '6',
            rx: '1.2',
            stroke: 'currentColor',
            'stroke-width': '1.2'
          }
        },
        {
          attrs: {
            d: 'M4.8 6V4.5a2.2 2.2 0 0 1 4.4 0V6',
            stroke: 'currentColor',
            'stroke-width': '1.2'
          }
        }
      ])
    );
    urlBox.appendChild(createEl('span', '', `${project.id || 'project'}.vercel.app`));
    bar.append(dots, urlBox);

    const body = createEl('div', 'browser-body');

    const nav = createEl('div', 'browser-nav');
    nav.appendChild(createEl('div', 'browser-brand'));
    const navLinks = createEl('div', 'browser-nav-links');
    navLinks.append(createEl('span'), createEl('span'), createEl('span'));
    nav.appendChild(navLinks);

    const hero = createEl('div', 'browser-hero');
    hero.appendChild(createEl('div', 'browser-hero-title', project.title));
    hero.appendChild(createEl('div', 'tg-skeleton-line is-short'));
    hero.appendChild(createEl('div', 'browser-hero-cta', (project.stack || []).slice(0, 2).join(' · ') || 'Web'));

    const cols = createEl('div', 'browser-cols');
    const col1 = createEl('div', 'browser-col-box');
    col1.append(createEl('div', 'tg-skeleton-line'), createEl('div', 'tg-skeleton-line is-short'));
    const col2 = createEl('div', 'browser-col-box');
    col2.append(createEl('div', 'tg-skeleton-line'), createEl('div', 'tg-skeleton-line is-short'));
    cols.append(col1, col2);

    body.append(nav, hero, cols);
    win.append(bar, body);
    return win;
  }

  /**
   * Стилизованный мокап окна скрипта/парсера.
   */
  function buildScriptMockup(project) {
    const win = createEl('div', 'ui-window');

    const header = createEl('div', 'script-header');
    header.appendChild(createEl('span', '', `${project.id || 'worker'}.py`));
    header.appendChild(createEl('span', 'script-status', 'DONE'));

    const body = createEl('div', 'script-body');
    const rows = [
      ['01 · Сбор источников', (project.stack || [])[0] || 'Python'],
      ['02 · Очистка и проверка', '0 дублей'],
      ['03 · Экспорт результата', project.duration]
    ];

    rows.forEach((row) => {
      const rowEl = createEl('div', 'script-log-row');
      rowEl.appendChild(createEl('span', 'script-log-step', row[0]));
      rowEl.appendChild(createEl('span', 'script-log-val', row[1]));
      body.appendChild(rowEl);
    });

    win.append(header, body);
    return win;
  }

  /**
   * Выбирает подходящий мокап по категории проекта.
   */
  function buildMockup(project) {
    if (project.category === 'bots' || project.mockup === 'kwork-bot') {
      return buildBotMockup(project);
    }
    if (project.category === 'sites') {
      return buildSiteMockup(project);
    }
    return buildScriptMockup(project);
  }

  /**
   * Заполняет контейнер превью (скриншот 16:10 поверх/вместо мокапа).
   */
  function renderPreviewInto(container, project) {
    container.innerHTML = '';

    const stage = createEl('div', 'preview-stage');

    if (project.image) {
      stage.classList.add('is-image');
      const img = document.createElement('img');
      img.src = project.image;
      img.alt = `Превью проекта: ${project.title}`;
      img.loading = 'eager';
      img.addEventListener('error', () => {
        stage.classList.remove('is-image');
        stage.innerHTML = '';
        stage.appendChild(buildMockup(project));
      });
      stage.appendChild(img);
    } else {
      stage.appendChild(buildMockup(project));
    }

    container.appendChild(stage);
  }

  /**
   * Создаёт карточку проекта.
   */
  function createProjectCard(project, index) {
    const card = createEl('article', 'project-card');
    card.style.animationDelay = `${Math.min(index * 45, 220)}ms`;

    const preview = createEl('div', 'card-preview');
    preview.setAttribute('role', 'button');
    preview.setAttribute('tabindex', '0');
    preview.setAttribute('aria-label', `Открыть подробности проекта ${project.title}`);
    renderPreviewInto(preview, project);
    preview.addEventListener('click', () => openProjectModal(project, preview));
    preview.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        openProjectModal(project, preview);
      }
    });

    const body = createEl('div', 'card-body');

    const topRow = createEl('div', 'card-top-row');
    const categoryEl = createEl('div', 'card-category');
    categoryEl.appendChild(createEl('span', 'category-dot'));
    categoryEl.appendChild(createEl('span', '', CATEGORY_NAMES[project.category] || 'Проект'));

    const badges = createEl('div', 'card-badges');
    badges.appendChild(createEl('span', 'badge-price', project.price));
    badges.appendChild(createEl('span', 'badge-duration', project.duration));

    topRow.append(categoryEl, badges);

    const titleEl = createEl('h2', 'card-title', project.title);
    titleEl.addEventListener('click', () => openProjectModal(project, moreBtn));

    const summaryEl = createEl('p', 'card-summary', project.summary);

    const stackWrap = createEl('div', 'card-stack');
    (project.stack || []).forEach((tech) => {
      stackWrap.appendChild(createEl('span', 'stack-chip', tech));
    });

    const footer = createEl('div', 'card-footer');
    if (project.demoUrl && project.demoUrl.trim()) {
      const demoLink = createEl('a', 'demo-btn');
      demoLink.href = project.demoUrl.trim();
      demoLink.target = '_blank';
      demoLink.rel = 'noopener noreferrer';
      demoLink.appendChild(createEl('span', '', 'Открыть демо'));
      demoLink.appendChild(
        createSvgIcon(12, '0 0 14 14', [
          {
            attrs: {
              d: 'M4 10L10 4M10 4H5M10 4V9',
              stroke: 'currentColor',
              'stroke-width': '1.45',
              'stroke-linecap': 'round',
              'stroke-linejoin': 'round'
            }
          }
        ])
      );
      footer.appendChild(demoLink);
    }

    const moreBtn = createEl('button', 'more-btn');
    moreBtn.type = 'button';
    moreBtn.appendChild(createEl('span', '', 'Подробнее'));
    moreBtn.appendChild(
      createSvgIcon(13, '0 0 14 14', [
        {
          attrs: {
            d: 'M3 7H11M11 7L7.5 3.5M11 7L7.5 10.5',
            stroke: 'currentColor',
            'stroke-width': '1.4',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }
        }
      ])
    );
    moreBtn.addEventListener('click', () => openProjectModal(project, moreBtn));

    footer.appendChild(moreBtn);
    body.append(topRow, titleEl, summaryEl, stackWrap, footer);
    card.append(preview, body);
    return card;
  }

  /**
   * Отрисовывает сетку проектов для активной вкладки.
   */
  function renderGrid() {
    const filtered =
      activeFilter === 'all'
        ? projects
        : projects.filter((item) => item.category === activeFilter);

    gridEl.innerHTML = '';

    if (filtered.length === 0) {
      gridEl.hidden = true;
      emptyStateEl.hidden = false;
      const categoryTitle = CATEGORY_NAMES[activeFilter] || 'Выбранная категория';
      emptyTextEl.textContent = `В разделе «${categoryTitle}» пока нет опубликованных работ.`;
      return;
    }

    gridEl.hidden = false;
    emptyStateEl.hidden = true;

    const fragment = document.createDocumentFragment();
    filtered.forEach((project, index) => {
      fragment.appendChild(createProjectCard(project, index));
    });
    gridEl.appendChild(fragment);
  }

  /**
   * Переключает активную вкладку, сдвигает индикатор и перерисовывает сетку.
   */
  function setActiveFilter(filterKey) {
    activeFilter = filterKey;
    let selectedBtn = null;

    tabButtons.forEach((btn) => {
      const isSelected = btn.dataset.filter === filterKey;
      btn.setAttribute('aria-selected', isSelected ? 'true' : 'false');
      btn.setAttribute('tabindex', isSelected ? '0' : '-1');
      if (isSelected) {
        selectedBtn = btn;
        gridEl.setAttribute('aria-labelledby', btn.id);
      }
    });

    if (selectedBtn) {
      updateTabIndicator(selectedBtn);
      selectedBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

    renderGrid();
  }

  /**
   * Открывает модальное окно с разбором проекта.
   */
  function openProjectModal(project, triggerEl) {
    lastFocusedTrigger = triggerEl || document.activeElement;

    modalCategoryEl.textContent = CATEGORY_NAMES[project.category] || 'Проект';
    modalTitleEl.textContent = project.title;
    modalPriceEl.textContent = project.price;
    modalDurationEl.textContent = project.duration;
    modalStackEl.textContent = (project.stack || []).join(' · ');

    renderPreviewInto(modalPreviewEl, project);
    modalNeededEl.textContent = project.needed || project.summary;

    modalDoneEl.innerHTML = '';
    const doneItems = Array.isArray(project.done) ? project.done : [];
    doneItems.forEach((line) => {
      const li = document.createElement('li');
      li.textContent = line;
      modalDoneEl.appendChild(li);
    });

    const hasDemo = Boolean(project.demoUrl && project.demoUrl.trim());
    const hasCode = Boolean(project.codeUrl && project.codeUrl.trim());

    modalDemoLinkEl.hidden = !hasDemo;
    if (hasDemo) modalDemoLinkEl.href = project.demoUrl.trim();

    modalCodeLinkEl.hidden = !hasCode;
    if (hasCode) modalCodeLinkEl.href = project.codeUrl.trim();

    modalLinksEl.hidden = !(hasDemo || hasCode);

    document.body.style.overflow = 'hidden';
    modalEl.showModal();
    modalCloseBtn.focus();
  }

  /**
   * Закрывает модальное окно.
   */
  function closeProjectModal() {
    if (modalEl.open) {
      modalEl.close();
    }
  }

  themeToggleBtn.addEventListener('click', toggleTheme);

  tabButtons.forEach((btn, index) => {
    btn.addEventListener('click', () => {
      setActiveFilter(btn.dataset.filter);
    });

    btn.addEventListener('keydown', (event) => {
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabButtons.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabButtons.length - 1;

      if (nextIndex !== null) {
        event.preventDefault();
        const nextBtn = tabButtons[nextIndex];
        nextBtn.focus();
        setActiveFilter(nextBtn.dataset.filter);
      }
    });
  });

  resetFilterBtn.addEventListener('click', () => {
    setActiveFilter('all');
    const allTab = document.getElementById('tab-all');
    if (allTab) allTab.focus();
  });

  modalCloseBtn.addEventListener('click', closeProjectModal);

  modalEl.addEventListener('click', (event) => {
    if (!modalSurfaceEl.contains(event.target)) {
      closeProjectModal();
    }
  });

  modalEl.addEventListener('close', () => {
    document.body.style.overflow = '';
    if (lastFocusedTrigger && typeof lastFocusedTrigger.focus === 'function') {
      lastFocusedTrigger.focus();
    }
  });

  window.addEventListener('resize', () => {
    const current = filterBarEl.querySelector('[aria-selected="true"]');
    updateTabIndicator(current);
  });

  syncThemeUI();
  updateCounts();
  renderGrid();

  const initialTab = filterBarEl.querySelector('[aria-selected="true"]');
  requestAnimationFrame(() => updateTabIndicator(initialTab));
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      const current = filterBarEl.querySelector('[aria-selected="true"]');
      updateTabIndicator(current);
    });
  }
})();
