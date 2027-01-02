/**
 * Lightweight 60fps Canvas & CSS graphic effects engine for ŻABQUIZ.
 * Zero external dependencies, respects prefers-reduced-motion.
 */
(function () {
  var canvas = null;
  var ctx = null;
  var particles = [];
  var rafId = null;
  var COLORS = ['#7ED321', '#FACC15', '#3B82F6', '#EC4899', '#F97316', '#38BDF8', '#A855F7', '#F43F5E'];

  function reducedMotion() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch {
      return false;
    }
  }

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return canvas;
    canvas = document.createElement('canvas');
    canvas.id = 'wt-vfx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:90;';
    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    return canvas;
  }

  function resize() {
    if (!canvas) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loop() {
    if (!ctx || !canvas) { rafId = null; return; }
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.vy += p.gravity;
      p.vx *= p.drag;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= p.decay;

      if (p.life <= 0 || p.y > h + 40) {
        particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;

      if (p.shape === 'circle') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.shape === 'star') {
        var r = p.size * 0.65;
        ctx.beginPath();
        for (var s = 0; s < 5; s++) {
          var ang = (s * 4 * Math.PI) / 5 - Math.PI / 2;
          var px = Math.cos(ang) * r;
          var py = Math.sin(ang) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.28, p.size, p.size * 0.56);
      }
      ctx.restore();
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(loop);
    } else {
      rafId = null;
      ctx.clearRect(0, 0, w, h);
    }
  }

  function kick() {
    if (!rafId) rafId = requestAnimationFrame(loop);
  }

  function confetti(opts) {
    if (reducedMotion()) return;
    ensureCanvas();
    var count = (opts && opts.count) || 55;
    var originX = (opts && typeof opts.originX === 'number') ? opts.originX : window.innerWidth * 0.5;
    var originY = (opts && typeof opts.originY === 'number') ? opts.originY : window.innerHeight * 0.35;
    var spread = (opts && opts.spread) || window.innerWidth * 0.35;
    var palette = (opts && opts.colors) || COLORS;

    for (var i = 0; i < count; i++) {
      var angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      var speed = 5 + Math.random() * 11;
      particles.push({
        x: originX + (Math.random() - 0.5) * spread * 0.35,
        y: originY + (Math.random() - 0.5) * 24,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - Math.random() * 3,
        gravity: 0.28 + Math.random() * 0.14,
        drag: 0.985,
        size: 7 + Math.random() * 7,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        shape: Math.random() < 0.2 ? 'circle' : (Math.random() < 0.18 ? 'star' : 'rect'),
        life: 1,
        decay: 0.009 + Math.random() * 0.009,
      });
    }
    kick();
  }

  function victoryRain() {
    if (reducedMotion()) return;
    confetti({ count: 70, originX: window.innerWidth * 0.2, originY: window.innerHeight * 0.18 });
    setTimeout(function () {
      confetti({ count: 70, originX: window.innerWidth * 0.8, originY: window.innerHeight * 0.18 });
    }, 220);
    setTimeout(function () {
      confetti({ count: 80, originX: window.innerWidth * 0.5, originY: window.innerHeight * 0.12 });
    }, 480);
  }

  function streakBurst(streak) {
    if (reducedMotion()) return;
    confetti({
      count: Math.min(95, 45 + (streak || 2) * 10),
      colors: ['#FACC15', '#7ED321', '#FB923C', '#FEF08A'],
    });
    popText(streak >= 4 ? '🔥 SERIA x' + streak + '!' : '⚡ x' + streak + ' SERIA!');
  }

  function flash(type) {
    if (reducedMotion()) return;
    var el = document.createElement('div');
    el.className = 'vfx-flash ' + (type === 'wrong' ? 'wrong' : 'correct');
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 520);
  }

  function shake(target) {
    if (reducedMotion()) return;
    var el = target || document.querySelector('main');
    if (!el) return;
    el.classList.remove('vfx-shake');
    void el.offsetWidth;
    el.classList.add('vfx-shake');
    setTimeout(function () { el.classList.remove('vfx-shake'); }, 450);
  }

  function popText(text) {
    if (reducedMotion()) return;
    var el = document.createElement('div');
    el.className = 'vfx-pop';
    el.textContent = text;
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1150);
  }

  window.WT_VFX = {
    confetti: confetti,
    victoryRain: victoryRain,
    streakBurst: streakBurst,
    flash: flash,
    shake: shake,
    popText: popText,
  };
})();
