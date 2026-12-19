/**
 * THE FAMILY GYM - Concurso "Gana 1 Mes Gratis"
 * Configuración compartida, preguntas, helpers de seguridad y capa de datos híbrida (Firestore + LocalStorage)
 */
(function (global) {
  'use strict';

  const BRAND = {
    name: 'The Family Gym',
    slogan: 'HAZ LA DIFERENCIA',
    instagramHandle: '@thefamilygym.mgta',
    instagramUrl: 'https://www.instagram.com/thefamilygym.mgta/',
    tiktokUrl: 'https://www.tiktok.com/@thefamily.gym',
    whatsappNumber: '584248940623',
    location: 'Calle Antonio Díaz, Pampatar, Isla de Margarita',
    logoFestive: 'assets/logo-navidad.jpg',
    logoClassic: 'assets/logo.png',
    ogImage: 'assets/og-preview.jpg'
  };

  // Proyecto Firebase existente de The Family Gym (colecciones aisladas para el concurso)
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCP6xVzx2OxAS-Z2lFKyuosjocWEkBVmdc',
    authDomain: 'gym-finance-app.firebaseapp.com',
    projectId: 'gym-finance-app',
    storageBucket: 'gym-finance-app.firebasestorage.app',
    messagingSenderId: '992657293811',
    appId: '1:992657293811:web:2fa9adbbe64d075917d286'
  };

  const COLLECTIONS = {
    entries: 'concurso_mes_gratis_entries',
    meta: 'concurso_mes_gratis_meta',
    metaDoc: 'config'
  };

  const STORAGE_KEYS = {
    entries: 'tfg_concurso_entries_v1',
    meta: 'tfg_concurso_meta_v1',
    deviceLock: 'tfg_concurso_device_lock_v1',
    adminSession: 'tfg_concurso_admin_auth_v1'
  };

  // Hash SHA-256 de la contraseña de administración por defecto
  const ADMIN_PASSWORD_SHA256 = '4b277f317f7543744795ccf5da05fa139b4814fd9cbe5c29b7630a7abd8d7d6e';

  // Las 4 preguntas oficiales con redacción mejorada (una sola respuesta correcta)
  const QUESTIONS = [
    {
      id: 'q1',
      shortLabel: 'P1',
      category: 'Nuestra Historia',
      question: '¿En qué año abrió sus puertas The Family Gym?',
      options: ['2018', '2019', '2020', '2022']
    },
    {
      id: 'q2',
      shortLabel: 'P2',
      category: 'Nuestros Inicios',
      question: '¿En qué lugar comenzó la historia de The Family Gym?',
      options: [
        'En una casa',
        'En la playa',
        'En un local comercial'
      ]
    },
    {
      id: 'q3',
      shortLabel: 'P3',
      category: 'Misión y Visión',
      question: '¿Cuál es la misión y visión que define a The Family Gym?',
      options: [
        'Ser un club exclusivo únicamente para atletas de competencia profesional',
        'Ser un gimnasio familiar dedicado a la atención personalizada de sus clientes',
        'Ofrecer entrenamientos únicamente de forma virtual sin sede física',
        'Enfocarse exclusivamente en la venta de suplementos deportivos'
      ]
    },
    {
      id: 'q4',
      shortLabel: 'P4',
      category: 'Disciplinas',
      question: '¿A qué disciplinas de entrenamiento se dedica The Family Gym?',
      options: [
        'Solo musculación',
        'Solo entrenamientos funcionales',
        'Musculación y entrenamientos funcionales'
      ]
    }
  ];

  // Mapa privado de validación (no se expone en el DOM de index.html)
  const ANSWER_KEY = Object.freeze({
    q1: 2,
    q2: 0,
    q3: 1,
    q4: 2
  });

  /**
   * Evalúa las respuestas seleccionadas por el participante.
   * @param {Object<string, number>} selectedMap - Ej: { q1: 2, q2: 0, q3: 1, q4: 2 }
   */
  function evaluateQuiz(selectedMap) {
    const results = {};
    let score = 0;

    QUESTIONS.forEach((q) => {
      const selectedIdx = Number.isInteger(selectedMap && selectedMap[q.id])
        ? selectedMap[q.id]
        : -1;
      const correctIdx = ANSWER_KEY[q.id];
      const isCorrect = selectedIdx === correctIdx;
      if (isCorrect) score += 1;

      results[q.id] = {
        selectedIndex: selectedIdx,
        selectedText: selectedIdx >= 0 && q.options[selectedIdx] ? q.options[selectedIdx] : 'Sin responder',
        isCorrect: isCorrect
      };
    });

    return {
      score: score,
      totalQuestions: QUESTIONS.length,
      isPerfect: score === QUESTIONS.length,
      results: results
    };
  }

  /* ─── HELPERS DE NORMALIZACIÓN Y SEGURIDAD ─────────────────── */

  function normalizeCedula(str) {
    return String(str || '').replace(/\D+/g, '');
  }

  function formatCedulaDisplay(raw) {
    const clean = String(raw || '').trim().toUpperCase();
    const digits = normalizeCedula(clean);
    if (!digits) return clean;
    const prefix = /^[VEJP]/.test(clean) ? clean[0] : 'V';
    const formatted = digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${prefix}-${formatted}`;
  }

  function normalizePhone(str) {
    let digits = String(str || '').replace(/\D+/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length > 10 && digits.startsWith('58')) {
      digits = digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.slice(1);
    }
    return digits;
  }

  function formatPhoneDisplay(raw) {
    const norm = normalizePhone(raw);
    if (norm.length === 10) {
      return `0${norm.slice(0, 3)}-${norm.slice(3, 6)}-${norm.slice(6)}`;
    }
    return String(raw || '').trim();
  }

  function formatWhatsAppUrl(phoneNorm, message) {
    const clean = normalizePhone(phoneNorm);
    const waNumber = clean.length === 10 ? `58${clean}` : String(phoneNorm || '').replace(/\D+/g, '');
    if (!waNumber) return BRAND.instagramUrl;
    const encoded = encodeURIComponent(message || `¡Hola! Te escribimos de ${BRAND.name}.`);
    return `https://wa.me/${waNumber}?text=${encoded}`;
  }

  function normalizeInstagram(str) {
    const cleaned = String(str || '').trim().replace(/^@+/, '').replace(/\s+/g, '');
    return cleaned ? `@${cleaned}` : '';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateReceiptCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    if (global.crypto && global.crypto.getRandomValues) {
      const arr = new Uint8Array(4);
      global.crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i += 1) {
        code += chars[arr[i] % chars.length];
      }
    } else {
      for (let i = 0; i < 4; i += 1) {
        code += chars[Math.floor(Math.random() * chars.length)];
      }
    }
    return `TFG-${code}`;
  }

  function formatDateTime(isoString) {
    if (!isoString) return '—';
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '—';
    try {
      return d.toLocaleString('es-VE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    } catch (e) {
      return d.toLocaleString();
    }
  }

  async function sha256Hex(text) {
    if (global.crypto && global.crypto.subtle) {
      const encoder = new TextEncoder();
      const buffer = await global.crypto.subtle.digest('SHA-256', encoder.encode(String(text)));
      return Array.from(new Uint8Array(buffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return '';
  }

  async function verifyAdminPassword(input) {
    const candidate = String(input || '');
    if (!candidate) return false;
    const digest = await sha256Hex(candidate);
    if (!digest) {
      // Respaldo solo para contextos inseguros sin crypto.subtle
      return false;
    }
    return digest === ADMIN_PASSWORD_SHA256;
  }

  /* ─── BLOQUEO POR DISPOSITIVO (LocalStorage + Cookie) ─────── */

  function setBackupCookie(value) {
    try {
      const maxAge = 60 * 60 * 24 * 180; // 180 días
      document.cookie = `${STORAGE_KEYS.deviceLock}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
    } catch (e) {
      // Ignorar si cookies están deshabilitadas
    }
  }

  function getBackupCookie() {
    try {
      const prefix = `${STORAGE_KEYS.deviceLock}=`;
      const parts = document.cookie.split(';');
      for (let i = 0; i < parts.length; i += 1) {
        const part = parts[i].trim();
        if (part.startsWith(prefix)) {
          return decodeURIComponent(part.slice(prefix.length));
        }
      }
    } catch (e) {
      // Ignorar
    }
    return null;
  }

  function saveDeviceLock(payload) {
    const data = JSON.stringify({
      fullName: payload.fullName || '',
      cedulaDisplay: payload.cedulaDisplay || '',
      receiptCode: payload.receiptCode || '',
      createdAt: payload.createdAt || new Date().toISOString()
    });
    try {
      localStorage.setItem(STORAGE_KEYS.deviceLock, data);
    } catch (e) {
      // Ignorar
    }
    setBackupCookie(data);
  }

  function getDeviceLock() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.deviceLock) || getBackupCookie();
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  }

  function clearDeviceLock() {
    try {
      localStorage.removeItem(STORAGE_KEYS.deviceLock);
      document.cookie = `${STORAGE_KEYS.deviceLock}=; max-age=0; path=/; SameSite=Lax`;
    } catch (e) {
      // Ignorar
    }
  }

  /* ─── UTILIDADES DE ALMACENAMIENTO LOCAL ───────────────────── */

  function readLocalEntries() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.entries);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function writeLocalEntries(list) {
    try {
      localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(list));
    } catch (e) {
      // Ignorar
    }
  }

  function sortEntriesDesc(list) {
    return list.slice().sort((a, b) => {
      const ta = new Date(a.createdAt || 0).getTime();
      const tb = new Date(b.createdAt || 0).getTime();
      return tb - ta;
    });
  }

  function readLocalMeta() {
    const defaults = { isOpen: true, winner: null, drawHistory: [] };
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.meta);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return Object.assign({}, defaults, parsed, {
        drawHistory: Array.isArray(parsed && parsed.drawHistory) ? parsed.drawHistory : []
      });
    } catch (e) {
      return defaults;
    }
  }

  function writeLocalMeta(meta) {
    try {
      localStorage.setItem(STORAGE_KEYS.meta, JSON.stringify(meta));
    } catch (e) {
      // Ignorar
    }
  }

  /* ─── CAPA HÍBRIDA ContestDB (Firestore + LocalStorage) ────── */

  const ContestDB = {
    db: null,
    mode: 'local', // 'cloud' | 'local'
    initialized: false,
    lastError: null,
    _metaListeners: new Set(),
    _entryListeners: new Set(),

    init() {
      if (this.initialized) return this;
      this.initialized = true;

      if (typeof global.firebase !== 'undefined' && typeof global.firebase.firestore === 'function') {
        try {
          if (!global.firebase.apps || global.firebase.apps.length === 0) {
            global.firebase.initializeApp(FIREBASE_CONFIG);
          }
          this.db = global.firebase.firestore();
          this.mode = 'cloud';
        } catch (err) {
          console.warn('No se pudo inicializar Firebase Firestore; usando modo local:', err);
          this.db = null;
          this.mode = 'local';
          this.lastError = err;
        }
      } else {
        this.mode = 'local';
      }

      return this;
    },

    _fallbackToLocal(err) {
      if (err) {
        console.warn('Respaldo a modo local activado:', err.code || err.message || err);
        this.lastError = err;
      }
      this.mode = 'local';
    },

    _notifyLocalMeta() {
      const meta = readLocalMeta();
      this._metaListeners.forEach((cb) => {
        try {
          cb({ meta, mode: this.mode, error: this.lastError });
        } catch (e) {
          console.error(e);
        }
      });
    },

    _notifyLocalEntries() {
      const entries = sortEntriesDesc(readLocalEntries());
      this._entryListeners.forEach((cb) => {
        try {
          cb({ entries, mode: this.mode, error: this.lastError });
        } catch (e) {
          console.error(e);
        }
      });
    },

    async getMeta() {
      this.init();
      const localMeta = readLocalMeta();

      if (this.mode === 'cloud' && this.db) {
        try {
          const doc = await this.db.collection(COLLECTIONS.meta).doc(COLLECTIONS.metaDoc).get();
          if (doc.exists) {
            const data = doc.data() || {};
            const merged = Object.assign({ isOpen: true, winner: null, drawHistory: [] }, data, {
              drawHistory: Array.isArray(data.drawHistory) ? data.drawHistory : []
            });
            writeLocalMeta(merged);
            return { meta: merged, mode: 'cloud', error: null };
          }
          return { meta: localMeta, mode: 'cloud', error: null };
        } catch (err) {
          this._fallbackToLocal(err);
          return { meta: localMeta, mode: 'local', error: err };
        }
      }

      return { meta: localMeta, mode: 'local', error: this.lastError };
    },

    subscribeMeta(callback) {
      this.init();
      this._metaListeners.add(callback);

      if (this.mode === 'cloud' && this.db) {
        const unsubscribe = this.db
          .collection(COLLECTIONS.meta)
          .doc(COLLECTIONS.metaDoc)
          .onSnapshot(
            (doc) => {
              this.mode = 'cloud';
              this.lastError = null;
              const defaults = { isOpen: true, winner: null, drawHistory: [] };
              const data = doc.exists ? doc.data() || {} : defaults;
              const merged = Object.assign({}, defaults, data, {
                drawHistory: Array.isArray(data.drawHistory) ? data.drawHistory : []
              });
              writeLocalMeta(merged);
              callback({ meta: merged, mode: 'cloud', error: null });
            },
            (err) => {
              this._fallbackToLocal(err);
              callback({ meta: readLocalMeta(), mode: 'local', error: err });
            }
          );

        return () => {
          this._metaListeners.delete(callback);
          if (typeof unsubscribe === 'function') unsubscribe();
        };
      }

      callback({ meta: readLocalMeta(), mode: 'local', error: this.lastError });
      return () => {
        this._metaListeners.delete(callback);
      };
    },

    async updateMeta(patch) {
      this.init();
      const current = readLocalMeta();
      const updated = Object.assign({}, current, patch, {
        updatedAt: new Date().toISOString()
      });
      writeLocalMeta(updated);

      if (this.mode === 'cloud' && this.db) {
        try {
          await this.db
            .collection(COLLECTIONS.meta)
            .doc(COLLECTIONS.metaDoc)
            .set(updated, { merge: true });
          return { meta: updated, mode: 'cloud', error: null };
        } catch (err) {
          this._fallbackToLocal(err);
          this._notifyLocalMeta();
          return { meta: updated, mode: 'local', error: err };
        }
      }

      this._notifyLocalMeta();
      return { meta: updated, mode: 'local', error: null };
    },

    async checkDuplicate(cedulaNorm, phoneNorm) {
      this.init();
      const ced = normalizeCedula(cedulaNorm);
      const tel = normalizePhone(phoneNorm);

      // 1. Revisión en Firestore si está en modo nube
      if (this.mode === 'cloud' && this.db) {
        try {
          if (ced) {
            const byCed = await this.db.collection(COLLECTIONS.entries).doc(ced).get();
            if (byCed.exists) {
              return {
                duplicate: true,
                reason: 'cedula',
                existingEntry: byCed.data()
              };
            }
          }

          if (tel) {
            const byPhone = await this.db
              .collection(COLLECTIONS.entries)
              .where('phoneNorm', '==', tel)
              .limit(1)
              .get();
            if (!byPhone.empty) {
              return {
                duplicate: true,
                reason: 'phone',
                existingEntry: byPhone.docs[0].data()
              };
            }
          }

          return { duplicate: false, reason: null, existingEntry: null };
        } catch (err) {
          this._fallbackToLocal(err);
        }
      }

      // 2. Revisión en respaldo local
      const locals = readLocalEntries();
      const existingCed = locals.find((item) => item.cedulaNorm === ced);
      if (existingCed) {
        return { duplicate: true, reason: 'cedula', existingEntry: existingCed };
      }
      const existingPhone = locals.find((item) => item.phoneNorm === tel);
      if (existingPhone) {
        return { duplicate: true, reason: 'phone', existingEntry: existingPhone };
      }

      return { duplicate: false, reason: null, existingEntry: null };
    },

    async submitEntry(rawEntry) {
      this.init();
      const cedulaNorm = normalizeCedula(rawEntry.cedulaNorm || rawEntry.cedulaDisplay);
      const phoneNorm = normalizePhone(rawEntry.phoneNorm || rawEntry.phoneDisplay);

      const dup = await this.checkDuplicate(cedulaNorm, phoneNorm);
      if (dup.duplicate) {
        return { ok: false, duplicate: true, reason: dup.reason, existingEntry: dup.existingEntry };
      }

      const entry = {
        id: cedulaNorm,
        fullName: String(rawEntry.fullName || '').trim(),
        cedulaDisplay: rawEntry.cedulaDisplay || formatCedulaDisplay(cedulaNorm),
        cedulaNorm: cedulaNorm,
        phoneDisplay: rawEntry.phoneDisplay || formatPhoneDisplay(phoneNorm),
        phoneNorm: phoneNorm,
        instagram: normalizeInstagram(rawEntry.instagram),
        answers: rawEntry.answers || {},
        results: rawEntry.results || {},
        score: Number(rawEntry.score || 0),
        totalQuestions: QUESTIONS.length,
        isPerfect: Boolean(rawEntry.isPerfect),
        receiptCode: rawEntry.receiptCode || generateReceiptCode(),
        createdAt: rawEntry.createdAt || new Date().toISOString(),
        isTest: Boolean(rawEntry.isTest)
      };

      // Guardado en Firestore (verifica existencia previa para no sobrescribir)
      if (this.mode === 'cloud' && this.db) {
        try {
          const ref = this.db.collection(COLLECTIONS.entries).doc(cedulaNorm);
          const snap = await ref.get();
          if (snap.exists) {
            return {
              ok: false,
              duplicate: true,
              reason: 'cedula',
              existingEntry: snap.data()
            };
          }
          await ref.set(entry);

          // Espejo local para disponibilidad offline
          const locals = readLocalEntries().filter((item) => item.id !== entry.id);
          locals.unshift(entry);
          writeLocalEntries(sortEntriesDesc(locals));

          return { ok: true, entry, mode: 'cloud', error: null };
        } catch (err) {
          this._fallbackToLocal(err);
        }
      }

      // Guardado local
      const locals = readLocalEntries().filter((item) => item.id !== entry.id);
      locals.unshift(entry);
      writeLocalEntries(sortEntriesDesc(locals));
      this._notifyLocalEntries();

      return { ok: true, entry, mode: 'local', error: this.lastError };
    },

    subscribeEntries(callback) {
      this.init();
      this._entryListeners.add(callback);

      if (this.mode === 'cloud' && this.db) {
        const unsubscribe = this.db
          .collection(COLLECTIONS.entries)
          .orderBy('createdAt', 'desc')
          .onSnapshot(
            (snapshot) => {
              this.mode = 'cloud';
              this.lastError = null;
              const entries = [];
              snapshot.forEach((doc) => {
                const data = doc.data() || {};
                entries.push(Object.assign({ id: doc.id }, data));
              });
              writeLocalEntries(entries);
              callback({ entries, mode: 'cloud', error: null });
            },
            (err) => {
              this._fallbackToLocal(err);
              callback({
                entries: sortEntriesDesc(readLocalEntries()),
                mode: 'local',
                error: err
              });
            }
          );

        return () => {
          this._entryListeners.delete(callback);
          if (typeof unsubscribe === 'function') unsubscribe();
        };
      }

      callback({
        entries: sortEntriesDesc(readLocalEntries()),
        mode: 'local',
        error: this.lastError
      });

      return () => {
        this._entryListeners.delete(callback);
      };
    },

    async fetchEntriesOnce() {
      this.init();
      if (this.mode === 'cloud' && this.db) {
        try {
          const snapshot = await this.db
            .collection(COLLECTIONS.entries)
            .orderBy('createdAt', 'desc')
            .get();
          const entries = [];
          snapshot.forEach((doc) => {
            entries.push(Object.assign({ id: doc.id }, doc.data() || {}));
          });
          writeLocalEntries(entries);
          return { entries, mode: 'cloud', error: null };
        } catch (err) {
          this._fallbackToLocal(err);
        }
      }

      return {
        entries: sortEntriesDesc(readLocalEntries()),
        mode: 'local',
        error: this.lastError
      };
    },

    async deleteEntry(id) {
      this.init();
      const docId = String(id || '');
      if (!docId) return { ok: false };

      if (this.mode === 'cloud' && this.db) {
        try {
          await this.db.collection(COLLECTIONS.entries).doc(docId).delete();
          const locals = readLocalEntries().filter((item) => item.id !== docId);
          writeLocalEntries(locals);
          return { ok: true, mode: 'cloud', error: null };
        } catch (err) {
          this._fallbackToLocal(err);
        }
      }

      const locals = readLocalEntries().filter((item) => item.id !== docId);
      writeLocalEntries(locals);
      this._notifyLocalEntries();
      return { ok: true, mode: 'local', error: this.lastError };
    },

    async addSampleTestEntries() {
      this.init();
      const now = Date.now();
      const samples = [
        {
          fullName: 'María Fernanda Gómez',
          cedulaDisplay: 'V-26.410.101',
          cedulaNorm: '26410101',
          phoneDisplay: '0412-555-0101',
          phoneNorm: '4125550101',
          instagram: '@mafer.fit',
          answers: { q1: 2, q2: 0, q3: 1, q4: 2 },
          offsetMin: 48
        },
        {
          fullName: 'Carlos Eduardo Rojas',
          cedulaDisplay: 'V-24.815.202',
          cedulaNorm: '24815202',
          phoneDisplay: '0424-555-0202',
          phoneNorm: '4245550202',
          instagram: '@carlosrojas.mgta',
          answers: { q1: 2, q2: 0, q3: 1, q4: 2 },
          offsetMin: 39
        },
        {
          fullName: 'Valentina Sofía Martínez',
          cedulaDisplay: 'V-28.920.303',
          cedulaNorm: '28920303',
          phoneDisplay: '0414-555-0303',
          phoneNorm: '4145550303',
          instagram: '@valemartinez',
          answers: { q1: 2, q2: 0, q3: 1, q4: 2 },
          offsetMin: 31
        },
        {
          fullName: 'Diego Alejandro Navarro',
          cedulaDisplay: 'V-25.330.404',
          cedulaNorm: '25330404',
          phoneDisplay: '0426-555-0404',
          phoneNorm: '4265550404',
          instagram: '@diegonavarro.gym',
          answers: { q1: 2, q2: 0, q3: 1, q4: 2 },
          offsetMin: 22
        },
        {
          fullName: 'Andrea Carolina Salazar',
          cedulaDisplay: 'V-27.140.505',
          cedulaNorm: '27140505',
          phoneDisplay: '0412-555-0505',
          phoneNorm: '4125550505',
          instagram: '@andreasalazar',
          answers: { q1: 1, q2: 0, q3: 1, q4: 2 },
          offsetMin: 15
        },
        {
          fullName: 'José Manuel Hernández',
          cedulaDisplay: 'V-23.650.606',
          cedulaNorm: '23650606',
          phoneDisplay: '0424-555-0606',
          phoneNorm: '4245550606',
          instagram: '',
          answers: { q1: 2, q2: 2, q3: 1, q4: 0 },
          offsetMin: 7
        }
      ];

      let added = 0;
      for (const s of samples) {
        const evalRes = evaluateQuiz(s.answers);
        const res = await this.submitEntry({
          fullName: s.fullName,
          cedulaDisplay: s.cedulaDisplay,
          cedulaNorm: s.cedulaNorm,
          phoneDisplay: s.phoneDisplay,
          phoneNorm: s.phoneNorm,
          instagram: s.instagram,
          answers: s.answers,
          results: evalRes.results,
          score: evalRes.score,
          isPerfect: evalRes.isPerfect,
          receiptCode: `TFG-T${added + 1}${s.cedulaNorm.slice(-2)}`,
          createdAt: new Date(now - s.offsetMin * 60000).toISOString(),
          isTest: true
        });
        if (res.ok) added += 1;
      }

      return { added, mode: this.mode };
    },

    async clearTestEntries() {
      this.init();
      let removed = 0;

      if (this.mode === 'cloud' && this.db) {
        try {
          const snap = await this.db
            .collection(COLLECTIONS.entries)
            .where('isTest', '==', true)
            .get();
          const batch = this.db.batch();
          snap.forEach((doc) => {
            batch.delete(doc.ref);
            removed += 1;
          });
          if (removed > 0) {
            await batch.commit();
          }
          const locals = readLocalEntries().filter((item) => !item.isTest);
          writeLocalEntries(locals);
          return { removed, mode: 'cloud' };
        } catch (err) {
          this._fallbackToLocal(err);
        }
      }

      const locals = readLocalEntries();
      const remaining = locals.filter((item) => !item.isTest);
      removed = locals.length - remaining.length;
      writeLocalEntries(remaining);
      this._notifyLocalEntries();
      return { removed, mode: 'local' };
    }
  };

  global.TFG = {
    BRAND,
    FIREBASE_CONFIG,
    COLLECTIONS,
    STORAGE_KEYS,
    QUESTIONS,
    evaluateQuiz,
    normalizeCedula,
    formatCedulaDisplay,
    normalizePhone,
    formatPhoneDisplay,
    formatWhatsAppUrl,
    normalizeInstagram,
    escapeHtml,
    generateReceiptCode,
    formatDateTime,
    verifyAdminPassword,
    saveDeviceLock,
    getDeviceLock,
    clearDeviceLock,
    ContestDB
  };
})(window);
