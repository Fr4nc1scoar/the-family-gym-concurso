/**
 * THE FAMILY GYM — Controlador del Panel Admin y Ruleta de Desempate
 */
(function () {
  'use strict';

  const {
    BRAND,
    STORAGE_KEYS,
    QUESTIONS,
    ContestDB,
    escapeHtml,
    formatDateTime,
    formatWhatsAppUrl,
    verifyAdminPassword
  } = window.TFG;

  const { RouletteEngine, getSliceColor, launchCelebrationConfetti } = window.TFGRoulette;

  const state = {
    entries: [],
    meta: { isOpen: true, winner: null, drawHistory: [] },
    mode: 'local',
    activeTab: 'participants',
    filter: 'all',
    search: '',
    expandedIds: new Set(),
    excludedIds: new Set(),
    currentModalWinner: null,
    unsubEntries: null,
    unsubMeta: null,
    roulette: null
  };

  const els = {
    loginOverlay: document.getElementById('login-overlay'),
    loginForm: document.getElementById('admin-login-form'),
    passwordInput: document.getElementById('admin-password'),
    loginError: document.getElementById('login-error'),
    loginErrorText: document.getElementById('login-error-text'),
    btnLogin: document.getElementById('btn-admin-login'),

    adminApp: document.getElementById('admin-app'),
    connectionBadge: document.getElementById('connection-badge'),
    cloudWarning: document.getElementById('cloud-warning'),
    cloudWarningText: document.getElementById('cloud-warning-text'),
    btnToggleOpen: document.getElementById('btn-toggle-open'),
    toggleOpenText: document.getElementById('toggle-open-text'),
    btnLogout: document.getElementById('btn-admin-logout'),

    kpiTotal: document.getElementById('kpi-total'),
    kpiTotalNote: document.getElementById('kpi-total-note'),
    kpiPerfect: document.getElementById('kpi-perfect'),
    kpiRate: document.getElementById('kpi-rate'),
    kpiWinner: document.getElementById('kpi-winner'),
    kpiWinnerNote: document.getElementById('kpi-winner-note'),

    tabButtons: document.querySelectorAll('.tab-btn'),
    tabBadgeTotal: document.getElementById('tab-badge-total'),
    tabBadgeFinalists: document.getElementById('tab-badge-finalists'),
    tabParticipants: document.getElementById('tab-participants'),
    tabRoulette: document.getElementById('tab-roulette'),

    filterPills: document.querySelectorAll('.filter-pill'),
    countAll: document.getElementById('count-all'),
    countPerfect: document.getElementById('count-perfect'),
    countPartial: document.getElementById('count-partial'),
    searchInput: document.getElementById('search-input'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    btnRefresh: document.getElementById('btn-refresh'),
    btnToolsToggle: document.getElementById('btn-tools-toggle'),
    toolsMenu: document.getElementById('tools-menu'),
    btnAddSamples: document.getElementById('btn-add-samples'),
    btnClearSamples: document.getElementById('btn-clear-samples'),
    participantsContainer: document.getElementById('participants-container'),

    btnMute: document.getElementById('btn-mute'),
    muteIcon: document.getElementById('mute-icon'),
    muteLabel: document.getElementById('mute-label'),
    rouletteEmpty: document.getElementById('roulette-empty'),
    btnRouletteAddSamples: document.getElementById('btn-roulette-add-samples'),
    rouletteSingle: document.getElementById('roulette-single'),
    singleWinnerName: document.getElementById('single-winner-name'),
    singleWinnerMeta: document.getElementById('single-winner-meta'),
    btnAnnounceSingle: document.getElementById('btn-announce-single'),
    rouletteWheelArea: document.getElementById('roulette-wheel-area'),
    rouletteCanvas: document.getElementById('roulette-canvas'),
    wheelPointer: document.getElementById('wheel-pointer'),
    btnSpinWheel: document.getElementById('btn-spin-wheel'),
    wheelStatusHint: document.getElementById('wheel-status-hint'),
    activeFinalistsCount: document.getElementById('active-finalists-count'),
    btnCopyFinalists: document.getElementById('btn-copy-finalists'),
    finalistsList: document.getElementById('finalists-list'),
    officialWinnerBox: document.getElementById('official-winner-box'),
    officialWinnerName: document.getElementById('official-winner-name'),
    officialWinnerDetails: document.getElementById('official-winner-details'),
    officialWinnerWa: document.getElementById('official-winner-wa'),
    btnClearWinner: document.getElementById('btn-clear-winner'),
    drawHistorySection: document.getElementById('draw-history-section'),
    drawHistoryList: document.getElementById('draw-history-list'),

    winnerModal: document.getElementById('winner-modal'),
    modalWinnerName: document.getElementById('modal-winner-name'),
    modalWinnerCedula: document.getElementById('modal-winner-cedula'),
    modalWinnerPhone: document.getElementById('modal-winner-phone'),
    modalWinnerIg: document.getElementById('modal-winner-ig'),
    modalWinnerCode: document.getElementById('modal-winner-code'),
    btnModalConfirm: document.getElementById('btn-modal-confirm'),
    btnModalWhatsapp: document.getElementById('btn-modal-whatsapp'),
    btnModalRespin: document.getElementById('btn-modal-respin'),
    btnModalExclude: document.getElementById('btn-modal-exclude'),

    toastContainer: document.getElementById('toast-container')
  };

  function toast(message, iconClass) {
    const el = document.createElement('div');
    el.className = 'toast';
    const icon = document.createElement('i');
    icon.className = iconClass || 'fa-solid fa-circle-check';
    icon.style.color = 'var(--gold)';
    const span = document.createElement('span');
    span.textContent = message;
    el.appendChild(icon);
    el.appendChild(span);
    els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 3200);
  }

  function getPerfectEntries() {
    return state.entries.filter((e) => e.isPerfect || Number(e.score) === QUESTIONS.length);
  }

  function getActiveFinalists() {
    return getPerfectEntries().filter((e) => !state.excludedIds.has(e.id));
  }

  function buildCongratsMessage(winner) {
    return `¡Felicidades ${winner.fullName}! 🏆🎉 Eres el ganador oficial del concurso de ${BRAND.name} y te llevas ¡1 MES COMPLETAMENTE GRATIS! Escríbenos para activar tu premio. 💪`;
  }

  /* ─── AUTENTICACIÓN ADMIN ──────────────────────────────────── */
  function isAuthenticated() {
    try {
      return sessionStorage.getItem(STORAGE_KEYS.adminSession) === 'ok';
    } catch (e) {
      return false;
    }
  }

  function startSession() {
    els.loginOverlay.classList.add('hidden');
    els.adminApp.classList.remove('hidden');

    ContestDB.init();

    if (!state.roulette) {
      state.roulette = new RouletteEngine(els.rouletteCanvas, {
        pointerEl: els.wheelPointer,
        logoSrc: BRAND.logoFestive,
        onSpinStateChange: (isSpinning) => {
          els.btnSpinWheel.disabled = isSpinning;
          els.btnSpinWheel.innerHTML = isSpinning
            ? '<span class="spinner"></span><span>Girando...</span>'
            : '<i class="fa-solid fa-play"></i><span>¡Girar Ruleta!</span>';
          if (isSpinning) {
            els.wheelStatusHint.textContent = '¡Mucha suerte a todos los finalistas!';
          }
        },
        onWinner: ({ winner }) => {
          if (!winner) return;
          els.wheelStatusHint.textContent = `Resultado del giro: ${winner.fullName}`;
          openWinnerModal(winner);
        }
      });
    }

    if (state.unsubMeta) state.unsubMeta();
    if (state.unsubEntries) state.unsubEntries();

    state.unsubMeta = ContestDB.subscribeMeta(({ meta, mode, error }) => {
      state.meta = meta || { isOpen: true, winner: null, drawHistory: [] };
      updateConnectionUI(mode, error);
      renderMetaUI();
    });

    state.unsubEntries = ContestDB.subscribeEntries(({ entries, mode, error }) => {
      state.entries = Array.isArray(entries) ? entries : [];
      updateConnectionUI(mode, error);
      renderAll();
    });
  }

  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginError.classList.add('hidden');

    const pwd = els.passwordInput.value;
    const prev = els.btnLogin.innerHTML;
    els.btnLogin.disabled = true;
    els.btnLogin.innerHTML = '<span class="spinner"></span><span>Verificando...</span>';

    try {
      const ok = await verifyAdminPassword(pwd);
      if (!ok) {
        els.loginErrorText.textContent = 'Contraseña incorrecta. Verifica e intenta nuevamente.';
        els.loginError.classList.remove('hidden');
        els.passwordInput.select();
        return;
      }
      sessionStorage.setItem(STORAGE_KEYS.adminSession, 'ok');
      els.passwordInput.value = '';
      startSession();
      toast('Sesión iniciada correctamente.');
    } finally {
      els.btnLogin.disabled = false;
      els.btnLogin.innerHTML = prev;
    }
  });

  els.btnLogout.addEventListener('click', () => {
    sessionStorage.removeItem(STORAGE_KEYS.adminSession);
    if (state.unsubEntries) state.unsubEntries();
    if (state.unsubMeta) state.unsubMeta();
    els.adminApp.classList.add('hidden');
    els.loginOverlay.classList.remove('hidden');
    toast('Sesión cerrada.');
  });

  /* ─── ESTADO DE CONEXIÓN Y META ────────────────────────────── */
  function updateConnectionUI(mode, error) {
    state.mode = mode;
    if (mode === 'cloud') {
      els.connectionBadge.className = 'status-pill cloud';
      els.connectionBadge.innerHTML = '<i class="fa-solid fa-cloud"></i><span>Nube en Tiempo Real</span>';
      els.cloudWarning.classList.add('hidden');
    } else {
      els.connectionBadge.className = 'status-pill local';
      els.connectionBadge.innerHTML = '<i class="fa-solid fa-hard-drive"></i><span>Modo Local</span>';
      els.cloudWarning.classList.remove('hidden');
      if (error && error.code === 'permission-denied') {
        els.cloudWarningText.innerHTML =
          'Firestore rechazó el acceso (<code>permission-denied</code>). Operando en <strong>Modo Local</strong>. Consulta el <code>README.md</code> para habilitar las reglas de las colecciones del concurso.';
      }
    }
  }

  function renderMetaUI() {
    const isOpen = state.meta.isOpen !== false;
    els.btnToggleOpen.className = `contest-toggle-btn ${isOpen ? 'open' : 'closed'}`;
    els.toggleOpenText.textContent = isOpen ? 'Concurso Abierto' : 'Concurso Cerrado';

    const winner = state.meta.winner;
    if (winner && winner.fullName) {
      els.kpiWinner.textContent = winner.fullName;
      els.kpiWinnerNote.textContent = `C.I. ${winner.cedulaDisplay || '—'} · ${winner.receiptCode || ''}`;

      els.officialWinnerBox.classList.remove('hidden');
      els.officialWinnerName.textContent = winner.fullName;
      els.officialWinnerDetails.textContent = `${winner.cedulaDisplay || '—'} · ${winner.phoneDisplay || '—'}${winner.instagram ? ' · ' + winner.instagram : ''}`;
      els.officialWinnerWa.href = formatWhatsAppUrl(winner.phoneNorm || winner.phoneDisplay, buildCongratsMessage(winner));
    } else {
      els.kpiWinner.textContent = 'Pendiente';
      els.kpiWinnerNote.textContent = 'Aún no se ha definido';
      els.officialWinnerBox.classList.add('hidden');
    }

    const history = Array.isArray(state.meta.drawHistory) ? state.meta.drawHistory : [];
    if (history.length > 0) {
      els.drawHistorySection.classList.remove('hidden');
      els.drawHistoryList.innerHTML = history
        .slice(0, 6)
        .map(
          (item) => `
          <div class="history-item">
            <span style="color: var(--white); font-weight: 600;">${escapeHtml(item.fullName)}</span>
            <span>${escapeHtml(formatDateTime(item.drawnAt))}</span>
          </div>`
        )
        .join('');
    } else {
      els.drawHistorySection.classList.add('hidden');
    }
  }

  els.btnToggleOpen.addEventListener('click', async () => {
    const nextState = !(state.meta.isOpen !== false);
    const res = await ContestDB.updateMeta({ isOpen: nextState });
    state.meta = res.meta;
    renderMetaUI();
    toast(
      nextState ? 'Concurso ABIERTO: ya se reciben respuestas.' : 'Concurso CERRADO: no se aceptan nuevas respuestas.',
      nextState ? 'fa-solid fa-lock-open' : 'fa-solid fa-lock'
    );
  });

  /* ─── PESTAÑAS ─────────────────────────────────────────────── */
  els.tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tab = btn.dataset.tab;
      state.activeTab = tab;

      els.tabButtons.forEach((b) => {
        const active = b.dataset.tab === tab;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      els.tabParticipants.classList.toggle('hidden', tab !== 'participants');
      els.tabRoulette.classList.toggle('hidden', tab !== 'roulette');

      if (tab === 'roulette') {
        renderRouletteSection();
        // Esperar un frame para medir correctamente el contenedor del canvas
        requestAnimationFrame(() => {
          if (state.roulette) state.roulette.resize();
        });
      }
    });
  });

  /* ─── RENDER GLOBAL ────────────────────────────────────────── */
  function renderAll() {
    renderKPIs();
    renderTable();
    renderRouletteSection();
    renderMetaUI();
  }

  function renderKPIs() {
    const total = state.entries.length;
    const perfect = getPerfectEntries().length;
    const partial = total - perfect;
    const rate = total > 0 ? Math.round((perfect / total) * 100) : 0;
    const testCount = state.entries.filter((e) => e.isTest).length;

    els.kpiTotal.textContent = String(total);
    els.kpiTotalNote.textContent = testCount > 0 ? `Incluye ${testCount} de prueba` : 'Registros únicos';
    els.kpiPerfect.textContent = String(perfect);
    els.kpiRate.textContent = `${rate}%`;

    els.tabBadgeTotal.textContent = String(total);
    els.tabBadgeFinalists.textContent = String(perfect);
    els.countAll.textContent = String(total);
    els.countPerfect.textContent = String(perfect);
    els.countPartial.textContent = String(partial);
  }

  /* ─── TABLA DE PARTICIPANTES ───────────────────────────────── */
  function getFilteredEntries() {
    const query = state.search.trim().toLowerCase();
    return state.entries.filter((entry) => {
      const isPerf = entry.isPerfect || Number(entry.score) === QUESTIONS.length;
      if (state.filter === 'perfect' && !isPerf) return false;
      if (state.filter === 'partial' && isPerf) return false;

      if (!query) return true;
      const haystack = [
        entry.fullName,
        entry.cedulaDisplay,
        entry.cedulaNorm,
        entry.phoneDisplay,
        entry.phoneNorm,
        entry.instagram,
        entry.receiptCode
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  function renderTable() {
    const list = getFilteredEntries();

    if (list.length === 0) {
      els.participantsContainer.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid ${state.entries.length === 0 ? 'fa-users-slash' : 'fa-filter-circle-xmark'}"></i>
          <h3>${state.entries.length === 0 ? 'Aún no hay participantes' : 'Sin resultados para este filtro'}</h3>
          <p>${
            state.entries.length === 0
              ? 'Cuando alguien responda el cuestionario aparecerá aquí al instante.'
              : 'Prueba cambiando el filtro o limpiando la búsqueda.'
          }</p>
        </div>`;
      return;
    }

    const rowsHtml = list
      .map((entry, idx) => {
        const isPerf = entry.isPerfect || Number(entry.score) === QUESTIONS.length;
        const expanded = state.expandedIds.has(entry.id);
        const waUrl = formatWhatsAppUrl(
          entry.phoneNorm || entry.phoneDisplay,
          `¡Hola ${entry.fullName}! Te escribimos de ${BRAND.name} por tu participación en el concurso.`
        );

        const pillsHtml = QUESTIONS.map((q) => {
          const r = entry.results && entry.results[q.id];
          const ok = r ? Boolean(r.isCorrect) : false;
          const title = r ? `${q.shortLabel}: ${r.selectedText}` : `${q.shortLabel}: Sin dato`;
          return `<span class="ans-pill ${ok ? 'ok' : 'bad'}" data-toggle-detail="${escapeHtml(entry.id)}" title="${escapeHtml(title)}">
            ${q.shortLabel} ${ok ? '✓' : '✗'}
          </span>`;
        }).join('');

        let detailRow = '';
        if (expanded) {
          const detailsHtml = QUESTIONS.map((q) => {
            const r = entry.results && entry.results[q.id];
            const ok = r ? Boolean(r.isCorrect) : false;
            const chosen = r ? r.selectedText : 'Sin responder';
            return `
              <div class="detail-item ${ok ? 'ok' : 'bad'}">
                <div class="dq">${escapeHtml(q.shortLabel)} · ${escapeHtml(q.question)}</div>
                <div class="da">${ok ? '✓' : '✗'} ${escapeHtml(chosen)}</div>
              </div>`;
          }).join('');
          detailRow = `
            <tr class="detail-row">
              <td colspan="8" class="detail-td">
                <div class="detail-grid">${detailsHtml}</div>
              </td>
            </tr>`;
        }

        return `
          <tr class="${isPerf ? 'perfect-row' : ''}">
            <td data-label="#">${idx + 1}</td>
            <td class="cell-primary">
              <div class="p-name">
                <span>${escapeHtml(entry.fullName)}</span>
                ${entry.isTest ? '<span class="test-tag">Prueba</span>' : ''}
              </div>
              <div class="p-meta">
                ${entry.instagram ? escapeHtml(entry.instagram) + ' · ' : ''}Código: <strong>${escapeHtml(entry.receiptCode || '—')}</strong>
              </div>
            </td>
            <td data-label="Cédula">${escapeHtml(entry.cedulaDisplay || entry.cedulaNorm || '—')}</td>
            <td data-label="WhatsApp">
              <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener" class="wa-link">
                <i class="fa-brands fa-whatsapp"></i>
                <span>${escapeHtml(entry.phoneDisplay || entry.phoneNorm || '—')}</span>
              </a>
            </td>
            <td data-label="Puntaje">
              <span class="score-badge ${isPerf ? 'perfect' : 'partial'}">
                ${isPerf ? '🏆 ' : ''}${Number(entry.score || 0)}/${QUESTIONS.length}
              </span>
            </td>
            <td data-label="Respuestas">
              <div class="ans-pills">${pillsHtml}</div>
            </td>
            <td data-label="Fecha" style="white-space: nowrap; font-size: 0.78rem; color: var(--muted);">
              ${escapeHtml(formatDateTime(entry.createdAt))}
            </td>
            <td data-label="Acciones" style="white-space: nowrap;">
              <button type="button" class="btn btn-secondary btn-icon-only" data-toggle-detail="${escapeHtml(entry.id)}" title="${expanded ? 'Ocultar detalle' : 'Ver respuestas'}">
                <i class="fa-solid ${expanded ? 'fa-chevron-up' : 'fa-eye'}"></i>
              </button>
              <button type="button" class="btn btn-danger btn-icon-only" data-delete-id="${escapeHtml(entry.id)}" data-delete-name="${escapeHtml(entry.fullName)}" title="Eliminar registro">
                <i class="fa-solid fa-trash"></i>
              </button>
            </td>
          </tr>
          ${detailRow}`;
      })
      .join('');

    els.participantsContainer.innerHTML = `
      <div class="table-wrap">
        <table class="participants-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Participante</th>
              <th>Cédula</th>
              <th>WhatsApp</th>
              <th>Puntaje</th>
              <th>Respuestas P1–P4</th>
              <th>Fecha</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>`;
  }

  // Delegación de eventos de la tabla
  els.participantsContainer.addEventListener('click', async (e) => {
    const toggleBtn = e.target.closest('[data-toggle-detail]');
    if (toggleBtn) {
      const id = toggleBtn.getAttribute('data-toggle-detail');
      if (state.expandedIds.has(id)) {
        state.expandedIds.delete(id);
      } else {
        state.expandedIds.add(id);
      }
      renderTable();
      return;
    }

    const delBtn = e.target.closest('[data-delete-id]');
    if (delBtn) {
      const id = delBtn.getAttribute('data-delete-id');
      const name = delBtn.getAttribute('data-delete-name');
      if (!confirm(`¿Seguro que deseas eliminar la participación de "${name}"?`)) return;
      await ContestDB.deleteEntry(id);
      state.excludedIds.delete(id);
      state.expandedIds.delete(id);
      toast(`Participación de ${name} eliminada.`, 'fa-solid fa-trash');
    }
  });

  // Filtros y búsqueda
  els.filterPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      state.filter = pill.dataset.filter;
      els.filterPills.forEach((p) => p.classList.toggle('active', p === pill));
      renderTable();
    });
  });

  els.searchInput.addEventListener('input', () => {
    state.search = els.searchInput.value;
    renderTable();
  });

  els.btnRefresh.addEventListener('click', async () => {
    const { entries, mode, error } = await ContestDB.fetchEntriesOnce();
    state.entries = entries;
    updateConnectionUI(mode, error);
    renderAll();
    toast('Lista actualizada.');
  });

  // Exportar CSV con BOM UTF-8 para Excel
  els.btnExportCsv.addEventListener('click', () => {
    if (state.entries.length === 0) {
      toast('No hay participantes para exportar.', 'fa-solid fa-circle-info');
      return;
    }
    const headers = [
      'Nombre',
      'Cedula',
      'WhatsApp',
      'Instagram',
      'Codigo',
      'Puntaje',
      'Calificado_4_4',
      'P1_Respuesta',
      'P1_Correcta',
      'P2_Respuesta',
      'P2_Correcta',
      'P3_Respuesta',
      'P3_Correcta',
      'P4_Respuesta',
      'P4_Correcta',
      'Fecha',
      'Es_Prueba'
    ];

    const csvEscape = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;

    const lines = [headers.join(',')];
    state.entries.forEach((entry) => {
      const r1 = (entry.results && entry.results.q1) || {};
      const r2 = (entry.results && entry.results.q2) || {};
      const r3 = (entry.results && entry.results.q3) || {};
      const r4 = (entry.results && entry.results.q4) || {};
      const isPerf = entry.isPerfect || Number(entry.score) === QUESTIONS.length;

      lines.push(
        [
          entry.fullName,
          entry.cedulaDisplay,
          entry.phoneDisplay,
          entry.instagram || '',
          entry.receiptCode || '',
          `${entry.score || 0}/${QUESTIONS.length}`,
          isPerf ? 'SI' : 'NO',
          r1.selectedText || '',
          r1.isCorrect ? 'SI' : 'NO',
          r2.selectedText || '',
          r2.isCorrect ? 'SI' : 'NO',
          r3.selectedText || '',
          r3.isCorrect ? 'SI' : 'NO',
          r4.selectedText || '',
          r4.isCorrect ? 'SI' : 'NO',
          formatDateTime(entry.createdAt),
          entry.isTest ? 'SI' : 'NO'
        ]
          .map(csvEscape)
          .join(',')
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `concurso-the-family-gym-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('Archivo CSV descargado.', 'fa-solid fa-file-csv');
  });

  // Dropdown de herramientas de prueba
  els.btnToolsToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    els.toolsMenu.classList.toggle('hidden');
  });

  document.addEventListener('click', () => {
    els.toolsMenu.classList.add('hidden');
  });

  async function handleAddSamples() {
    els.toolsMenu.classList.add('hidden');
    const res = await ContestDB.addSampleTestEntries();
    toast(
      res.added > 0
        ? `Se agregaron ${res.added} participantes de prueba.`
        : 'Los participantes de prueba ya están cargados.',
      'fa-solid fa-flask'
    );
  }

  els.btnAddSamples.addEventListener('click', handleAddSamples);
  els.btnRouletteAddSamples.addEventListener('click', handleAddSamples);

  els.btnClearSamples.addEventListener('click', async () => {
    els.toolsMenu.classList.add('hidden');
    if (!confirm('¿Eliminar únicamente los registros marcados como PRUEBA?')) return;
    const res = await ContestDB.clearTestEntries();
    toast(`Se eliminaron ${res.removed} registros de prueba.`, 'fa-solid fa-broom');
  });

  /* ─── RULETA DE DESEMPATE ──────────────────────────────────── */
  function renderRouletteSection() {
    const allPerfect = getPerfectEntries();
    const active = getActiveFinalists();

    els.activeFinalistsCount.textContent = String(active.length);

    // Render sidebar checklist
    if (allPerfect.length === 0) {
      els.finalistsList.innerHTML =
        '<p class="form-hint" style="text-align:center; padding: 14px 0;">Todavía no hay participantes con 4/4 respuestas correctas.</p>';
    } else {
      let colorCursor = 0;
      els.finalistsList.innerHTML = allPerfect
        .map((p) => {
          const isExcluded = state.excludedIds.has(p.id);
          const color = isExcluded ? '#475569' : getSliceColor(colorCursor++, active.length).bg;
          return `
            <label class="finalist-item ${isExcluded ? 'excluded' : ''}">
              <input type="checkbox" data-finalist-id="${escapeHtml(p.id)}" ${isExcluded ? '' : 'checked'}>
              <span class="finalist-color-dot" style="background: ${color};"></span>
              <span class="finalist-info">
                <span class="finalist-name">${escapeHtml(p.fullName)}${p.isTest ? ' <span class="test-tag">Prueba</span>' : ''}</span>
                <span class="finalist-sub">${escapeHtml(p.cedulaDisplay || '—')}${p.instagram ? ' · ' + escapeHtml(p.instagram) : ''}</span>
              </span>
            </label>`;
        })
        .join('');
    }

    // Mostrar estado adecuado: 0, 1 o 2+ finalistas activos
    els.rouletteEmpty.classList.add('hidden');
    els.rouletteSingle.classList.add('hidden');
    els.rouletteWheelArea.classList.add('hidden');

    if (active.length === 0) {
      els.rouletteEmpty.classList.remove('hidden');
    } else if (active.length === 1) {
      const only = active[0];
      els.singleWinnerName.textContent = only.fullName;
      els.singleWinnerMeta.textContent = `${only.cedulaDisplay || '—'} · ${only.phoneDisplay || '—'}${only.instagram ? ' · ' + only.instagram : ''}`;
      els.rouletteSingle.classList.remove('hidden');
    } else {
      els.rouletteWheelArea.classList.remove('hidden');
      if (state.roulette) {
        state.roulette.setItems(active);
      }
    }
  }

  els.finalistsList.addEventListener('change', (e) => {
    const cb = e.target.closest('input[data-finalist-id]');
    if (!cb) return;
    if (state.roulette && state.roulette.spinning) {
      cb.checked = !cb.checked;
      return;
    }
    const id = cb.getAttribute('data-finalist-id');
    if (cb.checked) {
      state.excludedIds.delete(id);
    } else {
      state.excludedIds.add(id);
    }
    renderRouletteSection();
  });

  els.btnCopyFinalists.addEventListener('click', async () => {
    const active = getActiveFinalists();
    if (active.length === 0) {
      toast('No hay finalistas para copiar.', 'fa-solid fa-circle-info');
      return;
    }
    const text = active.map((p, i) => `${i + 1}. ${p.fullName} (${p.cedulaDisplay})`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
      toast(`${active.length} finalistas copiados al portapapeles.`);
    } catch (e) {
      toast('No se pudo copiar automáticamente.', 'fa-solid fa-circle-exclamation');
    }
  });

  els.btnMute.addEventListener('click', () => {
    if (!state.roulette) return;
    const nextMuted = !state.roulette.muted;
    state.roulette.setMuted(nextMuted);
    els.muteIcon.className = nextMuted ? 'fa-solid fa-volume-xmark' : 'fa-solid fa-volume-high';
    els.muteLabel.textContent = nextMuted ? 'Sonido OFF' : 'Sonido ON';
  });

  els.btnSpinWheel.addEventListener('click', () => {
    if (!state.roulette) return;
    const active = getActiveFinalists();
    if (active.length < 2) return;
    state.roulette.setItems(active);
    state.roulette.spin();
  });

  els.btnAnnounceSingle.addEventListener('click', () => {
    const active = getActiveFinalists();
    if (active.length !== 1) return;
    launchCelebrationConfetti(4200);
    openWinnerModal(active[0]);
  });

  els.btnClearWinner.addEventListener('click', async () => {
    if (!confirm('¿Quitar el ganador oficial registrado para poder realizar un nuevo sorteo?')) return;
    await ContestDB.updateMeta({ winner: null });
    toast('Ganador oficial limpiado.');
  });

  /* ─── MODAL GANADOR ────────────────────────────────────────── */
  function openWinnerModal(winner) {
    state.currentModalWinner = winner;
    els.modalWinnerName.textContent = winner.fullName;
    els.modalWinnerCedula.textContent = winner.cedulaDisplay || '—';
    els.modalWinnerPhone.textContent = winner.phoneDisplay || '—';
    els.modalWinnerIg.textContent = winner.instagram || 'No indicó';
    els.modalWinnerCode.textContent = winner.receiptCode || '—';
    els.btnModalWhatsapp.href = formatWhatsAppUrl(winner.phoneNorm || winner.phoneDisplay, buildCongratsMessage(winner));
    els.winnerModal.classList.remove('hidden');
  }

  function closeWinnerModal() {
    els.winnerModal.classList.add('hidden');
  }

  els.winnerModal.addEventListener('click', (e) => {
    if (e.target === els.winnerModal) closeWinnerModal();
  });

  els.btnModalConfirm.addEventListener('click', async () => {
    const winner = state.currentModalWinner;
    if (!winner) return;
    const record = {
      id: winner.id,
      fullName: winner.fullName,
      cedulaDisplay: winner.cedulaDisplay || '',
      phoneDisplay: winner.phoneDisplay || '',
      phoneNorm: winner.phoneNorm || '',
      instagram: winner.instagram || '',
      receiptCode: winner.receiptCode || '',
      drawnAt: new Date().toISOString()
    };
    const nextHistory = [record].concat(Array.isArray(state.meta.drawHistory) ? state.meta.drawHistory : []).slice(0, 15);
    await ContestDB.updateMeta({ winner: record, drawHistory: nextHistory });
    closeWinnerModal();
    toast(`👑 ${winner.fullName} confirmado como Ganador Oficial.`);
  });

  els.btnModalRespin.addEventListener('click', () => {
    closeWinnerModal();
    const active = getActiveFinalists();
    if (active.length >= 2 && state.roulette) {
      setTimeout(() => state.roulette.spin(), 220);
    }
  });

  els.btnModalExclude.addEventListener('click', () => {
    const winner = state.currentModalWinner;
    if (winner) {
      state.excludedIds.add(winner.id);
      toast(`${winner.fullName} fue sacado temporalmente de la ruleta.`, 'fa-solid fa-user-minus');
    }
    closeWinnerModal();
    renderRouletteSection();
  });

  /* ─── ARRANQUE ─────────────────────────────────────────────── */
  if (isAuthenticated()) {
    startSession();
  } else {
    els.passwordInput.focus();
  }
})();
