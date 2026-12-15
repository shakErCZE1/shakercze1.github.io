/**
 * Живая веб-витрина мониторинга заказов (данные из реальной SQLite-базы бота).
 * Работает как по HTTP(S) через ./data/live_feed.json, так и локально с fallback на window.LIVE_FEED_FALLBACK.
 */

(function () {
  const SOURCE_CLASS_MAP = {
    kwork: 'src-kwork',
    fl: 'src-fl',
    work24: 'src-work24',
    workspace: 'src-workspace',
    tg: 'src-tg',
    other: 'src-other',
  };

  const state = {
    stats: null,
    allItems: [],
    filteredItems: [],
    selectedId: null,
    activeSource: 'all',
    searchQuery: '',
    stopWordsRaw: '',
    minBudget: 0,
    hideZeroHire: false,
    stopFilteredCount: 0,
  };

  const el = {
    updatedBadge: document.getElementById('updatedBadge'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiTotalSub: document.getElementById('kpiTotalSub'),
    kpiSources: document.getElementById('kpiSources'),
    kpiLatest: document.getElementById('kpiLatest'),
    kpiExportedSub: document.getElementById('kpiExportedSub'),
    kpiInterval: document.getElementById('kpiInterval'),
    sourceTabs: document.getElementById('sourceTabs'),
    searchInput: document.getElementById('searchInput'),
    stopWordsInput: document.getElementById('stopWordsInput'),
    budgetGroup: document.getElementById('budgetGroup'),
    hideZeroHireCheck: document.getElementById('hideZeroHireCheck'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),
    feedHeading: document.getElementById('feedHeading'),
    stopFilteredBadge: document.getElementById('stopFilteredBadge'),
    feedList: document.getElementById('feedList'),
    emptyFeed: document.getElementById('emptyFeed'),
    tgSourceLine: document.getElementById('tgSourceLine'),
    tgTitle: document.getElementById('tgTitle'),
    tgBudget: document.getElementById('tgBudget'),
    tgTime: document.getElementById('tgTime'),
    tgSummary: document.getElementById('tgSummary'),
    tgExtraMeta: document.getElementById('tgExtraMeta'),
    tgOriginalLink: document.getElementById('tgOriginalLink'),
    btnExportCsv: document.getElementById('btnExportCsv'),
    btnExportJson: document.getElementById('btnExportJson'),
  };

  function createNode(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function parseStopWords(raw) {
    return (raw || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }

  function renderStats() {
    const st = state.stats || {};
    el.updatedBadge.textContent = st.exported_at
      ? `Снимок базы: ${st.exported_at} (${st.timezone || 'UTC+7'})`
      : 'Данные загружены';

    el.kpiTotal.textContent = String(st.total_processed ?? state.allItems.length);
    el.kpiTotalSub.textContent = `${st.total_kwork_seen || 0} Kwork + ${st.total_external_leads || 0} внешние`;
    el.kpiSources.textContent = String(st.active_sources_count || 7);
    el.kpiLatest.textContent = st.latest_event_at || '—';
    el.kpiExportedSub.textContent = `экспорт в ${st.exported_at || '—'}`;
    if (st.intervals) el.kpiInterval.textContent = st.intervals;
  }

  function updateTabCounts() {
    const search = state.searchQuery.trim().toLowerCase();
    const stopWords = parseStopWords(state.stopWordsRaw);
    const counts = { all: 0, kwork: 0, fl: 0, work24: 0, workspace: 0, tg: 0 };

    state.allItems.forEach((item) => {
      const hay = `${item.title} ${item.summary} ${item.source_label}`.toLowerCase();
      if (search && !hay.includes(search)) return;
      if (stopWords.some((w) => hay.includes(w))) return;
      if (state.minBudget > 0 && (item.budget_num || 0) < state.minBudget) return;
      if (state.hideZeroHire && item.source_group === 'kwork' && (item.hired_percent || 0) === 0) return;

      counts.all += 1;
      if (Object.prototype.hasOwnProperty.call(counts, item.source_group)) {
        counts[item.source_group] += 1;
      }
    });

    Object.keys(counts).forEach((key) => {
      const span = document.querySelector(`[data-cnt="${key}"]`);
      if (span) span.textContent = String(counts[key]);
    });
  }

  function applyFilters() {
    const search = state.searchQuery.trim().toLowerCase();
    const stopWords = parseStopWords(state.stopWordsRaw);
    let stopHits = 0;

    const list = state.allItems.filter((item) => {
      if (state.activeSource !== 'all' && item.source_group !== state.activeSource) {
        return false;
      }
      const hay = `${item.title} ${item.summary} ${item.source_label}`.toLowerCase();
      if (search && !hay.includes(search)) {
        return false;
      }
      if (stopWords.length > 0 && stopWords.some((w) => hay.includes(w))) {
        stopHits += 1;
        return false;
      }
      if (state.minBudget > 0 && (item.budget_num || 0) < state.minBudget) {
        return false;
      }
      if (state.hideZeroHire && item.source_group === 'kwork' && (item.hired_percent || 0) === 0) {
        return false;
      }
      return true;
    });

    state.filteredItems = list;
    state.stopFilteredCount = stopHits;

    if (!list.some((x) => x.id === state.selectedId)) {
      state.selectedId = list.length > 0 ? list[0].id : null;
    }

    updateTabCounts();
    renderFeed();
    renderTelegramPreview();
  }

  function renderTelegramPreview() {
    const item = state.filteredItems.find((x) => x.id === state.selectedId) || state.filteredItems[0];
    if (!item) {
      el.tgSourceLine.textContent = 'Нет выбранного заказа';
      el.tgTitle.textContent = 'Ничего не подходит под фильтр';
      el.tgBudget.textContent = '—';
      el.tgTime.textContent = '—';
      el.tgSummary.textContent = 'Измените параметры фильтра слева, чтобы увидеть карточку уведомления.';
      el.tgExtraMeta.textContent = '';
      el.tgOriginalLink.href = '#';
      return;
    }

    el.tgSourceLine.textContent = `Новый заказ · ${item.source_label}`;
    el.tgTitle.textContent = item.title;
    el.tgBudget.textContent = `Бюджет: ${item.budget_label}`;
    el.tgTime.textContent = item.published_label || '';
    el.tgSummary.textContent = item.summary || 'Описание доступно по ссылке заказа.';

    const parts = [];
    if (item.category && item.category !== item.source_label) parts.push(item.category);
    if (item.offers_count !== null && item.offers_count !== undefined) parts.push(`Откликов: ${item.offers_count}`);
    if (item.hired_percent !== null && item.hired_percent !== undefined) parts.push(`Найм: ${item.hired_percent}%`);
    if (item.fit_score) parts.push(`Скоринг: ${item.fit_score}/100`);
    el.tgExtraMeta.textContent = parts.join(' · ');

    el.tgOriginalLink.href = item.url && item.url.startsWith('http') ? item.url : 'https://t.me/KworkMonitoriBot?start=demo';
  }

  function renderFeed() {
    el.feedList.innerHTML = '';
    el.feedHeading.textContent = `Живая лента заявок (${state.filteredItems.length} из ${state.allItems.length})`;

    if (state.stopFilteredCount > 0) {
      el.stopFilteredBadge.hidden = false;
      el.stopFilteredBadge.textContent = `Отсеяно стоп-словами: ${state.stopFilteredCount}`;
    } else {
      el.stopFilteredBadge.hidden = true;
    }

    if (state.filteredItems.length === 0) {
      el.emptyFeed.hidden = false;
      return;
    }
    el.emptyFeed.hidden = true;

    const fragment = document.createDocumentFragment();
    state.filteredItems.forEach((item) => {
      const card = createNode('article', 'lead-card');
      if (item.id === state.selectedId) card.classList.add('is-selected');

      const top = createNode('div', 'lead-top');
      const topLeft = createNode('div', 'lead-top-left');
      const badgeCls = SOURCE_CLASS_MAP[item.source_group] || 'src-other';
      topLeft.appendChild(createNode('span', `src-badge ${badgeCls}`, item.source_label));
      topLeft.appendChild(createNode('span', 'lead-time', item.published_label || ''));
      top.appendChild(topLeft);
      top.appendChild(createNode('span', 'lead-budget', item.budget_label || 'По договорённости'));
      card.appendChild(top);

      card.appendChild(createNode('h3', 'lead-title', item.title));
      card.appendChild(createNode('p', 'lead-desc', item.summary));

      const bottom = createNode('div', 'lead-bottom');
      const tags = createNode('div', 'lead-meta-tags');

      if (item.source_group === 'kwork') {
        if (item.category) tags.appendChild(createNode('span', 'meta-chip', item.category));
        if (item.offers_count !== null) tags.appendChild(createNode('span', 'meta-chip', `Откликов: ${item.offers_count}`));
        if (item.hired_percent !== null) tags.appendChild(createNode('span', 'meta-chip', `Найм: ${item.hired_percent}%`));
        if (item.fit_score) tags.appendChild(createNode('span', 'meta-chip meta-chip-score', `Fit ${item.fit_score}/100`));
      } else {
        tags.appendChild(createNode('span', 'meta-chip', 'SQLite дедупликация'));
      }
      bottom.appendChild(tags);

      const actions = createNode('div', 'lead-actions');
      if (item.url && item.url.startsWith('http')) {
        const link = createNode('a', 'card-link-btn', 'Открыть заказ →');
        link.href = item.url;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.addEventListener('click', (ev) => ev.stopPropagation());
        actions.appendChild(link);
      }
      bottom.appendChild(actions);
      card.appendChild(bottom);

      card.addEventListener('click', () => {
        state.selectedId = item.id;
        renderFeed();
        renderTelegramPreview();
      });

      fragment.appendChild(card);
    });

    el.feedList.appendChild(fragment);
  }

  function resetAllFilters() {
    state.activeSource = 'all';
    state.searchQuery = '';
    state.stopWordsRaw = '';
    state.minBudget = 0;
    state.hideZeroHire = false;

    el.searchInput.value = '';
    el.stopWordsInput.value = '';
    el.hideZeroHireCheck.checked = false;

    el.sourceTabs.querySelectorAll('.source-tab').forEach((btn) => {
      const active = btn.dataset.source === 'all';
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    el.budgetGroup.querySelectorAll('.budget-pill').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.budget === '0');
    });

    applyFilters();
  }

  function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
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
    const headers = ['Площадка', 'Дата', 'Бюджет', 'Заголовок', 'Ссылка'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = state.filteredItems.map((it) =>
      [it.source_label, it.published_label, it.budget_label, it.title, it.url].map(escapeCsv).join(';')
    );
    const csv = '\uFEFF' + [headers.map(escapeCsv).join(';'), ...rows].join('\r\n');
    downloadFile('leads-monitor-export.csv', csv, 'text/csv;charset=utf-8;');
  }

  function exportJson() {
    const payload = {
      exported_from: 'Leads Monitor Live Showcase',
      count: state.filteredItems.length,
      items: state.filteredItems,
    };
    downloadFile('leads-monitor-export.json', JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;');
  }

  function bindEvents() {
    el.sourceTabs.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.source-tab');
      if (!btn) return;
      state.activeSource = btn.dataset.source || 'all';
      el.sourceTabs.querySelectorAll('.source-tab').forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      applyFilters();
    });

    el.budgetGroup.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.budget-pill');
      if (!btn) return;
      state.minBudget = Number(btn.dataset.budget || 0);
      el.budgetGroup.querySelectorAll('.budget-pill').forEach((b) => {
        b.classList.toggle('is-active', b === btn);
      });
      applyFilters();
    });

    el.searchInput.addEventListener('input', (ev) => {
      state.searchQuery = ev.target.value || '';
      applyFilters();
    });

    el.stopWordsInput.addEventListener('input', (ev) => {
      state.stopWordsRaw = ev.target.value || '';
      applyFilters();
    });

    el.hideZeroHireCheck.addEventListener('change', (ev) => {
      state.hideZeroHire = Boolean(ev.target.checked);
      applyFilters();
    });

    el.resetFiltersBtn.addEventListener('click', resetAllFilters);
    el.emptyResetBtn.addEventListener('click', resetAllFilters);
    el.btnExportCsv.addEventListener('click', exportCsv);
    el.btnExportJson.addEventListener('click', exportJson);
  }

  async function loadFeed() {
    let data = null;
    try {
      const resp = await fetch(`./data/live_feed.json?t=${Date.now()}`, { cache: 'no-store' });
      if (resp.ok) {
        data = await resp.json();
      }
    } catch (e) {
      // Локальный fallback для открытия через file:// или офлайн-режима
    }

    if (!data && window.LIVE_FEED_FALLBACK) {
      data = window.LIVE_FEED_FALLBACK;
    }

    if (!data) {
      el.updatedBadge.textContent = 'Нет данных ленты';
      return;
    }

    state.stats = data.stats || {};
    state.allItems = Array.isArray(data.items) ? data.items : [];
    renderStats();
    applyFilters();
  }

  bindEvents();
  loadFeed();
})();
