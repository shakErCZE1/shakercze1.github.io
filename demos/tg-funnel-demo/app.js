/**
 * Логика веб-симулятора 2-веточной Telegram-воронки «Вектор Роста».
 */

(() => {
  "use strict";

  const BRANCHES = {
    launch: {
      title: "Запуск с нуля",
      questions: [
        {
          prompt: "Шаг 1 из 3 (Запуск с нуля).\nКакой у вас сейчас статус проекта?",
          options: [
            "Идея без первых продаж",
            "Есть продукт, нужен трафик",
            "Собираю первую воронку",
          ],
        },
        {
          prompt: "Шаг 2 из 3.\nКакая главная цель на ближайшие 30 дней?",
          options: [
            "Получить первые 20 заявок",
            "Упаковать лид-магнит и бота",
            "Настроить тестовую рекламу",
          ],
        },
        {
          prompt: "Шаг 3 из 3.\nКакой стартовый бюджет на трафик планируете?",
          options: [
            "До 30 000 руб.",
            "30 000 – 80 000 руб.",
            "От 80 000 руб.",
          ],
        },
      ],
    },
    scale: {
      title: "Масштабирование бизнеса",
      questions: [
        {
          prompt: "Шаг 1 из 3 (Масштабирование бизнеса).\nКакой текущий объём заявок в месяц?",
          options: [
            "30–100 заявок",
            "100–300 заявок",
            "Более 300 заявок",
          ],
        },
        {
          prompt: "Шаг 2 из 3.\nГде сейчас теряется больше всего конверсии?",
          options: [
            "Лиды не доходят до созвона",
            "Ручная обработка менеджерами",
            "Нет системного дожима базы",
          ],
        },
        {
          prompt: "Шаг 3 из 3.\nКакой ключевой KPI ставите команде?",
          options: [
            "Снизить стоимость лида (CPL)",
            "Поднять конверсию в оплату",
            "Автоматизировать квалификацию",
          ],
        },
      ],
    },
  };

  const els = {
    workspace: document.querySelector(".workspace"),
    tabChat: document.getElementById("tab-chat"),
    tabAdmin: document.getElementById("tab-admin"),
    btnReset: document.getElementById("btn-reset"),
    btnSubOn: document.getElementById("sub-btn-subscribed"),
    btnSubOff: document.getElementById("sub-btn-unsubscribed"),
    btnSim24h: document.getElementById("btn-sim-24h"),
    timerBadge: document.getElementById("timer-status-badge"),
    chatSubIndicator: document.getElementById("chat-sub-indicator"),
    leadStatus: document.getElementById("lead-status"),
    leadBranch: document.getElementById("lead-branch"),
    leadProgress: document.getElementById("lead-progress"),
    leadContact: document.getElementById("lead-contact"),
    leadFollowupState: document.getElementById("lead-followup-state"),
    nodeLaunchMeta: document.getElementById("node-launch-meta"),
    nodeScaleMeta: document.getElementById("node-scale-meta"),
    nodeSubMeta: document.getElementById("node-sub-meta"),
    nodeFollowupMeta: document.getElementById("node-followup-meta"),
    eventLog: document.getElementById("event-log"),
    logCount: document.getElementById("log-count"),
    chatMessages: document.getElementById("chat-messages"),
    chatForm: document.getElementById("chat-form"),
    chatInput: document.getElementById("chat-input"),
    btnQuickStart: document.getElementById("btn-quick-start"),
  };

  const state = createInitialState();

  function createInitialState() {
    return {
      started: false,
      branch: null,
      quizStep: 0,
      answers: [],
      inSubCheck: false,
      pdfReceived: false,
      followupSent: false,
      followupCancelled: false,
      leadSubmitted: false,
      leadStatusLabel: "Ожидание старта",
      contactName: "",
      contactInfo: "",
      isSubscribed: true,
      activeNode: null,
      completedNodes: new Set(),
      logs: [],
      consultFormOpen: false,
    };
  }

  function formatTime() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function formatLogTime() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    const ss = String(now.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  function addLog(text, level = "info") {
    state.logs.unshift({
      time: formatLogTime(),
      text,
      level,
    });
    renderLogs();
  }

  function renderLogs() {
    els.eventLog.innerHTML = "";
    state.logs.forEach((entry) => {
      const li = document.createElement("li");
      li.className = `log-entry is-${entry.level}`;

      const timeSpan = document.createElement("span");
      timeSpan.className = "log-time";
      timeSpan.textContent = entry.time;

      const textSpan = document.createElement("span");
      textSpan.className = "log-text";
      textSpan.textContent = entry.text;

      li.append(timeSpan, textSpan);
      els.eventLog.appendChild(li);
    });

    const total = state.logs.length;
    els.logCount.textContent =
      total === 1 ? "1 запись" : total < 5 ? `${total} записи` : `${total} записей`;
  }

  function setMobileView(view) {
    els.workspace.dataset.mobileView = view;
    const isChat = view === "chat";
    els.tabChat.classList.toggle("is-active", isChat);
    els.tabAdmin.classList.toggle("is-active", !isChat);
    els.tabChat.setAttribute("aria-selected", String(isChat));
    els.tabAdmin.setAttribute("aria-selected", String(!isChat));
  }

  function setSubscriptionState(isSubscribed, logChange = true) {
    state.isSubscribed = isSubscribed;
    els.btnSubOn.classList.toggle("is-active", isSubscribed);
    els.btnSubOff.classList.toggle("is-active", !isSubscribed);
    els.btnSubOn.setAttribute("aria-pressed", String(isSubscribed));
    els.btnSubOff.setAttribute("aria-pressed", String(!isSubscribed));

    els.chatSubIndicator.textContent = isSubscribed
      ? "Канал: подписан"
      : "Канал: не подписан";
    els.chatSubIndicator.className = `sub-badge ${isSubscribed ? "is-on" : "is-off"}`;
    els.nodeSubMeta.textContent = isSubscribed
      ? "Участник канала (OK)"
      : "Нет подписки (блокировка)";

    if (logChange) {
      addLog(
        isSubscribed
          ? "Тумблер подписки: клиент подписан на @vector_rosta_demo_ch"
          : "Тумблер подписки: подписка на @vector_rosta_demo_ch отсутствует",
        isSubscribed ? "success" : "warn"
      );
    }
  }

  function renderDiagramAndAdmin() {
    // Подсветка узлов блок-схемы
    document.querySelectorAll(".flow-node").forEach((nodeEl) => {
      const key = nodeEl.dataset.node;
      nodeEl.classList.remove("is-active", "is-done", "is-cancelled");

      if (key === "followup_24h" && state.followupCancelled) {
        nodeEl.classList.add("is-cancelled");
        return;
      }
      if (state.activeNode === key) {
        nodeEl.classList.add("is-active");
      } else if (state.completedNodes.has(key)) {
        nodeEl.classList.add("is-done");
      }
    });

    const launchCount = state.branch === "launch" ? state.answers.length : 0;
    const scaleCount = state.branch === "scale" ? state.answers.length : 0;
    els.nodeLaunchMeta.textContent = `Квиз • ${launchCount}/3`;
    els.nodeScaleMeta.textContent = `Квиз • ${scaleCount}/3`;

    // Статус лида
    els.leadStatus.textContent = state.leadStatusLabel;
    els.leadStatus.className = "status-pill " + getStatusPillClass(state.leadStatusLabel);

    // Детали мини-админки
    els.leadBranch.textContent = state.branch ? BRANCHES[state.branch].title : "Не выбрана";
    els.leadProgress.textContent = `${state.answers.length} / 3`;
    els.leadContact.textContent = state.leadSubmitted
      ? `${state.contactName} (${state.contactInfo})`
      : "—";

    // Статус 24-часового таймера
    if (state.followupCancelled) {
      els.timerBadge.textContent = "Автодожим отменён";
      els.timerBadge.className = "status-pill pill-danger";
      els.leadFollowupState.textContent = "Отменён (заявка)";
      els.nodeFollowupMeta.textContent = "Отменён после заявки";
    } else if (state.followupSent) {
      els.timerBadge.textContent = "Дожим отправлен";
      els.timerBadge.className = "status-pill pill-warn";
      els.leadFollowupState.textContent = "Отправлен (+24ч)";
      els.nodeFollowupMeta.textContent = "Сообщение доставлено";
    } else if (state.started) {
      els.timerBadge.textContent = "Таймер 24ч активен";
      els.timerBadge.className = "status-pill pill-info";
      els.leadFollowupState.textContent = "Ожидает +24ч";
      els.nodeFollowupMeta.textContent = "Запланирован через 24ч";
    } else {
      els.timerBadge.textContent = "Ожидание старта";
      els.timerBadge.className = "status-pill pill-neutral";
      els.leadFollowupState.textContent = "Не запущен";
      els.nodeFollowupMeta.textContent = "Ожидает старта";
    }
  }

  function getStatusPillClass(label) {
    switch (label) {
      case "В процессе":
        return "pill-info";
      case "PDF получен":
        return "pill-success";
      case "Дожим отправлен":
        return "pill-warn";
      case "Заявка оставлена":
        return "pill-success";
      default:
        return "pill-neutral";
    }
  }

  function scrollToBottom() {
    els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  function renderWelcomeScreen() {
    els.chatMessages.innerHTML = "";
    const card = document.createElement("div");
    card.className = "welcome-card";
    card.innerHTML = `
      <h3>Демо-бот воронки «Вектор Роста»</h3>
      <p>Нажмите <strong>/start</strong>, чтобы пройти сценарий клиента и увидеть работу 2 веток, проверки подписки и триггера +24 часа.</p>
      <ul class="welcome-list">
        <li>Выбор одной из 2 веток: «Запуск с нуля» или «Масштабирование бизнеса»</li>
        <li>Короткий квиз из 3 вопросов на инлайн-кнопках</li>
        <li>Проверка подписки на канал с выдачей реального <code>assets/guide.pdf</code></li>
        <li>Автодожим +24 часа и отмена дожима после заявки</li>
      </ul>
      <button type="button" id="btn-start-bot" class="btn btn-primary btn-full">/start — Запустить бота</button>
    `;
    els.chatMessages.appendChild(card);

    card.querySelector("#btn-start-bot").addEventListener("click", () => startFunnel());
  }

  function appendDateDivider(text, isFollowup = false) {
    const div = document.createElement("div");
    div.className = `date-divider${isFollowup ? " is-followup" : ""}`;
    div.textContent = text;
    els.chatMessages.appendChild(div);
  }

  function appendUserMessage(text) {
    const row = document.createElement("div");
    row.className = "msg-row is-user";

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";

    const p = document.createElement("p");
    p.className = "msg-text";
    p.textContent = text;

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.textContent = `${formatTime()} ✓✓`;

    bubble.append(p, meta);
    row.appendChild(bubble);
    els.chatMessages.appendChild(row);
    scrollToBottom();
  }

  function appendBotMessage({
    text,
    buttons = [],
    lockAfterClick = true,
    includePdfCard = false,
    includeConsultForm = false,
  }) {
    const row = document.createElement("div");
    row.className = "msg-row is-bot";

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";

    const p = document.createElement("p");
    p.className = "msg-text";
    p.textContent = text;
    bubble.appendChild(p);

    if (includePdfCard) {
      const pdfCard = document.createElement("div");
      pdfCard.className = "pdf-card";
      pdfCard.innerHTML = `
        <div class="pdf-file-row">
          <div class="pdf-icon">PDF</div>
          <div class="pdf-meta">
            <strong>Vector_Rosta_Guide.pdf</strong>
            <span>Практический гайд • 2 стр. • assets/guide.pdf</span>
          </div>
        </div>
        <div class="pdf-actions">
          <a href="assets/guide.pdf" download="Vector_Rosta_Guide.pdf" id="btn-download-pdf" class="pdf-download-btn">
            Скачать PDF-гайд
          </a>
          <a href="assets/guide.pdf" target="_blank" rel="noopener" class="pdf-preview-link">
            Открыть
          </a>
        </div>
      `;
      pdfCard.querySelector("#btn-download-pdf").addEventListener("click", () => {
        addLog("Клиент нажал скачивание файла assets/guide.pdf", "success");
      });
      bubble.appendChild(pdfCard);
    }

    if (includeConsultForm) {
      const form = buildConsultForm();
      bubble.appendChild(form);
    }

    const meta = document.createElement("div");
    meta.className = "msg-meta";
    meta.textContent = formatTime();
    bubble.appendChild(meta);
    row.appendChild(bubble);

    if (buttons.length > 0) {
      const kb = document.createElement("div");
      kb.className = "inline-kb";
      buttons.forEach((btnCfg) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "inline-btn";
        btn.textContent = btnCfg.label;
        if (btnCfg.action) {
          btn.dataset.action = btnCfg.action;
        }
        btn.addEventListener("click", () => {
          if (lockAfterClick && !btnCfg.keepActive) {
            kb.querySelectorAll(".inline-btn").forEach((b) => {
              b.disabled = true;
            });
            btn.classList.add("is-picked");
          }
          btnCfg.onClick(btn, kb);
        });
        kb.appendChild(btn);
      });
      row.appendChild(kb);
    }

    els.chatMessages.appendChild(row);
    scrollToBottom();
    return row;
  }

  function startFunnel() {
    const prevSub = state.isSubscribed;
    Object.assign(state, createInitialState());
    state.isSubscribed = prevSub;
    state.started = true;
    state.leadStatusLabel = "В процессе";
    state.activeNode = "start";

    els.chatMessages.innerHTML = "";
    appendDateDivider("Сегодня");
    appendUserMessage("/start");

    addLog("Команда /start: создана или обновлена запись лида в SQLite (без дублей)");

    appendBotMessage({
      text:
        "Здравствуйте! Вы в демо-воронке агентства «Вектор Роста».\n\n" +
        "За 1 минуту подберём сценарий внедрения и откроем практический PDF-гайд «Система управляемого потока заявок».\n\n" +
        "Выберите ваш текущий этап:",
      buttons: [
        {
          label: "Запуск с нуля",
          onClick: () => selectBranch("launch"),
        },
        {
          label: "Масштабирование бизнеса",
          onClick: () => selectBranch("scale"),
        },
      ],
    });

    renderDiagramAndAdmin();
  }

  function selectBranch(branchKey) {
    state.branch = branchKey;
    state.quizStep = 1;
    state.answers = [];
    state.completedNodes.add("start");
    state.activeNode = branchKey === "launch" ? "branch_launch" : "branch_scale";

    const branchData = BRANCHES[branchKey];
    appendUserMessage(branchData.title);
    addLog(`Выбрана ветка воронки: «${branchData.title}»`);

    askQuizQuestion(branchKey, 1);
    renderDiagramAndAdmin();
  }

  function askQuizQuestion(branchKey, stepNum) {
    const qData = BRANCHES[branchKey].questions[stepNum - 1];
    const prefix = stepNum === 1 ? `Выбран трек: «${BRANCHES[branchKey].title}».\n\n` : "";

    appendBotMessage({
      text: prefix + qData.prompt,
      buttons: qData.options.map((optionText) => ({
        label: optionText,
        onClick: () => handleQuizAnswer(branchKey, stepNum, optionText),
      })),
    });
  }

  function handleQuizAnswer(branchKey, stepNum, answerText) {
    appendUserMessage(answerText);
    state.answers.push(answerText);
    addLog(`Квиз (${stepNum}/3): сохранён ответ «${answerText}»`);

    if (stepNum < 3) {
      state.quizStep = stepNum + 1;
      askQuizQuestion(branchKey, stepNum + 1);
      renderDiagramAndAdmin();
      return;
    }

    const branchNode = branchKey === "launch" ? "branch_launch" : "branch_scale";
    state.completedNodes.add(branchNode);
    state.activeNode = "sub_check";
    state.inSubCheck = true;

    appendBotMessage({
      text:
        "Ответы зафиксированы.\n\n" +
        "Чтобы получить PDF-гайд «Система управляемого потока заявок», подпишитесь на канал " +
        "@vector_rosta_demo_ch и нажмите «Проверить подписку».",
      lockAfterClick: false,
      buttons: [
        {
          label: "Проверить подписку",
          action: "check-sub",
          keepActive: true,
          onClick: (btn, kb) => handleSubscriptionCheck(btn, kb),
        },
      ],
    });

    renderDiagramAndAdmin();
  }

  function disableButtonsByAction(action) {
    els.chatMessages.querySelectorAll(`.inline-btn[data-action="${action}"]`).forEach((b) => {
      b.disabled = true;
    });
  }

  function handleSubscriptionCheck(btn, kb) {
    if (state.pdfReceived) {
      disableButtonsByAction("check-sub");
      return;
    }

    appendUserMessage("Проверить подписку");

    if (!state.isSubscribed) {
      addLog(
        "Проверка подписки getChatMember: статус left — доступ к PDF заблокирован",
        "warn"
      );
      appendBotMessage({
        text:
          "Подписка на канал @vector_rosta_demo_ch не обнаружена.\n\n" +
          "Переключите тумблер в панели слева в положение «Подписан» (имитация подписки) и нажмите кнопку ниже.",
        lockAfterClick: false,
        buttons: [
          {
            label: "Проверить подписку",
            action: "check-sub",
            keepActive: true,
            onClick: (retryBtn, retryKb) => handleSubscriptionCheck(retryBtn, retryKb),
          },
        ],
      });
      renderDiagramAndAdmin();
      return;
    }

    disableButtonsByAction("check-sub");
    if (btn) {
      btn.classList.add("is-picked");
    }

    state.inSubCheck = false;
    state.pdfReceived = true;
    state.completedNodes.add("sub_check");
    if (state.leadSubmitted) {
      state.completedNodes.add("pdf_delivery");
      state.activeNode = "consultation";
    } else {
      state.activeNode = "pdf_delivery";
      state.leadStatusLabel = "PDF получен";
    }

    addLog("Проверка подписки: подтверждена. Отправлен файл assets/guide.pdf", "success");

    const postPdfButtons = state.leadSubmitted
      ? []
      : [
          {
            label: "Записаться на консультацию",
            action: "open-consult",
            onClick: (consultBtn) => openConsultationForm(consultBtn),
          },
        ];

    appendBotMessage({
      text: state.leadSubmitted
        ? "Подписка подтверждена. Вот ваш практический PDF-гайд!"
        : "Подписка подтверждена. Вот ваш практический PDF-гайд!\n\n" +
          "Если хотите разобрать внедрение воронки под ваш проект, запишитесь на короткую консультацию.",
      includePdfCard: true,
      buttons: postPdfButtons,
    });

    renderDiagramAndAdmin();
  }

  function openConsultationForm(triggerBtn) {
    disableButtonsByAction("open-consult");
    if (triggerBtn) {
      triggerBtn.classList.add("is-picked");
    }

    if (state.leadSubmitted) {
      addLog("Повторный запрос консультации: заявка уже оформлена ранее", "info");
      return;
    }
    if (state.consultFormOpen) {
      return;
    }

    state.consultFormOpen = true;
    if (state.pdfReceived) {
      state.completedNodes.add("pdf_delivery");
    }
    state.activeNode = "consultation";

    appendUserMessage("Записаться на консультацию");
    addLog("Открыта форма записи на консультацию с валидацией контактов");

    appendBotMessage({
      text: "Оставьте имя и контакт (телефон или Telegram @username) для связи:",
      includeConsultForm: true,
    });

    renderDiagramAndAdmin();
  }

  function validateName(value) {
    const cleaned = value.trim();
    if (cleaned.length < 2 || cleaned.length > 80) {
      return false;
    }
    return /^[A-Za-zА-Яа-яЁё\s\-]{2,80}$/.test(cleaned) && /[A-Za-zА-Яа-яЁё]/.test(cleaned);
  }

  function validateContact(value) {
    const cleaned = value.trim();
    if (/^@[A-Za-z0-9_]{4,32}$/.test(cleaned)) {
      return true;
    }
    const digits = cleaned.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 15 && /^[\d\s\+\-\(\)]{10,25}$/.test(cleaned);
  }

  function buildConsultForm() {
    const form = document.createElement("form");
    form.className = "consult-form";
    form.noValidate = true;

    form.innerHTML = `
      <input
        type="text"
        id="lead-name-input"
        class="consult-input"
        placeholder="Ваше имя (например, Алексей)"
        aria-label="Ваше имя"
      >
      <input
        type="text"
        id="lead-contact-input"
        class="consult-input"
        placeholder="+7 (900) 000-00-00 или @client_demo"
        aria-label="Телефон или Telegram"
      >
      <div id="lead-form-error" class="form-error" role="alert"></div>
      <button type="submit" id="lead-submit-btn" class="btn btn-primary btn-full">
        Подтвердить запись
      </button>
    `;

    const nameInput = form.querySelector("#lead-name-input");
    const contactInput = form.querySelector("#lead-contact-input");
    const errorBox = form.querySelector("#lead-form-error");
    const submitBtn = form.querySelector("#lead-submit-btn");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const nameVal = nameInput.value.trim();
      const contactVal = contactInput.value.trim();

      if (!validateName(nameVal)) {
        errorBox.textContent = "Укажите корректное имя (минимум 2 буквы, без цифр и спецсимволов).";
        errorBox.classList.add("is-visible");
        addLog("Ошибка валидации заявки: некорректное имя", "error");
        nameInput.focus();
        return;
      }

      if (!validateContact(contactVal)) {
        errorBox.textContent = "Введите телефон (от 10 цифр) или Telegram @username.";
        errorBox.classList.add("is-visible");
        addLog("Ошибка валидации заявки: некорректный контакт", "error");
        contactInput.focus();
        return;
      }

      errorBox.classList.remove("is-visible");
      nameInput.disabled = true;
      contactInput.disabled = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Заявка оформлена";

      const cancelledPendingFollowup = !state.followupSent;
      state.consultFormOpen = false;
      state.leadSubmitted = true;
      if (cancelledPendingFollowup) {
        state.followupCancelled = true;
      }
      state.contactName = nameVal;
      state.contactInfo = contactVal;
      state.leadStatusLabel = "Заявка оставлена";
      state.completedNodes.add("consultation");
      state.activeNode = "consultation";
      disableButtonsByAction("open-consult");

      appendUserMessage(`Имя: ${nameVal}\nКонтакт: ${contactVal}`);
      if (cancelledPendingFollowup) {
        addLog(
          `Заявка сохранена (${nameVal}, ${contactVal}). Установлен флаг followup_cancelled = 1`,
          "success"
        );
      } else {
        addLog(
          `Заявка сохранена после автодожима (${nameVal}, ${contactVal}). Дожим уже был доставлен ранее`,
          "success"
        );
      }

      const cancelSentence = cancelledPendingFollowup
        ? " Запланированный 24-часовой автодожим автоматически отменён."
        : "";

      appendBotMessage({
        text:
          "Заявка успешно принята!\n\n" +
          `Имя: ${nameVal}\n` +
          `Контакт: ${contactVal}\n\n` +
          `Специалист «Вектор Роста» свяжется с вами в рабочее время.${cancelSentence}`,
      });

      renderDiagramAndAdmin();
    });

    return form;
  }

  function simulatePlus24Hours() {
    if (!state.started) {
      addLog("Симуляция +24ч: диалог ещё не запущен, нажмите /start", "warn");
      return;
    }

    if (state.followupSent) {
      addLog("Планировщик +24ч: дожим уже был отправлен ранее (защита от дублей)", "warn");
      return;
    }

    if (state.leadSubmitted) {
      state.followupCancelled = true;
      addLog(
        "Планировщик +24ч: отправка отменена — клиент уже оставил заявку (followup_cancelled = 1)",
        "info"
      );
      renderDiagramAndAdmin();
      return;
    }

    state.followupSent = true;
    state.leadStatusLabel = "Дожим отправлен";
    state.completedNodes.add("followup_24h");
    state.activeNode = "followup_24h";

    let branchHint = "Вы начали знакомство с демо-воронкой «Вектор Роста», но не дошли до финала.";
    if (state.branch === "scale") {
      branchHint =
        "Вы выбрали трек «Масштабирование бизнеса». Мы подготовили дополнительный расчёт окупаемости автоворонки для снижения CPL.";
    } else if (state.branch === "launch") {
      branchHint =
        "Вы выбрали трек «Запуск с нуля». Держим в резерве пошаговый шаблон структуры первого лид-магнита.";
    }

    const actionHint = state.pdfReceived
      ? "Вы уже забрали PDF-гайд — если остались вопросы по внедрению под ваш проект, запишитесь на бесплатный 20-минутный разбор."
      : "Вы ещё не забрали практический PDF-гайд. Подтвердите подписку на канал в 1 клик или сразу оставьте заявку на разбор.";

    const buttons = [];
    if (!state.pdfReceived) {
      buttons.push({
        label: "Проверить подписку и забрать PDF",
        action: "check-sub",
        keepActive: true,
        onClick: (btn, kb) => handleSubscriptionCheck(btn, kb),
      });
    }
    buttons.push({
      label: "Записаться на консультацию",
      action: "open-consult",
      onClick: (consultBtn) => openConsultationForm(consultBtn),
    });

    appendDateDivider("Прошло 24 часа • Автодожим", true);
    appendBotMessage({
      text: `Напоминание через 24 часа от «Вектор Роста».\n\n${branchHint}\n\n${actionHint}`,
      lockAfterClick: false,
      buttons,
    });

    addLog("Планировщик +24ч: отправлен персональный дожим незавершённому лиду", "warn");
    renderDiagramAndAdmin();
  }

  function handleTextCommand(rawText) {
    const text = rawText.trim();
    if (!text) {
      return;
    }

    if (text.toLowerCase() === "/start") {
      startFunnel();
      return;
    }

    appendUserMessage(text);
    if (!state.started) {
      addLog(`Получено сообщение «${text}» до запуска /start`, "info");
      appendBotMessage({
        text: "Для запуска воронки нажмите /start ниже.",
        buttons: [{ label: "/start — Запустить бота", onClick: () => startFunnel() }],
      });
      return;
    }

    addLog(`Сообщение «${text}»: подсказка использовать кнопки воронки`, "info");
    appendBotMessage({
      text: "Для навигации по сценарию используйте инлайн-кнопки под сообщениями или введите /start, чтобы начать заново.",
    });
  }

  function resetAll() {
    Object.assign(state, createInitialState());
    setSubscriptionState(true, false);
    renderWelcomeScreen();
    renderDiagramAndAdmin();
    addLog("Диалог сброшен. Ожидается команда /start", "info");
  }

  // Привязка обработчиков интерфейса
  els.tabChat.addEventListener("click", () => setMobileView("chat"));
  els.tabAdmin.addEventListener("click", () => setMobileView("admin"));
  els.btnReset.addEventListener("click", () => resetAll());
  els.btnSubOn.addEventListener("click", () => setSubscriptionState(true));
  els.btnSubOff.addEventListener("click", () => setSubscriptionState(false));
  els.btnSim24h.addEventListener("click", () => simulatePlus24Hours());
  els.btnQuickStart.addEventListener("click", () => startFunnel());

  els.chatForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const val = els.chatInput.value;
    els.chatInput.value = "";
    handleTextCommand(val);
  });

  // Инициализация при загрузке
  resetAll();
})();
