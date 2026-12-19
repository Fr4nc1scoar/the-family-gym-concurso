/**
 * THE FAMILY GYM — Lógica del Cuestionario Público
 */
(function () {
  'use strict';

  const {
    QUESTIONS,
    ContestDB,
    evaluateQuiz,
    normalizeCedula,
    formatCedulaDisplay,
    normalizePhone,
    formatPhoneDisplay,
    normalizeInstagram,
    generateReceiptCode,
    formatDateTime,
    saveDeviceLock,
    getDeviceLock
  } = window.TFG;

  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  const state = {
    participant: null,
    currentIndex: 0,
    answers: {},
    submitting: false
  };

  const els = {
    viewLoading: document.getElementById('view-loading'),
    viewClosed: document.getElementById('view-closed'),
    viewAlready: document.getElementById('view-already'),
    viewRegister: document.getElementById('view-register'),
    viewQuiz: document.getElementById('view-quiz'),
    viewDone: document.getElementById('view-done'),

    lockedName: document.getElementById('locked-name'),
    lockedCedula: document.getElementById('locked-cedula'),
    lockedCode: document.getElementById('locked-code'),
    lockedDate: document.getElementById('locked-date'),

    registerForm: document.getElementById('register-form'),
    inputName: document.getElementById('input-name'),
    inputCedula: document.getElementById('input-cedula'),
    inputPhone: document.getElementById('input-phone'),
    inputInstagram: document.getElementById('input-instagram'),
    registerError: document.getElementById('register-error'),
    registerErrorText: document.getElementById('register-error-text'),
    btnStartQuiz: document.getElementById('btn-start-quiz'),

    quizStepLabel: document.getElementById('quiz-step-label'),
    quizCategoryLabel: document.getElementById('quiz-category-label'),
    quizProgressFill: document.getElementById('quiz-progress-fill'),
    questionStage: document.getElementById('question-stage'),
    questionText: document.getElementById('question-text'),
    optionsList: document.getElementById('options-list'),
    quizError: document.getElementById('quiz-error'),
    quizErrorText: document.getElementById('quiz-error-text'),
    btnPrev: document.getElementById('btn-prev'),
    btnNext: document.getElementById('btn-next'),
    btnNextLabel: document.getElementById('btn-next-label'),
    btnNextIcon: document.getElementById('btn-next-icon'),
    quizDots: document.getElementById('quiz-dots'),

    doneName: document.getElementById('done-name'),
    doneCedula: document.getElementById('done-cedula'),
    doneCode: document.getElementById('done-code'),
    doneDate: document.getElementById('done-date')
  };

  function showView(viewEl) {
    [
      els.viewLoading,
      els.viewClosed,
      els.viewAlready,
      els.viewRegister,
      els.viewQuiz,
      els.viewDone
    ].forEach((el) => el.classList.add('hidden'));
    viewEl.classList.remove('hidden');
  }

  function showRegisterError(msg) {
    els.registerErrorText.textContent = msg;
    els.registerError.classList.remove('hidden');
  }

  function clearRegisterError() {
    els.registerError.classList.add('hidden');
    els.registerErrorText.textContent = '';
  }

  function showQuizError(msg) {
    els.quizErrorText.textContent = msg;
    els.quizError.classList.remove('hidden');
  }

  function clearQuizError() {
    els.quizError.classList.add('hidden');
    els.quizErrorText.textContent = '';
  }

  function showLockedView(lock) {
    els.lockedName.textContent = lock.fullName || 'Participante registrado';
    els.lockedCedula.textContent = lock.cedulaDisplay || '—';
    els.lockedCode.textContent = lock.receiptCode || '—';
    els.lockedDate.textContent = formatDateTime(lock.createdAt);
    showView(els.viewAlready);
  }

  /* ─── CONFETI DORADO / NAVIDEÑO ────────────────────────────── */
  function launchConfetti(durationMs) {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    const colors = ['#F5C518', '#FFE066', '#dc2626', '#10b981', '#FFFFFF', '#eab308'];
    const pieces = Array.from({ length: 120 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * canvas.height * 0.4,
      w: 7 + Math.random() * 7,
      h: 5 + Math.random() * 10,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 3.8,
      vy: 2.5 + Math.random() * 4.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.18
    }));

    const start = performance.now();
    const total = durationMs || 3800;

    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.rot += p.vrot;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, 1 - elapsed / total);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });

      if (elapsed < total) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(frame);
  }

  /* ─── INICIALIZACIÓN ───────────────────────────────────────── */
  async function init() {
    ContestDB.init();

    // 1. Verificar bloqueo por dispositivo
    const lock = getDeviceLock();
    if (lock) {
      showLockedView(lock);
      return;
    }

    // 2. Verificar si el concurso está abierto
    const { meta } = await ContestDB.getMeta();
    if (meta && meta.isOpen === false) {
      showView(els.viewClosed);
      return;
    }

    showView(els.viewRegister);
  }

  /* ─── PASO 1: VALIDAR DATOS Y DUPLICADOS ───────────────────── */
  els.registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearRegisterError();

    const fullName = els.inputName.value.trim().replace(/\s+/g, ' ');
    const cedulaRaw = els.inputCedula.value.trim();
    const phoneRaw = els.inputPhone.value.trim();
    const instagramRaw = els.inputInstagram.value.trim();

    const cedulaNorm = normalizeCedula(cedulaRaw);
    const phoneNorm = normalizePhone(phoneRaw);

    if (fullName.length < 3 || !/[a-zA-ZÁÉÍÓÚáéíóúÑñ]/.test(fullName)) {
      showRegisterError('Por favor ingresa tu nombre y apellido completo.');
      els.inputName.focus();
      return;
    }

    if (cedulaNorm.length < 6 || cedulaNorm.length > 10) {
      showRegisterError('Ingresa un número de cédula válido (entre 6 y 10 dígitos).');
      els.inputCedula.focus();
      return;
    }

    if (phoneNorm.length < 10 || phoneNorm.length > 13) {
      showRegisterError('Ingresa un número de WhatsApp o teléfono válido (ej: 0424-1234567).');
      els.inputPhone.focus();
      return;
    }

    const originalHtml = els.btnStartQuiz.innerHTML;
    els.btnStartQuiz.disabled = true;
    els.btnStartQuiz.innerHTML = '<span class="spinner"></span><span>Verificando disponibilidad...</span>';

    try {
      // Re-verificar si el concurso sigue abierto
      const { meta } = await ContestDB.getMeta();
      if (meta && meta.isOpen === false) {
        showView(els.viewClosed);
        return;
      }

      // Verificar duplicados por cédula o teléfono
      const dup = await ContestDB.checkDuplicate(cedulaNorm, phoneNorm);
      if (dup.duplicate) {
        if (dup.reason === 'cedula') {
          showRegisterError('Esta cédula ya registró una participación. Solo se permite 1 intento por persona.');
        } else {
          showRegisterError('Este número de WhatsApp/teléfono ya fue registrado. Solo se permite 1 participación por persona.');
        }
        return;
      }

      state.participant = {
        fullName,
        cedulaDisplay: formatCedulaDisplay(cedulaRaw),
        cedulaNorm,
        phoneDisplay: formatPhoneDisplay(phoneRaw),
        phoneNorm,
        instagram: normalizeInstagram(instagramRaw)
      };
      state.currentIndex = 0;
      state.answers = {};

      renderQuestion();
      showView(els.viewQuiz);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Error al verificar participante:', err);
      showRegisterError('Ocurrió un inconveniente al verificar tus datos. Intenta nuevamente.');
    } finally {
      els.btnStartQuiz.disabled = false;
      els.btnStartQuiz.innerHTML = originalHtml;
    }
  });

  /* ─── PASO 2: RENDERIZAR PREGUNTAS ─────────────────────────── */
  function renderDots() {
    els.quizDots.innerHTML = '';
    QUESTIONS.forEach((q, idx) => {
      const dot = document.createElement('span');
      dot.className = 'quiz-dot';
      if (idx === state.currentIndex) {
        dot.classList.add('active');
      } else if (Number.isInteger(state.answers[q.id])) {
        dot.classList.add('answered');
      }
      els.quizDots.appendChild(dot);
    });
  }

  function renderQuestion() {
    clearQuizError();
    const q = QUESTIONS[state.currentIndex];
    const total = QUESTIONS.length;
    const isLast = state.currentIndex === total - 1;
    const selectedIdx = Number.isInteger(state.answers[q.id]) ? state.answers[q.id] : -1;

    els.quizStepLabel.textContent = `Pregunta ${state.currentIndex + 1} de ${total}`;
    els.quizCategoryLabel.textContent = q.category;
    els.quizProgressFill.style.width = `${((state.currentIndex + 1) / total) * 100}%`;

    // Reiniciar animación sutil
    els.questionStage.style.animation = 'none';
    void els.questionStage.offsetWidth;
    els.questionStage.style.animation = '';

    els.questionText.textContent = q.question;
    els.optionsList.innerHTML = '';

    q.options.forEach((optionText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'option-card' + (selectedIdx === idx ? ' selected' : '');
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', selectedIdx === idx ? 'true' : 'false');

      const letter = document.createElement('span');
      letter.className = 'option-letter';
      letter.textContent = LETTERS[idx] || String(idx + 1);

      const label = document.createElement('span');
      label.className = 'option-label';
      label.textContent = optionText;

      const check = document.createElement('span');
      check.className = 'option-check';
      check.innerHTML = '<i class="fa-solid fa-check"></i>';

      btn.appendChild(letter);
      btn.appendChild(label);
      btn.appendChild(check);

      btn.addEventListener('click', () => {
        state.answers[q.id] = idx;
        clearQuizError();
        Array.from(els.optionsList.children).forEach((child, cIdx) => {
          const active = cIdx === idx;
          child.classList.toggle('selected', active);
          child.setAttribute('aria-checked', active ? 'true' : 'false');
        });
        renderDots();
      });

      els.optionsList.appendChild(btn);
    });

    els.btnPrev.disabled = state.currentIndex === 0;
    els.btnPrev.style.visibility = state.currentIndex === 0 ? 'hidden' : 'visible';

    if (isLast) {
      els.btnNextLabel.textContent = 'Enviar mis Respuestas 🏆';
      els.btnNextIcon.className = 'fa-solid fa-paper-plane';
    } else {
      els.btnNextLabel.textContent = 'Siguiente';
      els.btnNextIcon.className = 'fa-solid fa-arrow-right';
    }

    renderDots();
  }

  els.btnPrev.addEventListener('click', () => {
    if (state.submitting) return;
    if (state.currentIndex > 0) {
      state.currentIndex -= 1;
      renderQuestion();
    }
  });

  els.btnNext.addEventListener('click', async () => {
    if (state.submitting) return;
    const q = QUESTIONS[state.currentIndex];
    if (!Number.isInteger(state.answers[q.id])) {
      showQuizError('Selecciona una opción antes de continuar.');
      return;
    }

    if (state.currentIndex < QUESTIONS.length - 1) {
      state.currentIndex += 1;
      renderQuestion();
      return;
    }

    // Envío final
    await submitContest();
  });

  async function submitContest() {
    state.submitting = true;
    clearQuizError();
    els.btnPrev.disabled = true;
    els.btnNext.disabled = true;
    const prevLabel = els.btnNextLabel.textContent;
    const prevIcon = els.btnNextIcon.className;
    els.btnNextLabel.textContent = 'Enviando...';
    els.btnNextIcon.className = 'spinner';

    try {
      const { meta } = await ContestDB.getMeta();
      if (meta && meta.isOpen === false) {
        showView(els.viewClosed);
        return;
      }

      const evaluation = evaluateQuiz(state.answers);
      const receiptCode = generateReceiptCode();
      const createdAt = new Date().toISOString();

      const res = await ContestDB.submitEntry({
        fullName: state.participant.fullName,
        cedulaDisplay: state.participant.cedulaDisplay,
        cedulaNorm: state.participant.cedulaNorm,
        phoneDisplay: state.participant.phoneDisplay,
        phoneNorm: state.participant.phoneNorm,
        instagram: state.participant.instagram,
        answers: Object.assign({}, state.answers),
        results: evaluation.results,
        score: evaluation.score,
        isPerfect: evaluation.isPerfect,
        receiptCode,
        createdAt,
        isTest: false
      });

      if (!res.ok && res.duplicate) {
        showQuizError(
          res.reason === 'cedula'
            ? 'Esta cédula ya fue registrada anteriormente. No se permiten participaciones duplicadas.'
            : 'Este teléfono ya fue registrado anteriormente. No se permiten participaciones duplicadas.'
        );
        return;
      }

      const savedEntry = res.entry;
      saveDeviceLock(savedEntry);

      // Mostrar recibo SIN revelar puntaje ni cuáles respuestas fueron correctas
      els.doneName.textContent = savedEntry.fullName;
      els.doneCedula.textContent = savedEntry.cedulaDisplay;
      els.doneCode.textContent = savedEntry.receiptCode;
      els.doneDate.textContent = formatDateTime(savedEntry.createdAt);

      showView(els.viewDone);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      launchConfetti(4200);
    } catch (err) {
      console.error('Error al enviar respuestas:', err);
      showQuizError('No pudimos guardar tus respuestas. Verifica tu conexión e intenta de nuevo.');
    } finally {
      state.submitting = false;
      els.btnPrev.disabled = state.currentIndex === 0;
      els.btnNext.disabled = false;
      els.btnNextLabel.textContent = prevLabel;
      els.btnNextIcon.className = prevIcon;
    }
  }

  init();
})();
