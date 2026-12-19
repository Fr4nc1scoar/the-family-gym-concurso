/**
 * THE FAMILY GYM — Motor de Ruleta de Desempate (Canvas HD + Audio Web + Exact Winner Math)
 */
(function (global) {
  'use strict';

  const SLICE_PALETTE = [
    { bg: '#F5C518', text: '#04081F' }, // Gold
    { bg: '#0b1b54', text: '#FFFFFF' }, // Royal Navy
    { bg: '#b91c1c', text: '#FFFFFF' }, // Festive Crimson
    { bg: '#1e3a8a', text: '#FFE066' }, // Deep Blue
    { bg: '#047857', text: '#FFFFFF' }, // Emerald Pine
    { bg: '#d97706', text: '#04081F' }, // Amber Gold
    { bg: '#312e81', text: '#FFFFFF' }, // Indigo
    { bg: '#9f1239', text: '#FFE066' }  // Burgundy
  ];

  const TWO_PI = Math.PI * 2;
  const POINTER_ANGLE = -Math.PI / 2; // 12 en punto

  function getSliceColor(index, total) {
    // Evita que la última rebanada repita el color de la primera
    if (total > 1 && index === total - 1 && index % SLICE_PALETTE.length === 0) {
      return SLICE_PALETTE[1];
    }
    return SLICE_PALETTE[index % SLICE_PALETTE.length];
  }

  function truncateLabel(name, maxLen) {
    const clean = String(name || '').trim();
    if (clean.length <= maxLen) return clean;
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) {
      const compact = `${parts[0]} ${parts[1][0]}.`;
      if (compact.length <= maxLen) return compact;
    }
    return `${clean.slice(0, maxLen - 1)}…`;
  }

  function randomFloat() {
    if (global.crypto && global.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      global.crypto.getRandomValues(arr);
      return arr[0] / (0xFFFFFFFF + 1);
    }
    return Math.random();
  }

  function launchCelebrationConfetti(durationMs) {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const colors = ['#F5C518', '#FFE066', '#dc2626', '#10b981', '#FFFFFF', '#f59e0b'];
    const pieces = Array.from({ length: 160 }, () => ({
      x: Math.random() * canvas.width,
      y: -30 - Math.random() * canvas.height * 0.35,
      w: 7 + Math.random() * 8,
      h: 5 + Math.random() * 11,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 4.5,
      vy: 2.8 + Math.random() * 4.8,
      rot: Math.random() * TWO_PI,
      vrot: (Math.random() - 0.5) * 0.2
    }));

    const start = performance.now();
    const total = durationMs || 4600;

    function tick(now) {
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
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    requestAnimationFrame(tick);
  }

  class RouletteEngine {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.pointerEl = options.pointerEl || null;
      this.logoSrc = options.logoSrc || 'assets/logo-navidad.jpg';
      this.onWinner = options.onWinner || function () {};
      this.onSpinStateChange = options.onSpinStateChange || function () {};

      this.items = [];
      this.rotation = 0;
      this.spinning = false;
      this.muted = false;
      this.audioCtx = null;
      this.lastSliceIndex = -1;
      this.lightPhase = 0;
      this.rafId = null;

      this.logoImg = new Image();
      this.logoLoaded = false;
      this.logoImg.onload = () => {
        this.logoLoaded = true;
        this.draw();
      };
      this.logoImg.src = this.logoSrc;

      this._handleResize = () => this.resize();
      window.addEventListener('resize', this._handleResize);
      this.resize();
    }

    destroy() {
      window.removeEventListener('resize', this._handleResize);
      if (this.rafId) cancelAnimationFrame(this.rafId);
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
    }

    _ensureAudio() {
      if (this.muted) return null;
      if (!this.audioCtx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (AudioCtx) {
          this.audioCtx = new AudioCtx();
        }
      }
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      return this.audioCtx;
    }

    _playTick() {
      const ctx = this._ensureAudio();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(760, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(280, ctx.currentTime + 0.045);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.055);
      } catch (e) {
        // Ignorar errores de audio
      }
    }

    _playVictoryChord() {
      const ctx = this._ensureAudio();
      if (!ctx) return;
      const notes = [523.25, 659.25, 783.99, 1046.5]; // Do mayor festivo
      notes.forEach((freq, i) => {
        try {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          const start = ctx.currentTime + i * 0.08;
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, start);
          gain.gain.setValueAtTime(0.001, start);
          gain.gain.linearRampToValueAtTime(0.09, start + 0.04);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.95);
        } catch (e) {
          // Ignorar
        }
      });
    }

    setItems(items) {
      this.items = Array.isArray(items) ? items.slice() : [];
      this.draw();
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const size = Math.max(240, Math.round(rect.width || 420));
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.size = size;
      this.canvas.width = size * dpr;
      this.canvas.height = size * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.draw();
    }

    /**
     * Calcula exactamente qué índice de rebanada está bajo el puntero superior (-Math.PI / 2).
     * Rebanada i ocupa [rotation + i*arc, rotation + (i+1)*arc].
     */
    getWinnerIndexAtRotation(rot) {
      const n = this.items.length;
      if (n === 0) return -1;
      const arc = TWO_PI / n;
      const pointerLocal = ((POINTER_ANGLE - rot) % TWO_PI + TWO_PI) % TWO_PI;
      return Math.floor(pointerLocal / arc) % n;
    }

    draw() {
      const ctx = this.ctx;
      const size = this.size || 420;
      const cx = size / 2;
      const cy = size / 2;
      const outerRadius = size / 2 - 4;
      const wheelRadius = outerRadius - 18;
      const n = this.items.length;

      ctx.clearRect(0, 0, size, size);

      // Anillo metálico dorado exterior
      const bezelGrad = ctx.createRadialGradient(cx, cy, wheelRadius - 2, cx, cy, outerRadius);
      bezelGrad.addColorStop(0, '#8a6803');
      bezelGrad.addColorStop(0.5, '#F5C518');
      bezelGrad.addColorStop(0.85, '#FFE066');
      bezelGrad.addColorStop(1, '#7a5a04');

      ctx.beginPath();
      ctx.arc(cx, cy, outerRadius, 0, TWO_PI);
      ctx.fillStyle = bezelGrad;
      ctx.fill();

      // Luces decorativas alrededor del borde
      const lightCount = Math.max(16, Math.min(24, n * 4));
      for (let i = 0; i < lightCount; i += 1) {
        const angle = (i / lightCount) * TWO_PI;
        const lx = cx + Math.cos(angle) * (outerRadius - 9);
        const ly = cy + Math.sin(angle) * (outerRadius - 9);
        const isLit = (i + Math.floor(this.lightPhase)) % 2 === 0;
        ctx.beginPath();
        ctx.arc(lx, ly, isLit ? 4 : 2.8, 0, TWO_PI);
        ctx.fillStyle = isLit ? '#FFFFFF' : '#7f1d1d';
        if (isLit) {
          ctx.shadowColor = '#FFE066';
          ctx.shadowBlur = 8;
        } else {
          ctx.shadowBlur = 0;
        }
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Fondo interior si no hay participantes
      if (n === 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
        ctx.fillStyle = '#081035';
        ctx.fill();
        return;
      }

      const arc = TWO_PI / n;
      const fontSize = n <= 4 ? 17 : n <= 8 ? 14.5 : n <= 14 ? 12.5 : 10.5;
      const maxChars = n <= 4 ? 18 : n <= 8 ? 15 : 12;

      for (let i = 0; i < n; i += 1) {
        const startAngle = this.rotation + i * arc;
        const endAngle = startAngle + arc;
        const color = getSliceColor(i, n);

        // Rebanada
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, wheelRadius, startAngle, endAngle);
        ctx.closePath();
        ctx.fillStyle = color.bg;
        ctx.fill();

        // Línea divisoria dorada
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.stroke();

        // Texto radial centrado
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(startAngle + arc / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color.text;
        ctx.font = `800 ${fontSize}px Outfit, sans-serif`;
        const label = truncateLabel(this.items[i].fullName, maxChars);
        ctx.fillText(label, wheelRadius - 16, 0);
        ctx.restore();
      }

      // Sombra interior sutil
      const innerShadow = ctx.createRadialGradient(cx, cy, wheelRadius * 0.65, cx, cy, wheelRadius);
      innerShadow.addColorStop(0, 'rgba(0,0,0,0)');
      innerShadow.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.beginPath();
      ctx.arc(cx, cy, wheelRadius, 0, TWO_PI);
      ctx.fillStyle = innerShadow;
      ctx.fill();

      // Medallón central con logo de The Family Gym
      const hubRadius = Math.max(38, wheelRadius * 0.22);
      ctx.beginPath();
      ctx.arc(cx, cy, hubRadius + 5, 0, TWO_PI);
      ctx.fillStyle = '#F5C518';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 14;
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, hubRadius, 0, TWO_PI);
      ctx.closePath();
      ctx.clip();
      if (this.logoLoaded) {
        ctx.drawImage(this.logoImg, cx - hubRadius, cy - hubRadius, hubRadius * 2, hubRadius * 2);
      } else {
        ctx.fillStyle = '#04081F';
        ctx.fillRect(cx - hubRadius, cy - hubRadius, hubRadius * 2, hubRadius * 2);
      }
      ctx.restore();
    }

    spin() {
      if (this.spinning || this.items.length < 2) return;
      this.spinning = true;
      this.onSpinStateChange(true);
      this._ensureAudio();

      const startRot = this.rotation;
      const fullTurns = 6 + Math.floor(randomFloat() * 5); // 6 a 10 vueltas completas
      const extraOffset = randomFloat() * TWO_PI;
      const totalDelta = fullTurns * TWO_PI + extraOffset;
      const duration = 5400 + Math.floor(randomFloat() * 800);
      const startTime = performance.now();

      this.lastSliceIndex = this.getWinnerIndexAtRotation(startRot);

      const animate = (now) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        // Ease-out quíntico para desaceleración natural y emocionante
        const eased = 1 - Math.pow(1 - progress, 5);

        this.rotation = startRot + totalDelta * eased;
        this.lightPhase = (elapsed / 120) % 2;

        const currentSlice = this.getWinnerIndexAtRotation(this.rotation);
        if (currentSlice !== this.lastSliceIndex) {
          this.lastSliceIndex = currentSlice;
          this._playTick();
          if (this.pointerEl) {
            this.pointerEl.style.transform = 'translateX(-50%) rotate(-12deg)';
            setTimeout(() => {
              if (this.pointerEl) {
                this.pointerEl.style.transform = 'translateX(-50%) rotate(0deg)';
              }
            }, 60);
          }
        }

        this.draw();

        if (progress < 1) {
          this.rafId = requestAnimationFrame(animate);
        } else {
          this.spinning = false;
          this.onSpinStateChange(false);
          const winnerIndex = this.getWinnerIndexAtRotation(this.rotation);
          const winner = this.items[winnerIndex];
          this._playVictoryChord();
          launchCelebrationConfetti(4800);
          this.onWinner({ winner, winnerIndex });
        }
      };

      this.rafId = requestAnimationFrame(animate);
    }
  }

  global.TFGRoulette = {
    SLICE_PALETTE,
    getSliceColor,
    RouletteEngine,
    launchCelebrationConfetti
  };
})(window);
