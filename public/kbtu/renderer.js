/*
  - reveal: появление контента по числам pensatori-irrazionali (03, 07);
  - tear: переход между секциями рваной кромкой по модели unbelievablycrap (03, 07);
  - createGlyphObject: объёмные объекты из глифов тем же шейдером, что портрет;
  - createAscii: живые ASCII-миниатюры на Canvas2D;
  - блоки: «Обо мне», «Образование», «Предметы», «Вне учёбы», «Проекты», «Навыки», «Планы», «Контакты», лого, футер.
  Всё рисуется только когда видно. При reduced motion — статичные кадры, без JS — обычная страница.
*/
(() => {
  'use strict';
  const { T, root, reduced, capFps, css, clamp01, hash, rgba, MONO, perf, fontsReady, onScroll, scrollTick, noise2, VS_POINTS, FS_POINTS, FS_HALO, HALO, GLSL_SHIM, RAMP, GLOW, DEG, createFieldLayer } = window.PROTO;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const coarse = matchMedia('(pointer: coarse)');
  // Контент прячется до появления только под этим классом: если blocks.js не запустился, текст виден.
  if (!reduced()) root.classList.add('reveal-on');

  // Палитры глифов: 6 ступеней от слабого к сильному плюс акцент.
  const PAL = {
    dark: ['#6c6c6c', '#848484', '#9c9c9c', '#b4b4b4', '#d0d0d0', '#f0f0f0', '#e84e53'],
    light: ['#a4a4a8', '#8a8a8e', '#707074', '#56565a', '#3a3a3e', '#0b0b0c', '#e84e53'],
    red: ['#6e2226', '#8e2b30', '#b2363c', '#d44449', '#e84e53', '#ff8a8e', '#f0f0f0'],
  };
  const themeOf = (el) => (el.closest('[data-theme]') || root).dataset.theme || 'dark';
  const vars = (el) => { const cs = getComputedStyle(el); const g = (n) => cs.getPropertyValue(n).trim(); return { fg: g('--color-text-primary'), fg2: g('--color-text-secondary'), fg3: g('--color-text-tertiary'), line: g('--color-line'), bg: g('--color-bg'), raised: g('--color-bg-raised'), accent: '#e84e53' }; };

  // Указатель на всю страницу: объекты поворачиваются к нему, миниатюры видят его в своих координатах.
  const pointer = { x: innerWidth / 2, y: innerHeight / 2, has: false };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; pointer.x = e.clientX; pointer.y = e.clientY; pointer.has = true; }, { passive: true });

  // Один IntersectionObserver на «видно / не видно» с колбэком на элемент.
  const watch = (() => {
    const map = new Map();
    const io = new IntersectionObserver((ens) => { for (const en of ens) { const f = map.get(en.target); if (f) f(en.isIntersecting, en); } }, { rootMargin: '10% 0px' });
    return (el, fn) => { map.set(el, fn); io.observe(el); };
  })();

  // Почерк: текст въезжает сбоку на 1rem, слова выходят из размытия по очереди. Длинно, мягко, быстрое начало.
  const EASE_REVEAL = 'cubic-bezier(0.175, 0.885, 0.32, 1)';
  const EASE_P2 = 'cubic-bezier(0.25, 0.46, 0.45, 0.94)';
  function splitWords(el) {
    if (el.dataset.split) return [...el.querySelectorAll('.rw')];
    el.dataset.split = '1';
    const walk = (node) => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const part of n.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.append(document.createTextNode(part)); continue; }
            const w = document.createElement('span'); w.className = 'rw'; w.textContent = part; frag.append(w);
          }
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains('br')) walk(n);
      }
    };
    const text = el.textContent;
    walk(el);
    // VoiceOver читает слова-спаны по одному: исходный текст отдаём скрытой копией, анимированную прячем.
    if (!el.closest('[aria-hidden="true"]')) {
      const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true'); vis.append(...el.childNodes);
      const sr = document.createElement('span'); sr.className = 'visually-hidden'; sr.textContent = text.trim();
      el.append(sr, vis);
    }
    return [...el.querySelectorAll('.rw')];
  }
  // Пока секция под кромкой, её появление ждёт: анимация не должна сыграть невидимой.
  const tearOf = (el) => tears.find((t) => t.el.contains(el));
  function whenOpen(el, fn) {
    const t = tearOf(el);
    if (!t || t.p >= 0.5) { fn(); return; }
    // Ждём событие от apply(), а не крутим кадры: ушли выше зоны — цикл не висит.
    (t.waiters || (t.waiters = [])).push(fn);
  }
  // Одноразовые появления по линии экрана (2g). Не IntersectionObserver: рывок колесом может перескочить элемент целиком,
  // и наблюдатель тогда молчит. Один обработчик скролла на все элементы: сначала читаем все rect, потом зовём колбэки.
  // pass(skipped): верх элемента выше line·экрана; skipped — элемент уже целиком ушёл за верх (показать без анимации).
  // reset (необязательно): элемент снова ниже экрана — спрятать, pass сработает ещё раз.
  const lineWatch = new Set();
  // Первая проверка — одним проходом в следующем кадре, а не на каждую регистрацию.
  let lineKick = 0;
  function onLine(el, line, pass, reset) { lineWatch.add({ el, line, pass, reset, on: false }); if (!lineKick) lineKick = requestAnimationFrame(() => { lineKick = 0; scrollTick(true); }); }
  onScroll.add(() => {
    if (!lineWatch.size) return;
    const H = innerHeight, hits = [];
    for (const w of lineWatch) { const r = w.el.getBoundingClientRect(); if (!w.on && r.top < H * w.line) hits.push([w, r.bottom < 0]); else if (w.on && w.reset && r.top > H) hits.push([w, null]); }
    for (const [w, skipped] of hits) {
      if (skipped === null) { w.on = false; w.reset(); continue; }
      w.on = true; if (!w.reset) lineWatch.delete(w); w.pass(skipped);
    }
  });
  // Строки по offsetTop слов: каждая строка получает свою задержку сдвига.
  const linesOf = (words) => { const lines = []; let top = null; for (const w of words) { const t = w.offsetTop; if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; } lines[lines.length - 1].push(w); } return lines; };
  function playText(el) {
    const words = splitWords(el), lines = linesOf(words);
    let k = 0;
    lines.forEach((line, li) => line.forEach((w) => {
      w.animate([{ transform: 'translateX(1rem)' }, { transform: 'none' }], { duration: 1200, delay: li * 100, easing: EASE_P2, fill: 'backwards' });
      w.animate([{ opacity: 0, filter: 'blur(10px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: 1200, delay: k++ * 20, easing: EASE_P2, fill: 'backwards' });
    }));
  }
  const PLAY = {
    text: playText,
    label: (el) => el.animate([{ opacity: 0, transform: 'translateX(1rem)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 1200, easing: EASE_P2, fill: 'backwards' }),
    item: (el, i) => el.animate([{ opacity: 0, transform: 'translateY(5%)', filter: 'blur(8px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }], { duration: 1600, delay: i * 50, easing: EASE_REVEAL, fill: 'backwards' }),
  };
  function initReveal() {
    const els = [...document.querySelectorAll('[data-reveal]')];
    if (reduced()) { els.forEach((el) => el.setAttribute('data-shown', '')); return; }
    // Пачка: элементы, вошедшие в одном кадре, получают шаг 50 мс по порядку. Уже ушедшее за верх показываем сразу.
    let batch = [], raf = 0;
    const flush = () => { raf = 0; const b = batch; batch = []; whenOpen(b[0], () => b.forEach((el, i) => { el.setAttribute('data-shown', ''); (PLAY[el.dataset.reveal] || PLAY.item)(el, i); })); };
    els.forEach((el) => onLine(el, 0.8, (skipped) => {
      if (el.hasAttribute('data-shown')) return;
      if (skipped) { el.setAttribute('data-shown', ''); return; }
      batch.push(el); if (!raf) raf = requestAnimationFrame(flush);
    }));
    // Фокус с клавиатуры показывает блок сразу: фокус не должен стоять на невидимом элементе.
    document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-reveal]:not([data-shown])'); if (el) el.setAttribute('data-shown', ''); });
  }

  // Заголовок: слова поднимаются из-под маски (1400 мс, шаг 100 мс), последние буквы перебирают глифы.
  // Обратимо: когда заголовок уходит вниз за экран, он снова прячется и сыграет ещё раз.
  // Заголовки (2f): слова выходят из размытия по очереди — мягко, без выезда из маски и без перебора глифов.
  function initTitles() {
    document.querySelectorAll('.title').forEach((h) => {
      const text = h.textContent.trim();
      h.setAttribute('aria-label', text);
      h.replaceChildren(...text.split(/(\s+)/).map((w) => {
        if (/^\s+$/.test(w)) return document.createTextNode(' ');
        const m = document.createElement('span'); m.className = 'tw'; m.setAttribute('aria-hidden', 'true');
        const i = document.createElement('span'); i.className = 'twi'; i.textContent = w; m.append(i); return m;
      }));
      if (reduced()) return;
      const inner = [...h.querySelectorAll('.twi')];
      let anims = [];
      const HIDDEN = { filter: 'blur(12px)', opacity: 0, transform: 'translateY(30%)' };
      const show = () => {
        anims.forEach((a) => a.cancel());
        anims = inner.map((el, i) => el.animate([HIDDEN, { filter: 'blur(0px)', opacity: 1, transform: 'none' }], { duration: 1100, delay: i * 80, easing: EASE_REVEAL, fill: 'both' }));
        // После появления фильтр снимаем: размытие на каждом кадре скролла не нужно.
        Promise.all(anims.map((a) => a.finished)).then(() => { anims.forEach((a) => a.cancel()); anims = []; }).catch(() => {});
      };
      const hide = () => { anims.forEach((a) => a.cancel()); anims = inner.map((el) => el.animate([HIDDEN], { duration: 0, fill: 'forwards' })); };
      hide();
      // Выше линии 80 % экрана — показать (уже ушёл за верх — сразу, без анимации). Ниже экрана — снова спрятать.
      onLine(h, 0.8, (skipped) => { if (skipped) { anims.forEach((a) => a.cancel()); anims = []; } else whenOpen(h, show); }, hide);
    });
  }

  // Крупное заявление: слова набирают цвет по скроллу (от третичного к основному).
  function initScrubWords() {
    document.querySelectorAll('[data-scrub-words]').forEach((p) => {
      const words = splitWords(p);
      if (reduced()) return;
      p.classList.add('scrubbing');
      let lastK = -1;
      const upd = () => {
        const r = p.getBoundingClientRect();
        if (r.bottom < -100 || r.top > innerHeight + 100) return;
        const prog = clamp01((innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.45));
        const k = Math.round(prog * words.length);
        if (k === lastK) return; lastK = k;
        words.forEach((w, i) => w.classList.toggle('lit', i < k));
      };
      onScroll.add(upd); upd();
    });
  }

  // Перебор глифов для коротких слов (Kaspi / Freedom / Kolesa) при входе.
  // Исходное слово хранится в data-word: повторный запуск поверх незаконченного не запомнит перебранный текст.
  function scrambleIn(el, dur = 700) {
    const word = el.dataset.word ?? (el.dataset.word = el.textContent), POOL = '#%@&$*+=/<>01', t0 = performance.now(), run = (el._scr = (el._scr || 0) + 1);
    const step = (now) => {
      if (el._scr !== run) return;
      const k = (now - t0) / dur; if (k >= 1) { el.textContent = word; return; }
      const keep = Math.floor(k * word.length);
      el.textContent = word.slice(0, keep) + [...word.slice(keep)].map((c, j) => POOL[(hash(j + keep, Math.floor(now / 40)) * POOL.length) | 0]).join('');
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Плавный скролл колесом и клавишами, как Lenis (lerp 0,1). Только мышь, не при reduced motion.
  // Каждый шаг сразу пересчитывает всё, что зависит от scrollY (scrollTick): закреплённый кадр перехода не дрожит.
  function initSmoothScroll() {
    if (reduced() || coarse.matches) return;
    let target = scrollY, cur = scrollY, raf = 0, own = false;
    const max = () => document.documentElement.scrollHeight - innerHeight;
    const tick = () => {
      cur += (target - cur) * 0.1;
      if (Math.abs(target - cur) < 0.5) cur = target;
      own = true; scrollTo({ top: cur, behavior: 'instant' }); scrollTick();
      raf = cur !== target ? requestAnimationFrame(tick) : 0;
    };
    // Колесо отдаём браузеру, только если под курсором есть то, что само прокручивается в эту сторону.
    // Раньше так пропускался весь терминал навыков, и нативный скролл дрался с плавным: страница прыгала назад.
    const canScroll = (el, dy) => {
      for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        if (el.scrollHeight <= el.clientHeight + 1) continue;
        const oy = getComputedStyle(el).overflowY; if (oy !== 'auto' && oy !== 'scroll') continue;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      return false;
    };
    const go = (dy) => {
      if (!raf) { cur = scrollY; target = scrollY; }
      target = Math.max(0, Math.min(max(), target + dy));
      if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener('wheel', (e) => {
      if (e.ctrlKey || e.defaultPrevented || e.deltaMode !== 0 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (e.target.closest && (e.target.closest('dialog') || canScroll(e.target, e.deltaY))) return;
      e.preventDefault(); go(e.deltaY);
    }, { passive: false });
    // Клавиши прокрутки идут тем же путём: нативный скролл двигает страницу раньше, чем JS успевает закрепить кадр.
    const KEYS = { ArrowDown: 80, ArrowUp: -80, PageDown: 0.9, PageUp: -0.9, ' ': 0.9 };
    addEventListener('keydown', (e) => {
      const el = document.activeElement, k = KEYS[e.key];
      const busy = el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|SUMMARY)$/.test(el.tagName) || el.closest('dialog'));
      if (k !== undefined && !busy && !e.defaultPrevented && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        const v = Math.abs(k) < 1 ? k * innerHeight : k;
        go(e.key === ' ' && e.shiftKey ? -v : v);
        return;
      }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      cur = target = scrollY;
    });
    addEventListener('scroll', () => { if (own) { own = false; return; } if (!raf) { cur = target = scrollY; } }, { passive: true });
    document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]') && raf) { cancelAnimationFrame(raf); raf = 0; } });
  }

  /* ================= переход рваной кромкой: закреплённый кадр (07, «Переходы», 2e) ================= */
  // Секция B наезжает на последний экран A. Пока скролл проходит ход T = 40svh, оба кадра стоят на месте:
  // A сдвигается вниз на s, B вверх на T − s (transform), снизу поднимается рваная кромка, привязанная к сетке символов.
  // Глаз видит неподвижную картинку, по которой проходит край, а не сначала стык блоков, потом анимацию.
  // На сенсорных экранах скролл нативный и JS отстаёт на кадр: там кадр не закрепляется, кромка идёт по едущим секциям.
  // Шум кромки — value noise 5 октав, амплитуда 0,095 экрана; островки над кромкой — отдельные ячейки.
  // 2f: ход длиннее (0,55 экрана) и доводка мягче — кромка идёт плавнее. Бахрома с градацией: у края плотные глифы старой темы,
  // глубже реже ('=+', '-:', '.'), так ячейка «дорастает», а не выскакивает целиком. Глубина бахромы — FD строк.
  const TEAR = { travel: 0.55, amp: 0.095, cw: 12, ch: 18, follow: 0.26, lag: 0.3, nx: 0.085, ny: 0.13, fringe: '#%@&$8=+-:.', FD: 3.2 };
  const tears = [];
  // Анимация под полностью закрытой кромкой не рисуется: блок B лежит поверх последнего экрана A.
  // Цикл засыпает и просыпается, когда кромка снова открывает A или страница скроллится.
  const sleepers = new Set();
  const covered = (el) => {
    for (const t of tears) if (t.done && t.prev.contains(el) && el.getBoundingClientRect().top >= t.el.getBoundingClientRect().top - 1) return true;
    return false;
  };
  const sleep = (fn) => sleepers.add(fn);
  const wake = () => { if (!sleepers.size) return; const a = [...sleepers]; sleepers.clear(); a.forEach((f) => f()); };
  const shifts = new Map();
  let pin = false;
  // Координата в документе без transform: offsetTop его не учитывает.
  const docTop = (el) => { let y = 0; for (let n = el; n; n = n.offsetParent) y += n.offsetTop; return y; };
  const headerOffset = () => (matchMedia('(min-width: 48em)').matches ? document.querySelector('.site-header').offsetHeight : 0) + 16;
  function initTears() {
    const els = [...document.querySelectorAll('.tear')];
    if (reduced() || matchMedia('(forced-colors: active)').matches) return;
    pin = !coarse.matches;
    for (const el of els) {
      const prev = el.previousElementSibling;
      const fringe = document.createElement('canvas'); fringe.className = 'tear-fringe'; fringe.setAttribute('aria-hidden', 'true'); el.prepend(fringe);
      const t = { el, prev, fringe, fctx: fringe.getContext('2d'), p: 0, pt: 0, forced: false, O: 0, T: 1, s0: 0, b0: 0, tA: 0, tB: 0, top: 0, from: themeOf(prev), to: el.dataset.theme, done: false, last: -1 };
      // Фокус внутри секции открывает её сразу: фокус не должен прятаться под кромкой.
      el.addEventListener('focusin', () => { t.forced = true; t.pt = 1; t.p = 1; apply(t); });
      // Фокус ушёл из секции без прокрутки: кромка возвращается к положению по скроллу.
      el.addEventListener('focusout', (e) => { if (!el.contains(e.relatedTarget)) { t.forced = false; update(); } });
      tears.push(t);
    }
    root.classList.add('tears-on');
    try { layout(); } catch (err) {
      // Раскладка не удалась (например, браузер не дал canvas): секции остаются встык и видимыми.
      console.warn('переходы выключены', err);
      tears.forEach((t) => { t.el.style.marginTop = ''; t.el.style.transform = ''; t.prev.style.transform = ''; t.fringe.remove(); });
      tears.length = 0; root.classList.remove('tears-on'); return;
    }
    let rt, lastW = innerWidth;
    const relayout = () => { clearTimeout(rt); rt = setTimeout(() => { layout(); update(); }, 150); };
    // На телефоне панель браузера меняет высоту окна: пересчёт по одной высоте сдвигал бы страницу.
    addEventListener('resize', () => { if (coarse.matches && innerWidth === lastW) return; lastW = innerWidth; relayout(); });
    // Высота блоков меняется (раскрыли курс, догрузился шрифт): зоны переходов считаются заново.
    const ro = new ResizeObserver(relayout);
    document.querySelectorAll('main > *').forEach((el) => ro.observe(el));
    onScroll.add(update);
    update();
    // Загрузка посреди страницы: пройденные переходы сразу открыты, без анимации.
    for (const t of tears) { t.p = t.pt; apply(t); }
    window.PROTO.jump = jump;
    window.PROTO.covered = covered; window.PROTO.sleep = sleep;
    // Якоря ведут туда, где переход уже закончен. Браузер считал бы цель по сдвинутой (transform) рамке.
    document.addEventListener('click', (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || a.closest('dialog')) return;
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      const target = id && id !== 'main' && document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      jump(target);
      history.pushState(null, '', `#${id}`);
      const h = target.matches('h1, h2, h3') ? target : target.querySelector('h1, h2, h3') || target;
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '-1');
      h._jump = true; h.focus({ preventScroll: true });
    });
    if (location.hash) { let id = location.hash.slice(1); try { id = decodeURIComponent(id); } catch (err) { /* битый якорь вроде #%E0: ищем как есть */ } const target = document.getElementById(id); if (target) jump(target, 'instant'); }
    // Tab: браузер прокручивает к фокусу по текущему сдвигу секции, а после прокрутки сдвиг другой.
    // Через кадр сверяем, где фокус оказался, и докручиваем (сходится за 1–2 шага).
    document.addEventListener('focusin', (e) => {
      // Только фокус с клавиатуры и только то, что помещается в экран: клик фокусирует main (цель «к содержанию»).
      const el = e.target; if (!(el instanceof Element) || el.closest('dialog') || el === document.querySelector('main') || !el.matches(':focus-visible')) return;
      // Заголовок цели якоря: туда уже едет плавный jump(), докрутка бы его оборвала.
      if (el._jump) { delete el._jump; return; }
      if (el.getBoundingClientRect().height > innerHeight * 0.8) return;
      let n = 0;
      const fix = () => {
        scrollTick(true);
        const r = el.getBoundingClientRect(), top = headerOffset();
        // Кнопка «Меню» внизу экрана (до 1280 px) тоже закрывает фокус.
        const menu = [...document.querySelectorAll('.menu-btn')].find((b) => b.offsetParent && !b.hasAttribute('data-hidden') && b !== el);
        const bottom = menu ? Math.min(innerHeight, menu.getBoundingClientRect().top - 8) : innerHeight;
        // Внутри зоны и после неё последний экран A закрыт блоком B. Считаем по геометрии: elementFromPoint
        // пробивает ещё не появившиеся (visibility: hidden) элементы B насквозь.
        const under = tears.find((t) => {
          if (t.p <= 0.001 || !t.prev.contains(el)) return false;
          const e = -TEAR.amp + (1 + 2 * TEAR.amp) * t.p;
          const edge = t.done ? t.el.getBoundingClientRect().top : innerHeight * (1 - e - TEAR.amp);
          return r.bottom > edge;
        });
        if ((!under && r.top >= top && r.bottom <= bottom) || n++ > 3) return;
        // Под кромкой: возвращаемся к началу зоны, там A открыт целиком.
        if (under) scrollTo({ top: Math.min(scrollY, under.s0), behavior: 'instant' });
        else scrollTo({ top: scrollY + (r.top + r.height / 2 - (top + bottom) / 2), behavior: 'instant' });
        // Прыжок мгновенный: кромки ставим сразу на место, без доводки, иначе секунду фокус закрывает уезжающий блок.
        scrollTick(true); for (const t of tears) { t.p = t.pt; apply(t); }
        requestAnimationFrame(fix);
      };
      requestAnimationFrame(() => requestAnimationFrame(fix));
    });
  }
  function jump(target, behavior) {
    let y = docTop(target) - headerOffset();
    const t = tears.find((q) => q.el === target || q.el.contains(target));
    if (t) y = Math.max(y, t.s0 + t.T);
    scrollTo({ top: Math.max(0, y), behavior: behavior || (reduced() ? 'auto' : 'smooth') });
  }
  function layout() {
    const vh = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    for (const t of tears) {
      t.T = Math.round(vh * TEAR.travel);
      t.O = Math.min(vh, t.prev.offsetHeight);
      t.el.style.marginTop = `${-Math.max(0, t.O - t.T)}px`;
      t.s0 = docTop(t.prev) + t.prev.offsetHeight - vh;
      t.b0 = docTop(t.el);
      t.fh = Math.min(t.el.offsetHeight, t.O + t.T);
      t.fringe.style.height = `${t.fh}px`;
      // Холст бахромы занимает память (до 78 МБ на 2560 px при dpr 2): заводим его, только пока идёт переход.
      t.fringe.width = 0; t.fringe.height = 0;
      // Атлас бахромы: глифы цветом старой темы (строка 0) и красные (строка 1).
      const at = t.atlas || (t.atlas = document.createElement('canvas')), ac = at.getContext('2d');
      t.dpr = dpr; at.width = Math.round(TEAR.fringe.length * TEAR.cw * dpr); at.height = Math.round(2 * TEAR.ch * dpr);
      ac.setTransform(dpr, 0, 0, dpr, 0, 0); ac.font = `500 13px ${MONO()}`; ac.textBaseline = 'top';
      [t.from === 'light' ? '#ededed' : '#0b0b0c', '#e84e53'].forEach((c, r) => { ac.fillStyle = c; [...TEAR.fringe].forEach((g, i) => ac.fillText(g, i * TEAR.cw + 2, r * TEAR.ch + 2)); });
      // Шум ячеек не зависит от скролла: считаем один раз на раскладку.
      t.W = t.el.clientWidth; t.H = t.el.offsetHeight; t.band = null;
      t.cols = Math.ceil(t.W / TEAR.cw); t.rows = Math.ceil(t.H / TEAR.ch);
      t.nz = new Float32Array(t.cols * t.rows);
      for (let y = 0; y < t.rows; y++) for (let x = 0; x < t.cols; x++) t.nz[y * t.cols + x] = TEAR.amp * 2 * (noise2(x * TEAR.nx, y * TEAR.ny) - 0.5);
      t.last = -1; t.done = false;
    }
  }
  let tearRaf = 0, tearLast = 0;
  function update() {
    const y = scrollY;
    for (const t of tears) {
      const sc = Math.min(t.T, Math.max(0, y - t.s0));
      let nat = sc / t.T;
      if (nat > 0.995) nat = 1;
      // Открыта принудительно, только пока фокус внутри секции.
      if (t.forced && !t.el.contains(document.activeElement)) t.forced = false;
      t.pt = t.forced ? 1 : nat;
      t.tA = pin ? sc : 0; t.tB = pin ? sc - t.T : 0;
      t.top = t.b0 + t.tB - y;
    }
    // Сдвиг секции — сумма закрепления на входе (вверх) и на выходе (вниз). Пишем, только если изменился.
    shifts.clear();
    for (const t of tears) { shifts.set(t.prev, (shifts.get(t.prev) || 0) + t.tA); shifts.set(t.el, (shifts.get(t.el) || 0) + t.tB); }
    for (const [el, v] of shifts) { const tr = v ? `translate3d(0, ${v}px, 0)` : ''; if (el._tr !== tr) { el.style.transform = tr; el._tr = tr; } }
    if (!tearRaf) { tearLast = performance.now(); tearRaf = requestAnimationFrame(follow); }
    wake();
  }
  let lastActive = null;
  function follow(now) {
    tearRaf = 0;
    const dt = Math.min(0.05, (now - tearLast) / 1000); tearLast = now;
    let again = false;
    // Анимируется только переход, в зоне которого сейчас скролл. Остальные сразу встают на цель:
    // при быстром скролле два перехода не наслаиваются (п. 5 отзыва на 2e).
    const y = scrollY, zone = tears.find((t) => y >= t.s0 - 2 && y <= t.s0 + t.T + 2);
    // Вышли из зоны — переход доезжает плавно, пока не начался следующий: без скачка кромки.
    if (zone) lastActive = zone;
    const active = lastActive;
    for (const t of tears) {
      if (t !== active && !t.forced) t.p = t.pt;
      else {
        t.p += (t.pt - t.p) * (1 - Math.exp(-dt / TEAR.follow));
        // Отставание не больше lag: кадр закреплён сразу, кромка не должна отставать от него на полэкрана.
        if (t.pt - t.p > TEAR.lag) t.p = t.pt - TEAR.lag; else if (t.p - t.pt > TEAR.lag) t.p = t.pt + TEAR.lag;
      }
      if (Math.abs(t.pt - t.p) < 0.002) t.p = t.pt; else again = true;
      apply(t);
    }
    if (again) tearRaf = requestAnimationFrame(follow);
    headerTheme();
  }
  function apply(t) {
    if (t.waiters && t.p >= 0.5) { const w = t.waiters; t.waiters = null; w.forEach((fn) => fn()); }
    const t0 = performance.now();
    const el = t.el, fc = t.fctx;
    if (t.p >= 1) {
      if (!t.done) { el.style.clipPath = 'none'; t.fringe.width = 0; t.fringe.height = 0; t.band = null; t.done = true; t.last = 1; }
      return;
    }
    if (t.done) { t.done = false; wake(); }
    const live = t.p > 0.001;
    if (live && !t.fringe.width) { t.fringe.width = Math.round(t.W * t.dpr); t.fringe.height = Math.round(t.fh * t.dpr); fc.setTransform(t.dpr, 0, 0, t.dpr, 0, 0); t.band = null; t.last = -1; }
    else if (!live && t.fringe.width) { t.fringe.width = 0; t.fringe.height = 0; t.band = null; }
    const q = Math.round(t.p * 600) / 600;
    const top = t.top;
    const key = q + top * 1e-4;
    if (key === t.last) return; t.last = key;
    const vh = innerHeight, W = t.W, H = t.H, { cw, ch, amp } = TEAR;
    const e = -amp + (1 + 2 * amp) * q;
    // Полоса кромки в строках секции: выше всё закрыто, ниже всё открыто.
    const yTop = vh * (1 - (e + amp)) - top, yBot = vh * (1 - (e - amp)) - top;
    const r0 = Math.max(0, Math.floor(yTop / ch)), r1 = Math.min(Math.ceil(H / ch), Math.ceil(yBot / ch) + Math.ceil(TEAR.FD));
    const cols = Math.ceil(W / cw);
    let d = '';
    const full = Math.max(0, r1 * ch);
    if (full < H) d += `M0 ${full}H${W}V${H}H0Z`;
    // Чистим только прошлую полосу бахромы.
    if (live && t.band) fc.clearRect(0, t.band[0], W, t.band[1] - t.band[0]);
    t.band = [r0 * ch, r1 * ch + ch];
    const atlas = t.atlas, dpr = t.dpr, k = vh / ch, FD = TEAR.FD;
    for (let y = r0; y < r1; y++) {
      let run = -1;
      const f = 1 - (top + (y + 0.5) * ch) / vh, inRows = y < t.rows;
      for (let x = 0; x <= cols; x++) {
        // Глубина ячейки под кромкой в строках: < 0 — ещё закрыта.
        const dr = x < cols ? (e + (inRows && x < t.cols ? t.nz[y * t.cols + x] : 0) - f) * k : -1;
        const on = dr > 0;
        if (on && run < 0) run = x;
        if (!on && run >= 0) { d += `M${run * cw} ${y * ch}H${x * cw}V${(y + 1) * ch}H${run * cw}Z`; run = -1; }
        // Бахрома: у самого края плотный глиф старой темы (из атласа), глубже реже, после FD строк — ничего.
        if (live && on && dr < FD) {
          const h = hash(y, x), gi = dr < 0.8 ? (h * 6) | 0 : dr < 1.6 ? 6 + ((h * 2) | 0) : dr < 2.4 ? 8 + ((h * 2) | 0) : 10;
          if (dr > 2.4 && h > 0.6) continue;
          const red = dr < 0.8 && hash(x, y) < 0.22 ? 1 : 0;
          fc.drawImage(atlas, gi * cw * dpr, red * ch * dpr, cw * dpr, ch * dpr, x * cw, y * ch, cw, ch);
        }
      }
    }
    el.style.clipPath = d ? `path(evenodd, '${d}')` : 'inset(0 0 100% 0)';
    perf.tear = performance.now() - t0;
  }

  // Шапка берёт тему того, что под ней: секции или кромки.
  const header = document.querySelector('.site-header');
  const themed = [...document.querySelectorAll('main > [data-theme], .site-footer')];
  function headerTheme() {
    const y = header.offsetHeight / 2;
    let theme = 'dark';
    for (const el of themed) {
      const r = el.getBoundingClientRect();
      if (r.top > y || r.bottom <= y) continue;
      const t = tears.find((q) => q.el === el);
      if (t && t.p < 1) {
        const e = -TEAR.amp + (1 + 2 * TEAR.amp) * t.p;
        if (1 - y / innerHeight >= e) continue; // ещё под кромкой — берём то, что ниже по списку раньше
      }
      theme = el.dataset.theme;
    }
    if (header.dataset.theme !== theme) header.dataset.theme = theme;
  }
  onScroll.add(headerTheme);

  /* ================= объём из глифов: общий движок (07, «Объекты») ================= */
  // Сетка уровней и глубины → точки с нормалями → тот же поворот и свет, что у портрета.
  // Боковые стенки: граничные ячейки повторены на 4 слоях вглубь — при повороте видна толщина, она красная.
  const VS_OBJ = `#version 300 es
  precision highp float;
  in vec2 aCell; in float aD; in vec3 aN; in float aL; in vec4 aR; in float aSide;
  uniform vec2 uRes, uCell, uCenter, uSlot; uniform float uDpr, uPad, uCols, uRows, uN;
  uniform vec4 uRot; uniform float uFocal, uDepthPx; uniform vec3 uLight;
  uniform float uScatter, uW, uH, uSideRed, uT, uHalo, uClock;
  out vec2 vGlyph; out float vAlpha; out float vShim;
  ${GLSL_SHIM}
  void main() {
    vShim = shim(aCell, uClock);
    float ca = uRot.x, sa = uRot.y, cb = uRot.z, sb = uRot.w;
    vec3 P = vec3((aCell.x + 0.5 - uCols * 0.5) * uCell.x, (aCell.y + 0.5 - uRows * 0.5) * uCell.y, aD * uDepthPx);
    float x1 = P.x * ca + P.z * sa, z1 = -P.x * sa + P.z * ca;
    float y2 = P.y * cb - z1 * sb, z2 = P.y * sb + z1 * cb;
    float s = uFocal / (uFocal - z2);
    vec2 sp = uCenter + vec2(x1, y2) * s;
    float nx = aN.x * ca + aN.z * sa, nz0 = -aN.x * sa + aN.z * ca;
    vec3 n = vec3(nx, aN.y * cb - nz0 * sb, aN.y * sb + nz0 * cb);
    float lam = max(0.0, dot(n, uLight));
    float lvl = clamp(floor(aL * (0.5 + 0.7 * lam) + 0.5), 1.0, uN - 1.0);
    float alpha = 1.0;
    if (uScatter > 0.0) {
      float qi = clamp(uScatter * 1.7 - aR.y * 0.7, 0.0, 1.0); qi = qi * qi * (3.0 - 2.0 * qi);
      sp += vec2((aR.x - 0.5) * uW * 1.1, (aR.z - 0.5) * uH * 1.1 + qi * uH * 0.15) * qi;
      alpha = 1.0 - qi * 0.9;
    }
    float ci = min(5.0, floor(lvl * 6.0 / uN));
    if (aSide > 0.5) { ci = uSideRed > 0.5 ? 6.0 : max(0.0, ci - 2.0); lvl = max(lvl, uN * 0.6); }
    // Редкие красные точки: у объектов без красных боков (здание) их втрое меньше.
    if (aR.w < (uSideRed > 0.5 ? 0.04 : 0.012)) ci = 6.0;
    vGlyph = vec2(lvl - 1.0, ci);
    vAlpha = alpha;
    vec2 c = (sp - uCell * 0.5) * uDpr - uPad + uSlot * 0.5;
    gl_Position = vec4(c.x / uRes.x * 2.0 - 1.0, 1.0 - c.y / uRes.y * 2.0, -z2 / (uFocal * 2.0), 1.0);
    gl_PointSize = max(uSlot.x, uSlot.y);
    // Проход ореола: только яркие и красные точки, крупнее.
    if (uHalo > 0.0) { if (lvl < uN * 0.55 && ci < 5.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; } else gl_PointSize *= uHalo; }
  }`;
  const NR = RAMP.length;
  const GLY = RAMP.slice(1);

  // Расстояние до края маски в ячейках (двухпроходный chamfer 1 / 1,4).
  function distance(mask, cols, rows) {
    const INF = 1e6, d = new Float32Array(cols * rows);
    for (let i = 0; i < d.length; i++) d[i] = mask[i] ? INF : 0;
    const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows ? 0 : d[y * cols + x]);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4); }
    for (let y = rows - 1; y >= 0; y--) for (let x = cols - 1; x >= 0; x--) { const i = y * cols + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4); }
    return d;
  }
  // Покрытие → объект: уровни, глубина с фаской, нормали, точки фасада и стенок.
  function buildObject(cov, cols, rows, { bevel = 3, texture = 0.25, levels = null, depth = null } = {}) {
    const n = cols * rows, mask = new Uint8Array(n), L = new Float32Array(n), D = new Float32Array(n);
    for (let i = 0; i < n; i++) mask[i] = (levels ? levels[i] > 0 : cov[i] > 0.42) ? 1 : 0;
    const dist = depth ? null : distance(mask, cols, rows);
    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue;
      const x = i % cols, y = (i / cols) | 0;
      const dd = depth ? depth[i] : Math.sqrt(1 - Math.pow(1 - Math.min(1, dist[i] / bevel), 2));
      D[i] = dd;
      L[i] = levels ? levels[i] : Math.max(2, Math.round((NR - 2) * (0.35 + 0.65 * dd) * (1 - texture + texture * hash(x * 3, y * 7))));
    }
    const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows || !mask[y * cols + x] ? null : D[y * cols + x]);
    const pts = [];
    for (let i = 0; i < n; i++) {
      if (!mask[i]) continue;
      const x = i % cols, y = (i / cols) | 0, d = D[i];
      const gx = ((at(x + 1, y) ?? 0) - (at(x - 1, y) ?? 0)) * 2.2, gy = ((at(x, y + 1) ?? 0) - (at(x, y - 1) ?? 0)) * 2.2;
      const k = 1 / Math.hypot(gx, gy, 1);
      pts.push([x, y, d, -gx * k, -gy * k, k, L[i], 0]);
      // Стенка: граничная ячейка повторяется вглубь.
      const edge = at(x + 1, y) === null || at(x - 1, y) === null || at(x, y + 1) === null || at(x, y - 1) === null;
      if (edge) {
        const sx = (at(x + 1, y) === null ? 1 : 0) - (at(x - 1, y) === null ? 1 : 0), sy = (at(x, y + 1) === null ? 1 : 0) - (at(x, y - 1) === null ? 1 : 0);
        const kk = 1 / (Math.hypot(sx, sy) || 1);
        for (let l = 1; l <= 4; l++) pts.push([x, y, -l * 0.22, sx * kk, sy * kk, 0.15, L[i], 1]);
      }
    }
    // От дальних к ближним.
    pts.sort((a, b) => a[2] - b[2]);
    return { cols, rows, pts, count: pts.filter((p) => !p[7]).length };
  }

  // Объект на странице. opts: build(cols, rows, aspect) → {cov|levels…}, palette, mode ('cursor' | 'scroll' | 'free'), yaw, pitch, depth.
  // mode 'free' (лого, 2e): сам медленно вращается, его можно крутить мышью или пальцем, с инерцией.
  function createGlyphObject(host, opts) {
    const o = Object.assign({ yaw: 18, pitch: 10, depth: 0.12, cell: 7, aspect: 7 / 5.5, mode: 'cursor', baseYaw: 0, basePitch: 0, sideRed: true, fit: 1, glowK: HALO.k, auto: 14, dragEl: null, bleed: 0 }, opts);
    let canvas = null, gl = null, prog = null, halo = null, bufs = [], vaos = [], atlasTex = null, count = 0;
    let obj = null, W = 0, H = 0, dpr = 1, cw = 1, chh = 1, slotW = 0, slotH = 0, pad = 0, atlas = null, glow = false;
    let near = false, visible = false, raf = 0, last = 0, yaw = o.baseYaw, pitch = o.basePitch, scatter = reduced() ? 0 : 1, scatterTarget = scatter, scrollP = 0;
    // Свободное вращение: угол, скорость (°/с), перетаскивание, время отпускания, наклон к курсору.
    const free = { yaw: o.baseYaw, pitch: 0, v: o.auto, vp: 0, drag: null, rel: -1e9, ty: 0, tp: 0 };
    const api = { set scatter(q) { scatterTarget = q; kick(); }, get scatter() { return scatter; }, set progress(p) { scrollP = p; kick(); }, get angle() { return free.yaw; }, host };
    function makeCanvas() {
      if (canvas) canvas.remove();
      canvas = document.createElement('canvas'); canvas.className = 'obj-canvas'; canvas.setAttribute('aria-hidden', 'true'); host.append(canvas);
      // Холст больше рамки на bleed с каждой стороны: ореолу и повороту есть куда уходить, квадрат не режет знак.
      if (o.bleed) Object.assign(canvas.style, { position: 'absolute', pointerEvents: 'none', left: `${-o.bleed * 100}%`, top: `${-o.bleed * 100}%`, width: `${(1 + 2 * o.bleed) * 100}%`, height: `${(1 + 2 * o.bleed) * 100}%` });
      // Размер задан явно: у canvas с auto ширина берётся из буфера, и при dpr 2 знак вдвое больше.
    }
    const ATTRS = [['aCell', 2, 0], ['aD', 1, 2], ['aN', 3, 3], ['aL', 1, 6], ['aR', 4, 7], ['aSide', 1, 11]];
    function program(vs, fs) {
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs));
      ATTRS.forEach(([nm], i) => gl.bindAttribLocation(p, i, nm));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const U = {}; for (let i = 0, k = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < k; i++) { const nm = gl.getActiveUniform(p, i).name; U[nm] = gl.getUniformLocation(p, nm); }
      return { p, U };
    }
    function initGL() {
      makeCanvas();
      gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, alpha: true });
      if (!gl) return;
      prog = program(VS_OBJ, FS_POINTS); halo = program(VS_OBJ, FS_HALO);
      // Два буфера: точки от дальних к ближним и наоборот. Когда знак повёрнут спиной, рисуем второй.
      bufs = [gl.createBuffer(), gl.createBuffer()]; vaos = [gl.createVertexArray(), gl.createVertexArray()];
      vaos.forEach((v, k) => {
        gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, bufs[k]);
        ATTRS.forEach(([, size, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 48, off * 4); });
      });
      gl.bindVertexArray(null);
      atlasTex = gl.createTexture();
    }
    function release() {
      if (gl) { const ext = gl.getExtension('WEBGL_lose_context'); if (ext) ext.loseContext(); }
      gl = null; prog = null; halo = null; if (canvas) { canvas.remove(); canvas = null; }
    }
    function layout() {
      const HW = host.clientWidth, HH = host.clientHeight; if (!HW || !HH) return;
      W = Math.round(HW * (1 + 2 * o.bleed)); H = Math.round(HH * (1 + 2 * o.bleed));
      dpr = Math.min(devicePixelRatio || 1, 2);
      const cols = Math.max(20, Math.round(HW / o.cell)), rows = Math.max(10, Math.round(HH / (o.cell * o.aspect)));
      const src = o.build(cols, rows, o.aspect);
      obj = src.cov ? buildObject(src.cov, src.cols || cols, src.rows || rows, src) : buildObject(null, src.cols, src.rows, src);
      cw = Math.min(HW / obj.cols, HH / (obj.rows * o.aspect)) * o.fit;
      if (o.mode === 'free') {
        // Знак крутится целиком: вписываем по самой дальней точке с учётом перспективы, плюс 10 % запаса.
        const hw = (obj.cols * cw) / 2, hh = (obj.rows * cw * o.aspect) / 2, dz = o.depth * obj.cols * cw;
        const F = 2.4 * Math.max(HW, HH), r = Math.hypot(Math.max(hw, hh), dz);
        cw *= ((F - r) / F) * 0.9;
      }
      chh = cw * o.aspect;
      const gw = Math.ceil(cw * dpr), gh = Math.ceil(chh * dpr);
      const dark = themeOf(host) === 'dark';
      glow = dark && !reduced();
      const shadow = dark ? GLOW : 0;
      pad = Math.ceil(shadow * dpr) + 1; slotW = gw + 2 * pad; slotH = gh + 2 * pad;
      const colors = PAL[o.palette || themeOf(host)];
      atlas = document.createElement('canvas'); atlas.width = slotW * GLY.length; atlas.height = slotH * colors.length;
      const a = atlas.getContext('2d'); a.font = `${Math.max(4, Math.round(gh * 0.95))}px ${MONO()}`; a.textAlign = 'center'; a.textBaseline = 'middle';
      colors.forEach((c, ci) => { a.fillStyle = c; if (shadow) { a.shadowColor = rgba(c, 0.5); a.shadowBlur = shadow * dpr; } for (let gi = 0; gi < GLY.length; gi++) a.fillText(GLY[gi], gi * slotW + slotW / 2, ci * slotH + slotH / 2); });
      if (!canvas) makeCanvas();
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      if (gl) upload();
      draw(performance.now());
    }
    function upload() {
      const n = obj.pts.length, arr = new Float32Array(n * 12), rev = new Float32Array(n * 12);
      obj.pts.forEach((q, k) => { const id = q[0] * 7919 + q[1] * 104729 + k; const v = [q[0], q[1], q[2], q[3], q[4], q[5], q[6], hash(id, 1), hash(id, 2), hash(id, 3), hash(q[0] + 31, q[1] + 17), q[7]]; arr.set(v, k * 12); rev.set(v, (n - 1 - k) * 12); });
      [arr, rev].forEach((a, k) => { gl.bindBuffer(gl.ARRAY_BUFFER, bufs[k]); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); });
      count = n;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.useProgram(prog.p);
      gl.uniform1i(prog.U.uAtlas, 0); gl.uniform2f(prog.U.uAtlasSize, atlas.width, atlas.height);
      gl.useProgram(halo.p);
      gl.uniform1f(halo.U.uHaloK, o.glowK); gl.uniform3f(halo.U.uHaloA, 0.92, 0.92, 0.95); gl.uniform3f(halo.U.uHaloR, 1, 0.3, 0.32);
    }
    // Без WebGL2: статичный фасад на Canvas2D.
    function drawFallback() {
      const c = canvas.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
      const ox = (W - obj.cols * cw) / 2, oy = (H - obj.rows * chh) / 2;
      for (const q of obj.pts) { if (q[7]) continue; const lvl = Math.min(NR - 1, Math.max(1, Math.round(q[6]))), ci = Math.min(5, ((lvl * 6) / NR) | 0); c.drawImage(atlas, (lvl - 1) * slotW, ci * slotH, slotW, slotH, (ox + q[0] * cw) * dpr - pad, (oy + q[1] * chh) * dpr - pad, slotW, slotH); }
    }
    function setUniforms(U, u) {
      gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uDpr, dpr);
      gl.uniform2f(U.uCell, cw, chh); gl.uniform2f(U.uCenter, W / 2, H / 2); gl.uniform2f(U.uSlot, slotW, slotH);
      gl.uniform1f(U.uCols, obj.cols); gl.uniform1f(U.uRows, obj.rows); gl.uniform1f(U.uN, NR);
      if (U.uPad) gl.uniform1f(U.uPad, pad);
      if (U.uSideRed) gl.uniform1f(U.uSideRed, o.sideRed ? 1 : 0);
      gl.uniform4f(U.uRot, u.ca, u.sa, u.cb, u.sb);
      gl.uniform1f(U.uFocal, 2.4 * Math.max(host.clientWidth, host.clientHeight)); gl.uniform1f(U.uDepthPx, o.depth * obj.cols * cw);
      if (U.uClock) gl.uniform1f(U.uClock, performance.now() / 1000);
      gl.uniform3f(U.uLight, u.lx, u.ly, u.lz);
      gl.uniform1f(U.uScatter, scatter); gl.uniform1f(U.uW, W); gl.uniform1f(U.uH, H);
    }
    function step(now, dt, r) {
      const still = reduced();
      let ty = o.baseYaw, tp = o.basePitch;
      if (o.mode === 'free') {
        if (still) { yaw = o.baseYaw; pitch = o.basePitch; return; }
        const idle = !free.drag && now - free.rel > 2000;
        if (!free.drag) {
          // После отпускания знак катится по инерции (0,92 за кадр), через 2 с возвращается к своему вращению.
          if (idle) free.v += (o.auto - free.v) * (1 - Math.exp(-dt * 1.2));
          else { const d = Math.pow(0.92, dt * 60); free.v *= d; free.vp *= d; }
          free.yaw += free.v * dt;
          free.pitch += free.vp * dt;
          if (idle) free.pitch += (7 * Math.sin(now / 2600) - free.pitch) * (1 - Math.exp(-dt * 1.5));
          free.pitch = Math.max(-40, Math.min(40, free.pitch));
        }
        // Курсор в покое слегка наклоняет знак.
        let ay = 0, ap = 0;
        if (pointer.has && !free.drag) { ay = (clamp01((pointer.x - r.left) / Math.max(1, r.width)) * 2 - 1) * 12; ap = -(clamp01((pointer.y - r.top) / Math.max(1, r.height)) * 2 - 1) * 8; }
        const k = 1 - Math.exp(-3 * dt);
        free.ty += (ay - free.ty) * k; free.tp += (ap - free.tp) * k;
        yaw = free.yaw + free.ty; pitch = free.pitch + free.tp;
        return;
      }
      if (o.mode === 'scroll') { ty = o.baseYaw + (scrollP - 0.5) * 2 * o.yaw; tp = o.basePitch + (scrollP - 0.5) * o.pitch; }
      else if (pointer.has && !still) { ty = o.baseYaw + clamp01((pointer.x - r.left) / Math.max(1, r.width)) * 2 * o.yaw - o.yaw; tp = o.basePitch - (clamp01((pointer.y - r.top) / Math.max(1, r.height)) * 2 - 1) * o.pitch; }
      const k = 1 - Math.exp(-3 * dt);
      yaw += (ty - yaw) * k; pitch += (tp - pitch) * k;
    }
    function draw(now) {
      if (!obj || !canvas) return;
      if (!gl) { drawFallback(); return; }
      const t0 = performance.now();
      const still = reduced();
      const r = host.getBoundingClientRect();
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      step(now, dt, r);
      scatter += (scatterTarget - scatter) * (1 - Math.exp(-dt / 0.35)); if (Math.abs(scatter - scatterTarget) < 0.002) scatter = scatterTarget;
      const sway = still || o.mode === 'free' ? 0 : 2.5 * Math.sin(now / 1100 + r.left * 0.01);
      const a = (yaw + sway) * DEG, b = pitch * DEG;
      let lx = 0.35 * Math.sin(now / 4000), ly = -0.3;
      if (pointer.has) { lx = (pointer.x - (r.left + r.width / 2)) / Math.max(200, r.width); ly = (pointer.y - (r.top + r.height / 2)) / Math.max(200, r.height); }
      const lz = 0.75, ln = 1 / Math.hypot(lx, ly, lz);
      const u = { ca: Math.cos(a), sa: Math.sin(a), cb: Math.cos(b), sb: Math.sin(b), lx: lx * ln, ly: ly * ln, lz: lz * ln };
      // Спиной к зрителю — обратный порядок точек.
      const back = u.ca * u.cb < 0 ? 1 : 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vaos[back]);
      gl.useProgram(prog.p); setUniforms(prog.U, u); gl.uniform1f(prog.U.uHalo, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex);
      gl.drawArrays(gl.POINTS, 0, count);
      // Ореол (glow) поверх, аддитивно: только яркие и красные глифы.
      if (glow && scatter < 0.98) {
        gl.useProgram(halo.p); setUniforms(halo.U, u); gl.uniform1f(halo.U.uHalo, HALO.scale);
        gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, count);
      }
      gl.bindVertexArray(null);
      perf.obj[o.name || 'obj'] = performance.now() - t0;
    }
    function frame(now) {
      raf = 0; if (!visible || document.hidden) return;
      draw(now);
      const settling = Math.abs(scatter - scatterTarget) > 0;
      if (!reduced() || settling) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && visible) raf = requestAnimationFrame(frame); }
    // Перетаскивание: горизонталь крутит вокруг вертикали, вертикаль наклоняет. На телефоне вертикаль скроллит (touch-action: pan-y).
    if (o.mode === 'free' && !reduced()) {
      const el = o.dragEl || host;
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        free.drag = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* без захвата тоже работает */ }
        el.classList.add('dragging'); kick();
      });
      el.addEventListener('pointermove', (e) => {
        const d = free.drag; if (!d || d.id !== e.pointerId) return;
        const now = performance.now(), dts = Math.max(8, now - d.t) / 1000, dx = e.clientX - d.x, dy = e.clientY - d.y;
        free.yaw += dx * 0.5; free.pitch = Math.max(-40, Math.min(40, free.pitch - dy * 0.3));
        const clampV = (v) => Math.max(-900, Math.min(900, v));
        free.v = clampV(free.v * 0.4 + ((dx * 0.5) / dts) * 0.6); free.vp = clampV(free.vp * 0.4 + ((-dy * 0.3) / dts) * 0.6);
        d.x = e.clientX; d.y = e.clientY; d.t = now; kick();
      });
      const up = (e) => {
        const d = free.drag; if (!d || d.id !== e.pointerId) return;
        // Отпустили без движения — без броска.
        if (performance.now() - d.t > 90) { free.v = 0; free.vp = 0; }
        free.drag = null; free.rel = performance.now(); el.classList.remove('dragging');
      };
      el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    }
    // Контекст живёт, пока объект ближе экрана; дальше двух — освобождается.
    // Прогретый объект держит контекст, пока его не увидели хотя бы раз: иначе прогрев сразу пропадает.
    let hold = false;
    const tryGL = () => { try { initGL(); } catch (err) { console.warn('объект без WebGL2', err); release(); } };
    new IntersectionObserver(([en]) => {
      near = en.isIntersecting;
      if (near) hold = false;
      if (near && !gl) { tryGL(); layout(); }
      else if (!near && gl && !hold) release();
    }, { rootMargin: '150% 0px' }).observe(host);
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) { last = performance.now(); kick(); } }).observe(host);
    document.addEventListener('visibilitychange', kick);
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (near && gl) layout(); }, 150); }).observe(host);
    api.layout = () => near && layout();
    // Прогрев под сплэшем: контекст и шейдеры собираются заранее, чтобы первый скролл не ждал компиляции.
    api.warm = () => { if (gl || reduced()) return; hold = !near; tryGL(); layout(); };
    OBJS.push(api);
    return api;
  }
  const OBJS = [];

  // Объект собирается из разлёта, когда входит в экран (тип появления obj).
  function assembleOnEnter(obj) {
    if (reduced()) { obj.scatter = 0; return; }
    onLine(obj.host, 0.85, () => { obj.scatter = 0; });
  }

  // Сетки из скриптов: уровни глифов и глубина здания КБТУ (scripts/ascii-building.py).
  function gridFrom(D, name) {
    const v = D.variants[name], n = v.cols * v.rows, levels = new Float32Array(n), depth = new Float32Array(n);
    for (let y = 0; y < v.rows; y++) for (let x = 0; x < v.cols; x++) { const i = y * v.cols + x; levels[i] = D.levelAlphabet.indexOf(v.levels[y][x]); depth[i] = parseInt(v.depth[y].substr(x * 2, 2), 16) / 255; }
    return { cols: v.cols, rows: v.rows, levels, depth };
  }
  const OBJECTS = {
    // Здание на фото светлое: уровни ниже на четверть, иначе фасад сливается в сплошные «@».
    kbtu: (cols) => { const g = gridFrom(window.KBTU, cols > 130 ? 'K160' : cols > 90 ? 'K120' : 'K80'); for (let i = 0; i < g.levels.length; i++) if (g.levels[i] > 0) g.levels[i] = Math.max(1, Math.round(g.levels[i] * 0.74)); return g; },
  };

  /* ================= живые ASCII-миниатюры на Canvas2D ================= */
  // Сетка символов поверх canvas. draw(g, t) кладёт символы, движок рисует их построчно по цветам.
  // Цвета: 0 основной, 1 вторичный, 2 третичный, 3 акцент, 4 линия, 5 фон (для «дыр»).
  // glow — размытие (px) у акцентных глифов или функция, которая его возвращает (свечение на наведение).
  function createAscii(canvas, { draw, font = 12, fps = 24, lh = 1.3, onPointer = false, glow = 0 } = {}) {
    const ctx = canvas.getContext('2d');
    const g = { cols: 0, rows: 0, t: 0, mx: -1, my: -1, chars: [], cols4: null, theme: 'dark' };
    let dpr = 1, cw = 7, ch = 15, pal = [], raf = 0, last = 0, visible = false, t0 = performance.now();
    g.clear = () => { g.chars.fill(' '); g.col.fill(0); };
    g.put = (x, y, s, k = 0) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= g.cols || y >= g.rows) return; g.chars[y * g.cols + x] = s; g.col[y * g.cols + x] = k; };
    g.text = (x, y, s, k = 0) => { [...s].forEach((c, i) => { if (c !== ' ') g.put(x + i, y, c, k); }); };
    g.get = (x, y) => (x < 0 || y < 0 || x >= g.cols || y >= g.rows ? ' ' : g.chars[y * g.cols + x]);
    g.line = (x0, y0, x1, y1, s, k = 0) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) g.put(lerp(x0, x1, n ? i / n : 0), lerp(y0, y1, n ? i / n : 0), s, k); };
    g.box = (x, y, w, h, k = 4) => { g.line(x, y, x + w, y, '-', k); g.line(x, y + h, x + w, y + h, '-', k); g.line(x, y, x, y + h, '|', k); g.line(x + w, y, x + w, y + h, '|', k); g.put(x, y, '+', k); g.put(x + w, y, '+', k); g.put(x, y + h, '+', k); g.put(x + w, y + h, '+', k); };
    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = `500 ${font}px ${MONO()}`; ctx.textBaseline = 'top';
      cw = ctx.measureText('M').width; ch = font * lh;
      g.cols = Math.max(4, Math.floor(W / cw)); g.rows = Math.max(2, Math.floor(H / ch));
      g.chars = new Array(g.cols * g.rows).fill(' '); g.col = new Uint8Array(g.cols * g.rows);
      g.theme = themeOf(canvas);
      const v = vars(canvas); pal = [v.fg, v.fg2, v.fg3, v.accent, v.line, v.bg];
      g.ox = (W - g.cols * cw) / 2; g.oy = (H - g.rows * ch) / 2;
      render(performance.now());
    }
    function render(now) {
      if (!g.cols) return;
      g.t = reduced() ? 2.2 : (now - t0) / 1000;
      g.clear(); draw(g, g.t);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.font = `500 ${font}px ${MONO()}`;
      // Строка за строкой, по цвету — одна строка текста с пробелами на месте чужих символов.
      const gb = reduced() ? 0 : typeof glow === 'function' ? glow() : glow;
      for (let k = 0; k < pal.length; k++) {
        ctx.fillStyle = pal[k];
        if (k === 3 && gb > 0.5) { ctx.shadowColor = 'rgba(232,78,83,0.9)'; ctx.shadowBlur = gb; }
        for (let y = 0; y < g.rows; y++) {
          let s = '', any = false;
          for (let x = 0; x < g.cols; x++) { const i = y * g.cols + x; if (g.col[i] === k && g.chars[i] !== ' ') { s += g.chars[i]; any = true; } else s += ' '; }
          if (any) ctx.fillText(s, g.ox, g.oy + y * ch);
        }
        ctx.shadowBlur = 0;
      }
    }
    function frame(now) {
      raf = 0; if (!visible || document.hidden) return;
      if (covered(canvas)) { sleep(kick); return; }
      // fps может быть функцией: сцена сама просит 60 кадров, пока идёт переход, и 30 в покое.
      const f = typeof fps === 'function' ? fps() : fps;
      if (now - last >= 1000 / capFps(f) - 1) { last = now; render(now); }
      if (!reduced() && f > 0) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    if (onPointer) {
      const host = canvas.parentElement;
      host.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); g.mx = (e.clientX - r.left - g.ox) / cw; g.my = (e.clientY - r.top - g.oy) / ch; });
      host.addEventListener('pointerleave', () => { g.mx = g.my = -1; });
    }
    watch(canvas, (on) => { visible = on; if (on) kick(); });
    document.addEventListener('visibilitychange', kick);
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(layout, 120); }).observe(canvas);
    layout();
    return { g, layout, render: () => render(performance.now()), kick };
  }

  /* ================= ASCII-сцены (план 2e) ================= */
  // Сцена рисуется векторно (Canvas2D) в маленький холст: 2 × 4 px на ячейку. Яркость ячейки → глиф рампы портрета,
  // чистый красный → акцент со свечением. Поверх кладётся текст по ячейкам (код, подписи): S.text, S.blank.
  // Цвета текста: 0 основной, 1 вторичный, 2 третичный, 3 акцент, 4 линия. Рисуется построчно по цветам.
  const SCENE_TIERS = {
    dark: ['#3a3a3f', '#6c6c71', '#a8a8ab', '#ededed', '#e84e53'],
    light: ['#b4b4b8', '#86868a', '#4e4e52', '#0b0b0c', '#d8363c'],
  };
  const TEXT_TIER = [3, 2, 1, 4, 0];
  const GLITCH = '#%@&$*+=/<>';
  // Своя рампа сцен: чистые знаки ASCII, без букв. Буквы рампы портрета в мелких сценах читались как шум.
  const SRAMP = ' .,:-=+*#%@';
  function createAsciiScene(canvas, { scene, font = 10, lh = 1.22, fps = 20, pointerEl = null } = {}) {
    const ctx = canvas.getContext('2d');
    const off = document.createElement('canvas'), oc = off.getContext('2d', { willReadFrequently: true });
    const SX = 2, SY = 4;
    const S = { cols: 0, rows: 0, cw: 6, ch: 12, w: 0, h: 0, t: 0, mx: -1, my: -1, over: 0, hot: false, theme: 'dark', glitch: -1, state: {} };
    let dpr = 1, ox = 0, oy = 0, raf = 0, last = 0, visible = false, size = 10, pal = SCENE_TIERS.dark;
    const t0 = performance.now();
    let tch = [], tk = null, ch = [], gp = null;
    S.text = (x, y, s, k = 0) => {
      x = Math.round(x); y = Math.round(y); if (y < 0 || y >= S.rows) return;
      for (let i = 0; i < s.length; i++) { const xx = x + i; if (xx < 0 || xx >= S.cols || s[i] === ' ') continue; const j = y * S.cols + xx; tch[j] = s[i]; tk[j] = k; }
    };
    // Пустые ячейки поверх растра: под подписью не остаётся «грязи».
    S.blank = (x, y, w, h = 1) => { for (let yy = Math.round(y); yy < Math.round(y) + h; yy++) for (let xx = Math.round(x); xx < Math.round(x) + w; xx++) { if (xx < 0 || yy < 0 || xx >= S.cols || yy >= S.rows) continue; const j = yy * S.cols + xx; tch[j] = ' '; tk[j] = 9; } };
    // Подпись по центру точки сцены (в пикселях сцены).
    S.label = (px, py, s, k = 0) => { const x = Math.round(px / S.cw - s.length / 2), y = Math.round(py / S.ch - 0.5); S.blank(x - 1, y, s.length + 2); S.text(x, y, s, k); };
    function layout() {
      dpr = Math.min(devicePixelRatio || 1, 2);
      const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
      size = typeof font === 'function' ? font(W, H) : font;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.font = `500 ${size}px ${MONO()}`; ctx.textBaseline = 'top';
      S.cw = ctx.measureText('M').width; S.ch = Math.round(size * lh);
      S.cols = Math.max(8, Math.floor(W / S.cw)); S.rows = Math.max(4, Math.floor(H / S.ch));
      S.w = S.cols * S.cw; S.h = S.rows * S.ch;
      ox = (W - S.w) / 2; oy = (H - S.h) / 2;
      off.width = S.cols * SX; off.height = S.rows * SY;
      const n = S.cols * S.rows; tch = new Array(n); tk = new Uint8Array(n); ch = new Array(n); gp = new Uint8Array(n);
      S.theme = themeOf(canvas); pal = SCENE_TIERS[S.theme] || SCENE_TIERS.dark;
      render(performance.now());
    }
    function render(now) {
      if (!S.cols) return;
      const tStart = performance.now();
      S.t = reduced() ? (S.state.still ?? 3.2) : (now - t0) / 1000;
      S.over += ((S.hot ? 1 : 0) - S.over) * (reduced() ? 1 : 0.18);
      oc.setTransform(1, 0, 0, 1, 0, 0); oc.fillStyle = '#000'; oc.fillRect(0, 0, off.width, off.height);
      oc.setTransform(SX / S.cw, 0, 0, SY / S.ch, 0, 0);
      tk.fill(255);
      scene(oc, S, S.t);
      const d = oc.getImageData(0, 0, off.width, off.height).data, OW = off.width, NG = SRAMP.length;
      const glitchK = S.glitch < 0 || reduced() ? 1 : clamp01((now - S.glitch) / 400);
      for (let y = 0; y < S.rows; y++) for (let x = 0; x < S.cols; x++) {
        const i = y * S.cols + x;
        if (tk[i] !== 255) {
          if (tk[i] === 9) { ch[i] = ' '; gp[i] = 255; } else { ch[i] = tch[i]; gp[i] = TEXT_TIER[tk[i]]; }
        } else {
          let r = 0, g = 0, b = 0;
          for (let yy = 0; yy < SY; yy++) { let o = ((y * SY + yy) * OW + x * SX) * 4; for (let xx = 0; xx < SX; xx++, o += 4) { r += d[o]; g += d[o + 1]; b += d[o + 2]; } }
          const n = SX * SY * 255, lum = (r + g + b) / (3 * n), lvl = Math.round(Math.min(1, lum * 1.08) * (NG - 1));
          if (lvl <= 0) { ch[i] = ' '; gp[i] = 255; }
          else {
            ch[i] = SRAMP[lvl];
            gp[i] = r > n * 0.43 && r > 1.7 * g && r > 1.7 * b ? 4 : lum < 0.2 ? 0 : lum < 0.42 ? 1 : lum < 0.7 ? 2 : 3;
          }
        }
        // Смена сцены: 400 мс ячейки перебирают глифы.
        if (glitchK < 1 && (ch[i] !== ' ' || hash(i, 5) < 0.12) && hash(i, 7) > glitchK) { ch[i] = GLITCH[(hash(i, Math.floor(now / 40)) * GLITCH.length) | 0]; gp[i] = hash(i, 2) < 0.3 ? 4 : 1; }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      ctx.font = `500 ${size}px ${MONO()}`; ctx.textBaseline = 'top';
      const glow = S.theme === 'dark' && !reduced();
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = pal[k];
        if (k === 4 && glow) { ctx.shadowColor = 'rgba(232,78,83,0.85)'; ctx.shadowBlur = 8; }
        for (let y = 0; y < S.rows; y++) {
          let s = '', any = false; const base = y * S.cols;
          for (let x = 0; x < S.cols; x++) { if (gp[base + x] === k) { s += ch[base + x]; any = true; } else s += ' '; }
          if (any) ctx.fillText(s, ox, oy + y * S.ch);
        }
        ctx.shadowBlur = 0;
      }
      perf.scene[canvas.dataset.scene || 'scene'] = performance.now() - tStart;
    }
    function frame(now) {
      raf = 0; if (!visible || document.hidden) return;
      if (covered(canvas)) { sleep(kick); return; }
      if (now - last >= 1000 / capFps(fps)) { last = now; render(now); }
      if (!reduced() && fps > 0) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    const host = pointerEl || canvas;
    host.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); S.mx = e.clientX - r.left - ox; S.my = e.clientY - r.top - oy; });
    host.addEventListener('pointerenter', () => { S.hot = true; kick(); });
    host.addEventListener('pointerleave', () => { S.hot = false; S.mx = S.my = -1; });
    host.addEventListener('focusin', () => { S.hot = true; kick(); });
    host.addEventListener('focusout', () => { S.hot = false; });
    watch(canvas, (on) => { visible = on; if (on) kick(); });
    document.addEventListener('visibilitychange', kick);
    let rt; new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(layout, 120); }).observe(canvas);
    layout();
    return { S, layout, render: () => render(performance.now()), kick };
  }

  // Примитивы для сцен: яркость 0..1 или строка цвета.
  const gr = (v) => (typeof v === 'string' ? v : `rgb(${(v * 255) | 0},${(v * 255) | 0},${(v * 255) | 0})`);
  const RED = 'rgb(255,48,48)', RED2 = 'rgb(200,30,30)';
  const rect = (c, x, y, w, h, v) => { c.fillStyle = gr(v); c.fillRect(x, y, w, h); };
  const outline = (c, x, y, w, h, v, lw) => { c.strokeStyle = gr(v); c.lineWidth = lw; c.strokeRect(x, y, w, h); };
  const poly = (c, pts, v, lw, close) => { c.strokeStyle = gr(v); c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); c.stroke(); };
  const shape = (c, pts, v) => { c.fillStyle = gr(v); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const disc = (c, x, y, r, v) => { c.fillStyle = gr(v); c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, 6.2832); c.fill(); };
  const ring = (c, x, y, rx, ry, v, lw, rot = 0) => { c.strokeStyle = gr(v); c.lineWidth = lw; c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, 6.2832); c.stroke(); };
  const glowDisc = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const pathAt = (pts, u) => {
    // Точка на ломаной по доле длины.
    const L = []; let tot = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(l); tot += l; }
    let d = (((u % 1) + 1) % 1) * tot;
    for (let i = 0; i < L.length; i++) { if (d <= L[i]) { const k = d / (L[i] || 1); return [lerp(pts[i][0], pts[i + 1][0], k), lerp(pts[i][1], pts[i + 1][1], k)]; } d -= L[i]; }
    return pts[pts.length - 1];
  };
  // Линия толщиной примерно в ячейку: на сетке читается как штрих.
  const LW = (S, k = 0.8) => S.cw * k;

  const SCENES = {
    // «Своя игра на Unity»: окно редактора, слева иерархия сцены, справа идёт платформер — прыжки, монеты, счёт.
    unity(c, S, t) {
      const { w, h, cw } = S;
      const side = S.cols >= 58 ? Math.round(S.cols * 0.26) : 0, gx = side * cw, gw = w - gx;
      if (side) {
        rect(c, gx - cw * 0.6, 0, cw * 0.35, h, 0.25);
        ['Hierarchy', '', 'v SampleScene', '  Main Camera', '  Player', '  Platforms', '  Coins', '  UI'].forEach((s, i) => S.text(1, 1 + i, s.slice(0, side - 2), i === 0 ? 2 : i === 4 ? 3 : 1));
        S.text(1, S.rows - 2, 'Inspector', 2);
      }
      const speed = 64, cam = t * speed, P = 140, ground = h * 0.93;
      const top = (k) => h * (0.6 + 0.16 * Math.sin(k * 1.9) + 0.05 * Math.sin(k * 4.3));
      // Звёзды и дальние холмы (параллакс).
      for (let i = 0; i < 30; i++) { const x = gx + ((hash(i, 3) * gw * 3 - cam * 0.15) % gw + gw) % gw; disc(c, x, hash(i, 4) * h * 0.4 + 6, 1.4, 0.35 + 0.5 * hash(i, 5)); }
      c.fillStyle = gr(0.14); c.beginPath(); c.moveTo(gx, h);
      for (let x = 0; x <= gw; x += 6) c.lineTo(gx + x, h * 0.58 - Math.sin((x + cam * 0.35) * 0.011) * h * 0.13 - Math.sin((x + cam * 0.35) * 0.027) * h * 0.05);
      c.lineTo(gx + gw, h); c.fill();
      rect(c, gx, ground, gw, h - ground, 0.22);
      const px = cam + gw * 0.3, u = px / P, k0 = Math.floor(u), f = u - k0;
      c.save(); c.beginPath(); c.rect(gx, 0, gw, h); c.clip();
      for (let k = Math.floor(cam / P) - 1; k < (cam + gw) / P + 2; k++) {
        const x = gx + k * P - cam, y = top(k);
        rect(c, x - 42, y, 84, ground - y, 0.1); rect(c, x - 46, y, 92, S.ch * 0.9, 0.55); rect(c, x - 46, y, 92, 3, 1);
        // Монета над прыжком: исчезает, когда игрок её взял.
        const cxw = k * P + P / 2;
        if (cxw > px - 4) { const cy = Math.min(top(k), top(k + 1)) - h * 0.24, r = 6 + 1.6 * Math.sin(t * 7 + k); disc(c, gx + cxw - cam, cy, r, RED); }
      }
      const py = lerp(top(k0), top(k0 + 1), f) - Math.sin(f * Math.PI) * h * 0.27, sx = gx + gw * 0.3;
      // Тень на платформе и игрок: кубик с глазом, как первый префаб.
      c.fillStyle = gr(0.25); c.beginPath(); c.ellipse(sx, lerp(top(k0), top(k0 + 1), f > 0.5 ? 1 : 0) - 2, 12 - Math.sin(f * Math.PI) * 6, 3, 0, 0, 6.28); c.fill();
      rect(c, sx - 10, py - 26, 20, 26, 1); rect(c, sx + 2, py - 20, 5, 6, 0);
      c.restore();
      const score = Math.max(0, k0 + (f > 0.5 ? 1 : 0));
      S.blank(side + 1, 0, 12); S.text(side + 1, 0, `coins ${String(score).padStart(3, '0')}`, 3);
      S.text(S.cols - 7, 0, '60 fps', 2);
    },

    // «Первые строки кода и первый баг»: строка печатается, Play даёт NullReferenceException, жук ползёт, строка правится.
    bug(c, S, t) {
      const cyc = t % 11, fixAt = 6, run = cyc > 2.6, fixed = cyc > fixAt + 2;
      const base = ['using UnityEngine;', '', 'public class Player : MonoBehaviour', '{', '    Rigidbody body;', '', '    void Update()', '    {', '        body.AddForce(Vector3.up);', '    }', '}'];
      const startLine = '    void Start() { body = GetComponent<Rigidbody>(); }';
      const code = base.slice();
      if (cyc > fixAt) code[5] = startLine.slice(0, Math.floor((cyc - fixAt) * 28));
      code[8] = base[8].slice(0, Math.floor(cyc * 14));
      const gut = 3, avail = S.rows - 4, y0 = 1;
      rect(c, 0, 0, (gut + 0.6) * S.cw, avail * S.ch + S.ch, 0.08);
      // Подсветка строки с ошибкой: красная полоса в пустых ячейках справа от кода.
      if (run && !fixed) rect(c, (gut + 1) * S.cw, (y0 + 8) * S.ch + S.ch * 0.25, S.w, S.ch * 0.5, `rgba(${180 + 60 * Math.sin(t * 6)},25,25,1)`);
      if (cyc > fixAt && !fixed) rect(c, (gut + 1) * S.cw, (y0 + 5) * S.ch, S.w, S.ch, 0.12);
      code.forEach((l, i) => {
        if (y0 + i >= avail) return;
        S.text(0, y0 + i, String(i + 1).padStart(2, ' '), 4);
        const kw = /^(\s*)(using|public|class|void)\b/.test(l);
        S.text(gut + 1, y0 + i, l, i === 8 && run && !fixed ? 3 : kw ? 0 : 1);
      });
      if (cyc < 2.6 && Math.floor(t * 2.5) % 2) S.text(gut + 1 + code[8].length, y0 + 8, '_', 3);
      // Жук ползёт по ошибочной строке.
      if (run && cyc < fixAt + 0.4) {
        const bx = (gut + 3 + ((cyc - 2.6) / 3.8) * Math.min(26, S.cols - gut - 8)) * S.cw, by = (y0 + 8.5) * S.ch, wig = Math.sin(t * 20) * 2;
        c.fillStyle = RED; c.beginPath(); c.ellipse(bx, by, 9, 5.5, 0, 0, 6.28); c.fill();
        for (let l = -1; l <= 1; l++) { poly(c, [[bx + l * 5, by - 4], [bx + l * 6 + wig, by - 9]], RED2, 2); poly(c, [[bx + l * 5, by + 4], [bx + l * 6 - wig, by + 9]], RED2, 2); }
      }
      // Консоль.
      const cy = S.rows - 3;
      rect(c, 0, (cy - 0.6) * S.ch, S.w, 2, 0.45);
      S.text(0, cy, 'Console', 2);
      if (run && !fixed) S.text(0, cy + 1, '! NullReferenceException: body is null', 3);
      else if (fixed) S.text(0, cy + 1, 'Build OK · 0 errors · Play', 1);
      else S.text(0, cy + 1, '> compiling...', 2);
    },

    // «Бэкенд и нагрузка»: клиенты → балансировщик → сервисы → база и очередь. На пике сервисы краснеют, добавляется ещё один.
    backend(c, S, t) {
      const { w, h } = S, lw = LW(S, 0.55);
      const load = 0.5 + 0.5 * Math.sin(t * 0.55 - 1.2), peak = load > 0.7;
      const nSvc = peak ? 4 : 3, X = [w * 0.09, w * 0.34, w * 0.64, w * 0.9];
      const yAt = (n, k) => h * (0.16 + 0.62 * (n === 1 ? 0.5 : k / (n - 1)));
      const lb = [X[1], h * 0.47], db = [X[3], h * 0.3], q = [X[3], h * 0.7];
      const clients = [0, 1, 2].map((k) => [X[0], yAt(3, k)]), svcs = [0, 1, 2, 3].slice(0, nSvc).map((k) => [X[2], yAt(nSvc, k)]);
      const edges = [...clients.map((p) => [p, lb]), ...svcs.map((p) => [lb, p]), ...svcs.map((p) => [p, db]), ...svcs.slice(0, 2).map((p) => [p, q])];
      for (const [a, b] of edges) poly(c, [a, b], 0.22, lw);
      // Пакеты: скорость растёт с нагрузкой.
      edges.forEach(([a, b], i) => { for (let j = 0; j < 2 + Math.round(load * 3); j++) { const k = (t * (0.35 + load * 0.9) + j / 4 + hash(i, 9)) % 1; disc(c, lerp(a[0], b[0], k), lerp(a[1], b[1], k), S.cw * 0.45, 0.95); } });
      const node = ([x, y], ww, hh, v, red) => { rect(c, x - ww / 2, y - hh / 2, ww, hh, red ? RED2 : v * 0.35); outline(c, x - ww / 2, y - hh / 2, ww, hh, red ? RED : v, lw); };
      clients.forEach((p) => node(p, w * 0.1, h * 0.12, 0.7));
      node(lb, w * 0.1, h * 0.3, 0.95);
      svcs.forEach((p, k) => node(p, w * 0.13, h * 0.11, 0.85, peak && k < 3 && Math.sin(t * 9 + k) > -0.3));
      // База — цилиндр.
      const [dx, dy] = db, rw = w * 0.07, rh = h * 0.05;
      rect(c, dx - rw, dy - h * 0.08, rw * 2, h * 0.16, 0.3); ring(c, dx, dy - h * 0.08, rw, rh, 0.95, lw); ring(c, dx, dy + h * 0.08, rw, rh, 0.6, lw);
      node(q, w * 0.12, h * 0.1, 0.6);
      S.label(X[0], h * 0.95, 'clients', 2); S.label(lb[0], lb[1] + h * 0.22, 'lb', 2); S.label(X[2], h * 0.95, peak ? 'api ×4' : 'api ×3', peak ? 3 : 2);
      S.label(dx, dy - h * 0.2, 'db', 2); S.label(q[0], q[1] + h * 0.13, 'queue', 2);
      S.blank(0, 0, 10); S.text(0, 0, `load ${'|'.repeat(Math.round(load * 8)).padEnd(8, '.')}`, peak ? 3 : 2);
    },

    // Красный диплом: свиток с лентой и печатью.
    diploma(c, S, t) {
      const { w, h } = S, y = h * 0.5 + Math.sin(t * 1.4) * h * 0.03;
      rect(c, w * 0.16, y - h * 0.26, w * 0.68, h * 0.52, 0.85);
      for (let i = 0; i < 3; i++) rect(c, w * 0.26, y - h * 0.14 + i * h * 0.1, w * 0.4, h * 0.035, 0.35);
      disc(c, w * 0.16, y, h * 0.26, 0.6); disc(c, w * 0.84, y, h * 0.26, 0.6);
      disc(c, w * 0.7, y + h * 0.14, h * 0.17, RED);
      shape(c, [[w * 0.64, y + h * 0.22], [w * 0.6, y + h * 0.48], [w * 0.68, y + h * 0.4], [w * 0.72, y + h * 0.48], [w * 0.74, y + h * 0.24]], RED2);
    },

    // Пол под зданием КБТУ (2f): лучи сходятся к горизонту, поперечные линии медленно едут к зрителю, красная линия сканирует.
    // Горизонт на 45 % высоты холста — там стоит основание здания.
    floor(c, S, t) {
      const { w, h } = S, hy = h * 0.45, cx = w / 2, lw = LW(S, 0.7);
      for (let i = -16; i <= 16; i++) poly(c, [[cx + i * w * 0.012, hy], [cx + i * w * 0.075, h]], 0.42 + 0.3 * (1 - Math.abs(i) / 16), lw);
      const n = 8, sp = reduced() ? 0.5 : (t * 0.08) % 1;
      for (let k = 0; k < n; k++) { const u = (k + sp) / n, y = hy + (h - hy) * u * u; poly(c, [[0, y], [w, y]], 0.3 + 0.5 * u, lw); }
      poly(c, [[0, hy], [w, hy]], 0.8, lw);
      if (!reduced()) { const u = 1 - ((t * 0.18) % 1), y = hy + (h - hy) * u * u; poly(c, [[w * 0.3, y], [w * 0.7, y]], RED, lw * 1.2); }
    },
  };

  /* ---------- предметы: иллюстрация на курс ---------- */
  const COURSE = [
    // PP I: блок-схема цикла, по ней бежит маркер.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.5), cx = w * 0.42;
      const Y = [h * 0.1, h * 0.3, h * 0.52, h * 0.76], bw = w * 0.34, bh = h * 0.11;
      ring(c, cx, Y[0], bw * 0.35, bh * 0.45, 0.8, lw);
      outline(c, cx - bw / 2, Y[1] - bh / 2, bw, bh, 0.8, lw);
      poly(c, [[cx, Y[2] - bh * 0.8], [cx + bw * 0.55, Y[2]], [cx, Y[2] + bh * 0.8], [cx - bw * 0.55, Y[2]]], 0.95, lw, true);
      outline(c, cx - bw / 2, Y[3] - bh / 2, bw, bh, 0.8, lw);
      const ex = w * 0.86;
      ring(c, ex, Y[2], bw * 0.22, bh * 0.45, 0.6, lw);
      const path = [[cx, Y[0]], [cx, Y[1]], [cx, Y[2]], [cx, Y[3]], [cx, Y[3] + bh], [cx - bw * 0.78, Y[3] + bh], [cx - bw * 0.78, Y[2]], [cx - bw * 0.55, Y[2]]];
      poly(c, [[cx, Y[0] + bh * 0.45], [cx, Y[1] - bh / 2]], 0.45, lw); poly(c, [[cx, Y[1] + bh / 2], [cx, Y[2] - bh * 0.8]], 0.45, lw); poly(c, [[cx, Y[2] + bh * 0.8], [cx, Y[3] - bh / 2]], 0.45, lw);
      poly(c, [[cx, Y[3] + bh / 2], [cx, Y[3] + bh], [cx - bw * 0.78, Y[3] + bh], [cx - bw * 0.78, Y[2]], [cx - bw * 0.55, Y[2]]], 0.45, lw);
      poly(c, [[cx + bw * 0.55, Y[2]], [ex - bw * 0.22, Y[2]]], 0.3, lw);
      const loops = (t * 0.22) % 1, [mx, my] = pathAt(path, loops);
      glowDisc(c, mx, my, S.cw * 3, 'rgba(255,40,40,0.9)'); disc(c, mx, my, S.cw * 0.8, RED);
      S.label(cx, Y[0], 'start', 1); S.label(cx, Y[1], 'i = 0', 0); S.label(cx, Y[2], 'i < n ?', 3); S.label(cx, Y[3], 'sum += i', 0); S.label(ex, Y[2], 'end', 2);
      S.label(cx + bw * 0.8, Y[2] - S.ch, T.no, 2); S.label(cx + S.cw * 4, (Y[2] + Y[3]) / 2, T.yes, 2);
      S.text(1, S.rows - 1, `i = ${Math.floor(t * 0.22) % 10}`, 2);
    },
    // PP II: дерево файлов слева, модули справа, связи импорта загораются по очереди.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.5);
      const tree = ['project/', '|- main.py', '|- io.py', '|- utils/', '|  |- __init__.py', '|  `- text.py', '`- tests/', '   `- test_io.py'];
      const act = Math.floor(t * 0.8) % 3;
      tree.forEach((s, i) => S.text(1, 1 + i, s, i === 0 ? 0 : (act === 0 && i === 2) || (act === 1 && i === 5) || (act === 2 && i === 7) ? 3 : 1));
      const M = [[w * 0.62, h * 0.18, 'main.py'], [w * 0.45, h * 0.6, 'io.py'], [w * 0.8, h * 0.6, 'utils'], [w * 0.62, h * 0.88, 'tests']];
      const L = [[0, 1], [0, 2], [3, 1]];
      L.forEach(([a, b], i) => {
        poly(c, [[M[a][0], M[a][1]], [M[b][0], M[b][1]]], i === act ? 0.7 : 0.25, lw);
        if (i === act) { const k = (t * 0.8) % 1; disc(c, lerp(M[a][0], M[b][0], k), lerp(M[a][1], M[b][1], k), S.cw, RED); }
      });
      M.forEach(([x, y, n], i) => { rect(c, x - w * 0.09, y - h * 0.07, w * 0.18, h * 0.14, 0.12); outline(c, x - w * 0.09, y - h * 0.07, w * 0.18, h * 0.14, i === 0 ? 1 : 0.7, lw); S.label(x, y, n, i === 0 ? 0 : 1); });
      S.text(Math.round(w * 0.35 / S.cw), S.rows - 1, ['import io', 'from utils import text', 'from io import read'][act], 3);
    },
    // OOP: дерево классов, путь наследования подсвечивается.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.5);
      const N = [[w * 0.5, h * 0.12, 'Shape'], [w * 0.22, h * 0.48, 'Circle'], [w * 0.62, h * 0.48, 'Rect'], [w * 0.88, h * 0.48, 'Text'], [w * 0.62, h * 0.82, 'Square']];
      const E = [[0, 1], [0, 2], [0, 3], [2, 4]];
      const route = [[0, 1], [0, 2, 4], [0, 3]][Math.floor(t * 0.5) % 3];
      E.forEach(([a, b]) => { const on = route.includes(a) && route.includes(b); poly(c, [[N[b][0], N[b][1] - h * 0.08], [N[a][0], N[a][1] + h * 0.08]], on ? RED : 0.3, lw); });
      N.forEach(([x, y, n], i) => {
        const on = route.includes(i), bw = w * 0.2, bh = h * 0.16;
        rect(c, x - bw / 2, y - bh / 2, bw, bh, on ? 0.18 : 0.08); outline(c, x - bw / 2, y - bh / 2, bw, bh, on ? 1 : 0.5, lw);
        S.label(x, y - h * 0.03, n, on ? 0 : 1); S.label(x, y + h * 0.04, i === 0 ? '+area()' : '+draw()', 2);
      });
      S.text(1, S.rows - 1, `${N[route[route.length - 1]][2]} extends ${N[route[route.length - 2]][2]}`, 3);
    },
    // Алгоритмы: сортировка пузырьком столбиками в реальном времени.
    (c, S, t) => {
      const { w, h } = S, n = Math.max(12, Math.min(28, Math.floor(S.cols / 3)));
      const a0 = Array.from({ length: n }, (_, i) => 0.12 + 0.86 * hash(i, 41));
      const swaps = []; { const a = a0.slice(); for (let i = 0; i < n; i++) for (let j = 0; j < n - 1 - i; j++) { swaps.push(j); if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]]; } }
      const total = swaps.length + 40, step = Math.floor(t * 26) % total, a = a0.slice();
      for (let s = 0; s < Math.min(step, swaps.length); s++) { const j = swaps[s]; if (a[j] > a[j + 1]) [a[j], a[j + 1]] = [a[j + 1], a[j]]; }
      const cur = step < swaps.length ? swaps[step] : -1, bw = w / n;
      a.forEach((v, i) => { const hh = v * h * 0.78; rect(c, i * bw + bw * 0.18, h * 0.88 - hh, bw * 0.64, hh, i === cur || i === cur + 1 ? RED : 0.25 + v * 0.7); });
      rect(c, 0, h * 0.9, w, 2, 0.5);
      S.text(1, 0, `bubble sort · n = ${n} · O(n²)`, 2);
      S.text(1, S.rows - 1, cur >= 0 ? `compare [${cur}] [${cur + 1}]` : 'sorted', cur >= 0 ? 3 : 0);
    },
    // Базы данных: две таблицы и JOIN, строки соединяются по очереди.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.45);
      const cw = S.cw, chh = S.ch, ax = 1, bx = Math.round(S.cols * 0.56), y0 = 2;
      const A = [['id', 'name'], ['1', 's_01'], ['2', 's_02'], ['3', 's_03'], ['4', 's_04']];
      const B = [['student', 'course'], ['2', 'DB'], ['1', 'OOP'], ['4', 'Web'], ['3', 'ADS']];
      const act = 1 + (Math.floor(t * 1.1) % 4), match = B.findIndex((r) => r[0] === A[act][0]);
      S.text(ax, y0 - 1, 'students', 3); S.text(bx, y0 - 1, 'enrollments', 3);
      A.forEach((r, i) => { S.text(ax, y0 + 1 + i, `${r[0].padEnd(4)}${r[1]}`, i === 0 ? 2 : i === act ? 0 : 1); });
      B.forEach((r, i) => { S.text(bx, y0 + 1 + i, `${r[0].padEnd(9)}${r[1]}`, i === 0 ? 2 : i === match ? 0 : 1); });
      outline(c, (ax - 0.5) * cw, (y0 + 0.5) * chh, 12 * cw, 5.4 * chh, 0.5, lw); outline(c, (bx - 0.5) * cw, (y0 + 0.5) * chh, 15 * cw, 5.4 * chh, 0.5, lw);
      rect(c, (ax - 0.5) * cw, (y0 + 1 + act) * chh, 12 * cw, chh, 0.12); rect(c, (bx - 0.5) * cw, (y0 + 1 + match) * chh, 15 * cw, chh, 0.12);
      const p1 = [(ax + 11.5) * cw, (y0 + 1.5 + act) * chh], p2 = [(bx - 0.5) * cw, (y0 + 1.5 + match) * chh];
      poly(c, [p1, [(p1[0] + p2[0]) / 2, p1[1]], [(p1[0] + p2[0]) / 2, p2[1]], p2], RED, lw);
      const ry = y0 + 8;
      if (ry + 2 < S.rows) {
        S.text(ax, ry, 'SELECT name, course FROM students JOIN ...', 2);
        for (let i = 1; i <= act; i++) { const m = B.find((r) => r[0] === A[i][0]); if (ry + 1 + i < S.rows) S.text(ax + 2, ry + 1 + i, `${A[i][1].padEnd(7)}${m[1]}`, i === act ? 3 : 1); }
      }
    },
    // Веб: запрос и ответ HTTP пакетами между браузером и API.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.5), cyc = (t * 0.35) % 1;
      const L = [w * 0.16, h * 0.42], R = [w * 0.84, h * 0.42], bw = w * 0.2, bh = h * 0.34;
      [L, R].forEach(([x, y], i) => { rect(c, x - bw / 2, y - bh / 2, bw, bh, 0.1); outline(c, x - bw / 2, y - bh / 2, bw, bh, 0.85, lw); rect(c, x - bw / 2, y - bh / 2, bw, S.ch, 0.45); S.label(x, y + S.ch * 0.5, i ? 'api' : 'browser', i ? 0 : 1); });
      poly(c, [[L[0] + bw / 2, L[1] - h * 0.06], [R[0] - bw / 2, R[1] - h * 0.06]], 0.25, lw);
      poly(c, [[R[0] - bw / 2, R[1] + h * 0.06], [L[0] + bw / 2, R[1] + h * 0.06]], 0.25, lw);
      const go = cyc < 0.5, k = go ? cyc * 2 : (cyc - 0.5) * 2, x = go ? lerp(L[0] + bw / 2, R[0] - bw / 2, k) : lerp(R[0] - bw / 2, L[0] + bw / 2, k), y = go ? L[1] - h * 0.06 : R[1] + h * 0.06;
      glowDisc(c, x, y, S.cw * 4, go ? 'rgba(255,40,40,0.9)' : 'rgba(255,255,255,0.8)'); disc(c, x, y, S.cw * 0.9, go ? RED : 1);
      S.label(w / 2, L[1] - h * 0.16, 'GET /users', go ? 3 : 2); S.label(w / 2, R[1] + h * 0.16, '200 OK · application/json', go ? 2 : 0);
      S.text(1, S.rows - 2, 'HTTP/1.1 · REST · JSON', 2);
    },
    // Архитектура: кристалл процессора, ядра, кэш заполняется, шина бежит к памяти.
    (c, S, t) => {
      const { w, h } = S, lw = LW(S, 0.5), s = Math.min(w * 0.5, h * 0.7), x0 = w * 0.08, y0 = (h - s) / 2;
      rect(c, x0, y0, s, s, 0.08); outline(c, x0, y0, s, s, 0.9, lw);
      for (let i = 0; i < 8; i++) { const p = y0 + (i + 0.5) * s / 8; rect(c, x0 - S.cw * 1.4, p - 2, S.cw * 1.2, 4, 0.5); rect(c, x0 + s + S.cw * 0.2, p - 2, S.cw * 1.2, 4, 0.5); }
      for (let k = 0; k < 4; k++) { const cx = x0 + s * (0.1 + (k % 2) * 0.42), cy = y0 + s * (0.1 + (k >> 1) * 0.3), on = Math.sin(t * 3 + k * 1.7) > 0.2; rect(c, cx, cy, s * 0.36, s * 0.24, on ? 0.55 : 0.22); S.label(cx + s * 0.18, cy + s * 0.12, `core ${k}`, on ? 0 : 2); }
      const fills = [0.5 + 0.5 * Math.sin(t * 2.1), 0.5 + 0.5 * Math.sin(t * 1.3 + 1), 0.5 + 0.5 * Math.sin(t * 0.7 + 2)];
      ['L1', 'L2', 'L3'].forEach((n, i) => { const y = y0 + s * (0.7 + i * 0.1); rect(c, x0 + s * 0.1, y, s * 0.8, s * 0.06, 0.15); rect(c, x0 + s * 0.1, y, s * 0.8 * fills[i], s * 0.06, i === 0 ? RED : 0.7); S.text(Math.round((x0 + s * 0.1) / S.cw) - 3, Math.round((y + s * 0.03) / S.ch - 0.5), n, 2); });
      const rx = w * 0.72, rw = w * 0.22;
      for (let i = 0; i < 6; i++) { rect(c, rx, y0 + i * s / 6 + 4, rw, s / 6 - 8, 0.18); outline(c, rx, y0 + i * s / 6 + 4, rw, s / 6 - 8, 0.5, lw * 0.6); }
      S.label(rx + rw / 2, y0 - S.ch, 'RAM', 1);
      for (let j = 0; j < 4; j++) { const k = (t * 0.9 + j / 4) % 1; disc(c, lerp(x0 + s + S.cw * 1.6, rx, k), y0 + s * (0.2 + j * 0.2), S.cw * 0.6, 0.95); }
      S.text(1, S.rows - 1, 'fetch → decode → execute', 2);
    },
  ];
  SCENES.course = (c, S, t) => COURSE[S.state.i || 0](c, S, t);

  /* ---------- вне учёбы ---------- */
  Object.assign(SCENES, {
    // Калистеника: выход силой на турнике, тень, счётчик повторов.
    calisthenics(c, S, t) {
      const { w, h } = S, L = h * 0.2, lw = Math.max(LW(S, 1.4), h * 0.035);
      const by = h * 0.2, cx = w * 0.5, floor = h * 0.94;
      rect(c, cx - w * 0.32, by - 4, w * 0.64, 8, 1); rect(c, cx - w * 0.32, by, 6, floor - by, 0.4); rect(c, cx + w * 0.32 - 6, by, 6, floor - by, 0.4);
      const cyc = (t / 3.4) % 1, ease = (k) => k * k * (3 - 2 * k);
      // Центр плеч относительно перекладины: вис → тяга → переход → упор → вниз.
      let sh;
      if (cyc < 0.35) sh = lerp(L * 1.15, L * 0.1, ease(cyc / 0.35));
      else if (cyc < 0.5) sh = lerp(L * 0.1, -L * 0.75, ease((cyc - 0.35) / 0.15));
      else if (cyc < 0.68) sh = -L * 0.75;
      else sh = lerp(-L * 0.75, L * 1.15, ease((cyc - 0.68) / 0.32));
      const sy = by + sh, hip = sy + L * 1.05, lean = Math.sin(cyc * Math.PI * 2) * L * 0.12;
      const hands = [[cx - L * 0.5, by], [cx + L * 0.5, by]];
      const shoulders = [[cx - L * 0.32, sy], [cx + L * 0.32, sy]];
      // Руки: от плеч к перекладине через локоть.
      shoulders.forEach((s, i) => { const hd = hands[i], ex = (s[0] + hd[0]) / 2 + (i ? 1 : -1) * L * 0.22 * Math.max(0, 1 - Math.abs(sh) / (L * 1.15)), ey = (s[1] + hd[1]) / 2; poly(c, [s, [ex, ey], hd], 0.85, lw); });
      poly(c, [[cx + lean * 0.3, sy], [cx + lean, hip]], 1, lw * 1.7);
      poly(c, [[cx + lean - L * 0.12, hip], [cx + lean - L * 0.18, hip + L * 0.55], [cx + lean - L * 0.05, hip + L * 1.0]], 0.8, lw);
      poly(c, [[cx + lean + L * 0.12, hip], [cx + lean + L * 0.2, hip + L * 0.55], [cx + lean + L * 0.08, hip + L * 1.0]], 0.65, lw);
      disc(c, cx + lean * 0.2, sy - L * 0.42, L * 0.24, 1);
      disc(c, cx - L * 0.5, by, lw * 0.6, RED); disc(c, cx + L * 0.5, by, lw * 0.6, RED);
      c.fillStyle = gr(0.18); c.beginPath(); c.ellipse(cx, floor, L * 0.7 + sh * 0.2, h * 0.02, 0, 0, 6.28); c.fill();
      rect(c, 0, floor + 2, w, 3, 0.35);
      const reps = Math.floor(t / 3.4) % 12 + 1;
      S.blank(1, 1, 10); S.text(1, 1, `reps ${String(reps).padStart(2, '0')}`, 3); S.text(1, 2, 'muscle-up', 2);
    },
    // Природа: горы слоями с параллаксом, лес, блестящая река, облака, солнце.
    nature(c, S, t) {
      const { w, h } = S;
      glowDisc(c, w * 0.82, h * 0.22, h * 0.22, 'rgba(255,60,60,0.55)'); disc(c, w * 0.82, h * 0.22, h * 0.09, RED);
      for (let k = 0; k < 3; k++) { const x = ((t * (8 + k * 5) + k * w * 0.4) % (w * 1.4)) - w * 0.2, y = h * (0.12 + k * 0.08); for (let j = 0; j < 4; j++) disc(c, x + j * h * 0.07, y + (j % 2) * h * 0.02, h * (0.04 + (j % 2) * 0.015), 0.55); }
      const layer = (base, amp, fq, v, sp) => { c.fillStyle = gr(v); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 4) { const u = x + t * sp; c.lineTo(x, h * base - Math.abs(Math.sin(u * fq)) * h * amp - Math.sin(u * fq * 2.7) * h * amp * 0.25); } c.lineTo(w, h); c.fill(); };
      layer(0.62, 0.3, 0.006, 0.22, 3); layer(0.72, 0.2, 0.011, 0.4, 7);
      // Лес: ели на ближнем склоне.
      for (let i = 0; i < 40; i++) { const x = ((i * w / 26 - t * 12) % (w + 40) + w + 40) % (w + 40) - 20, base = h * 0.84, th = h * (0.12 + 0.06 * hash(i, 2)); shape(c, [[x, base - th], [x - th * 0.32, base], [x + th * 0.32, base]], 0.62); }
      rect(c, 0, h * 0.84, w, h * 0.16, 0.12);
      for (let i = 0; i < 26; i++) { const y = h * (0.87 + 0.11 * hash(i, 8)), x = ((hash(i, 3) * w + t * (20 + 30 * hash(i, 4))) % w), on = Math.sin(t * 3 + i) > 0.2; rect(c, x, y, h * 0.06, 2, on ? 0.95 : 0.4); }
    },
    // Друзья: костёр с искрами и три силуэта вокруг.
    friends(c, S, t) {
      const { w, h } = S, fx = w * 0.5, fy = h * 0.78;
      glowDisc(c, fx, fy - h * 0.1, h * 0.55, 'rgba(255,70,50,0.35)');
      rect(c, 0, h * 0.86, w, h * 0.14, 0.12);
      const sit = (x, s, face) => { disc(c, x, h * 0.5 * s + h * 0.22, h * 0.07, 0.5); shape(c, [[x - h * 0.1, h * 0.86], [x - h * 0.07, h * 0.6], [x + h * 0.07, h * 0.6], [x + h * 0.12, h * 0.86]], 0.38); disc(c, x + face * h * 0.03, h * 0.5 * s + h * 0.22, h * 0.03, 0.75); };
      sit(w * 0.2, 0.92, 1); sit(w * 0.8, 0.92, -1); sit(w * 0.34, 0.98, 1);
      poly(c, [[fx - h * 0.12, fy + h * 0.06], [fx + h * 0.12, fy + h * 0.02]], 0.45, h * 0.03); poly(c, [[fx + h * 0.12, fy + h * 0.06], [fx - h * 0.12, fy + h * 0.02]], 0.45, h * 0.03);
      for (let i = 0; i < 6; i++) {
        const ph = t * 6 + i * 1.3, fh = h * (0.18 + 0.08 * Math.sin(ph)), fw = h * (0.05 + 0.02 * Math.sin(ph * 1.7)), ox = (i - 2.5) * h * 0.025 + Math.sin(ph * 0.8) * h * 0.01;
        shape(c, [[fx + ox - fw, fy], [fx + ox + Math.sin(ph) * fw * 0.6, fy - fh], [fx + ox + fw, fy]], i % 2 ? RED : 'rgb(255,150,120)');
      }
      shape(c, [[fx - h * 0.04, fy], [fx, fy - h * 0.12], [fx + h * 0.04, fy]], 1);
      for (let i = 0; i < 14; i++) { const k = (t * (0.4 + hash(i, 1) * 0.5) + hash(i, 2)) % 1; disc(c, fx + Math.sin(k * 9 + i) * h * 0.08 * k, fy - h * 0.15 - k * h * 0.6, h * 0.012 * (1 - k) + 1, k < 0.6 ? RED : RED2); }
    },
    // Пет-проекты: терминал с git log и графом коммитов.
    pet(c, S, t) {
      const MSG = ['feat: api', 'fix: retry', 'wip', 'refactor', 'test: io', 'docs', 'feat: ws', 'chore: deps'];
      const shift = Math.floor(t / 1.4), rows = S.rows - 1;
      S.text(0, 0, '$ git log --graph --oneline', 2);
      for (let i = 0; i < rows - 1; i++) {
        const n = shift - i, br = hash(n, 3) < 0.35;
        const hex = ((hash(n, 7) * 0xffffff) | 0).toString(16).padStart(6, '0');
        const graph = br ? '| * ' : '* | ';
        S.text(0, 1 + i, graph, i === 0 ? 3 : 4);
        S.text(4, 1 + i, hex.slice(0, 6), i === 0 ? 3 : 2);
        S.text(11, 1 + i, (i === 0 ? '(HEAD) ' : '') + MSG[(hash(n, 5) * MSG.length) | 0], i === 0 ? 0 : 1);
      }
      rect(c, 0, S.ch * 1, S.cw * 0.3, S.h, 0);
      if (Math.floor(t * 2) % 2) S.text(0, S.rows - 1, '_', 3);
    },
    // Книги: раскрытая книга, страница перелистывается.
    books(c, S, t) {
      const { w, h } = S, cx = w / 2, cy = h * 0.52, pw = Math.min(w * 0.4, h * 0.7), ph = pw * 0.72;
      shape(c, [[cx - pw, cy - ph * 0.45], [cx, cy - ph * 0.55], [cx, cy + ph * 0.5], [cx - pw, cy + ph * 0.6]], 0.75);
      shape(c, [[cx + pw, cy - ph * 0.45], [cx, cy - ph * 0.55], [cx, cy + ph * 0.5], [cx + pw, cy + ph * 0.6]], 0.75);
      for (let i = 0; i < 6; i++) { const y = cy - ph * 0.3 + i * ph * 0.14; rect(c, cx - pw * 0.85, y, pw * 0.7, ph * 0.04, 0.3); rect(c, cx + pw * 0.15, y, pw * (i === 5 ? 0.35 : 0.7), ph * 0.04, 0.3); }
      const k = (t * 0.45) % 1, ang = k * Math.PI, ex = cx + Math.cos(ang) * pw, lift = Math.sin(ang) * ph * 0.18;
      shape(c, [[cx, cy - ph * 0.55], [ex, cy - ph * 0.45 - lift], [ex, cy + ph * 0.6 - lift], [cx, cy + ph * 0.5]], k < 0.5 ? 0.95 : 0.6);
      rect(c, cx - 2, cy - ph * 0.55, 4, ph * 1.05, 0.2);
      disc(c, cx + pw * 0.75, cy + ph * 0.48, h * 0.03, RED);
    },
    // Новые технологии: орбиты в объёме вокруг ядра, вспышки.
    orbits(c, S, t) {
      const { w, h } = S, cx = w / 2, cy = h / 2, R = Math.min(w, h * 1.6) * 0.38;
      glowDisc(c, cx, cy, R * 0.5, 'rgba(255,50,50,0.6)'); disc(c, cx, cy, R * 0.12, RED);
      for (let k = 0; k < 3; k++) {
        const rot = k * 1.05 + t * 0.15, tilt = 0.32;
        ring(c, cx, cy, R, R * tilt, 0.35, LW(S, 0.35), rot);
        const a = t * (1.2 + k * 0.4) + k * 2, ex = Math.cos(a) * R, ey = Math.sin(a) * R * tilt;
        const x = cx + ex * Math.cos(rot) - ey * Math.sin(rot), y = cy + ex * Math.sin(rot) + ey * Math.cos(rot), front = Math.sin(a) > 0;
        disc(c, x, y, R * (front ? 0.09 : 0.06), front ? 1 : 0.5);
      }
      const fl = (t * 0.7) % 1; if (fl < 0.2) ring(c, cx, cy, R * 0.2 + fl * R * 3, (R * 0.2 + fl * R * 3) * 0.6, `rgba(255,60,60,${1 - fl * 5})`, LW(S, 0.4));
    },
    // Видеоигры: геймпад с нажатиями и змейка на экране над ним.
    gamepad(c, S, t) {
      const { w, h } = S, cx = w / 2, sy = h * 0.06, sw = Math.min(w * 0.5, h * 0.75), sh = h * 0.36;
      outline(c, cx - sw / 2, sy, sw, sh, 0.7, LW(S, 0.4));
      const G = 12, cell = Math.min(sw, sh) / G, gx0 = cx - (G * cell) / 2, gy0 = sy + (sh - G * cell) / 2;
      for (let i = 0; i < 7; i++) { const k = Math.floor(t * 6) - i, a = k * 0.5, x = Math.round(5.5 + Math.cos(a * 0.7) * 4), y = Math.round(5.5 + Math.sin(a) * 3.5); rect(c, gx0 + x * cell, gy0 + y * cell, cell * 0.9, cell * 0.9, i === 0 ? 1 : 0.6); }
      rect(c, gx0 + 8 * cell, gy0 + 2 * cell, cell * 0.9, cell * 0.9, RED);
      const py = h * 0.72, pw = Math.min(w * 0.8, h * 1.1), ph = h * 0.36;
      c.fillStyle = gr(0.45); c.beginPath(); c.ellipse(cx - pw * 0.32, py + ph * 0.1, pw * 0.2, ph * 0.5, 0.3, 0, 6.28); c.ellipse(cx + pw * 0.32, py + ph * 0.1, pw * 0.2, ph * 0.5, -0.3, 0, 6.28); c.fill();
      rect(c, cx - pw * 0.34, py - ph * 0.35, pw * 0.68, ph * 0.6, 0.45);
      const dx = cx - pw * 0.3, dy = py - ph * 0.05, ds = ph * 0.12;
      rect(c, dx - ds * 1.5, dy - ds / 2, ds * 3, ds, 0.1); rect(c, dx - ds / 2, dy - ds * 1.5, ds, ds * 3, 0.1);
      const press = Math.floor(t * 3) % 4;
      [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([ax, ay], i) => disc(c, cx + pw * 0.3 + ax * ds * 1.4, dy + ay * ds * 1.4, ds * 0.6, i === press ? RED : 0.12));
    },
    // Гитара: гриф с ладами, струны дрожат после щипка, звук расходится.
    guitar(c, S, t) {
      const { w, h } = S, y0 = h * 0.3, y1 = h * 0.7, nx = w * 0.04, ex = w * 0.72;
      rect(c, nx, y0, ex - nx, y1 - y0, 0.16);
      for (let f = 0; f < 10; f++) { const x = nx + (ex - nx) * (1 - Math.pow(0.84, f + 1)) / (1 - Math.pow(0.84, 11)); rect(c, x, y0, 3, y1 - y0, 0.5); if ([2, 4, 6, 8].includes(f)) disc(c, x - (ex - nx) * 0.03, (y0 + y1) / 2, h * 0.018, 0.4); }
      disc(c, w * 0.88, (y0 + y1) / 2, h * 0.24, 0.12); ring(c, w * 0.88, (y0 + y1) / 2, h * 0.24, h * 0.24, 0.5, LW(S, 0.5));
      const pl = Math.floor(t * 1.5) % 6, age = (t * 1.5) % 1;
      for (let s = 0; s < 6; s++) {
        const y = y0 + (y1 - y0) * (s + 0.5) / 6, amp = s === pl ? h * 0.05 * Math.exp(-age * 3) : 0;
        const pts = []; for (let x = nx; x <= w; x += 4) { const u = (x - nx) / (w - nx); pts.push([x, y + amp * Math.sin(u * Math.PI) * Math.sin(t * 60 + s)]); }
        poly(c, pts, s === pl && age < 0.5 ? RED : 0.75 - s * 0.05, Math.max(1.5, h * (0.006 + s * 0.002)));
      }
      for (let i = 0; i < 3; i++) { const k = (age + i / 3) % 1; ring(c, w * 0.88, (y0 + y1) / 2, h * 0.24 + k * h * 0.3, h * 0.24 + k * h * 0.3, `rgba(255,60,60,${(1 - k) * 0.8})`, LW(S, 0.3)); }
    },
  });

  /* ---------- проекты: обложки на всю площадь ---------- */
  Object.assign(SCENES, {
    // LMS: консольное приложение целиком — меню, таблица, строка статуса. Разделы переключаются сами.
    lms(c, S, t) {
      const view = Math.floor(t / 4) % 3, sw = Math.min(18, Math.round(S.cols * 0.24)), x0 = sw + 2;
      S.text(1, 0, T.lmsTitle, 0); S.text(S.cols - 12, 0, 'java · tui', 2);
      rect(c, 0, S.ch * 1.35, S.w, 2, 0.5);
      T.lmsMenu.forEach((m, i) => { const on = i === view; if (on) rect(c, 0, (2.5 + i * 1.5) * S.ch, sw * S.cw, S.ch, 0.14); S.text(1, 2.5 + i * 1.5, (on ? '> ' : '  ') + m, on ? 3 : 1); });
      rect(c, (sw + 0.5) * S.cw, S.ch * 1.6, 2, S.h - S.ch * 3.2, 0.4);
      const H = T.lmsHead[view];
      // Таблица короткая (курсов 7, студентов 12 на экран), под ней журнал команд: так экран заполнен без повторов.
      const COURSES = ['PP I', 'PP II', 'OOP', 'ADS', 'Databases', 'Web Dev', 'Comp Arch'];
      const rows = Math.max(3, Math.min(S.rows - 8, view === 1 ? 7 : 12)), scroll = view === 1 ? 0 : Math.floor(t * 1.5) % 12, sel = view === 1 ? Math.floor(t * 1.2) % 7 : 2;
      S.text(x0, 2, H[0].padEnd(7) + H[1].padEnd(16) + H[2], 2);
      rect(c, x0 * S.cw, S.ch * 3.1, S.w - x0 * S.cw, 2, 0.35);
      for (let i = 0; i < rows; i++) {
        const n = i + scroll, y = 3.5 + i, on = i === sel;
        if (on) rect(c, (x0 - 0.5) * S.cw, y * S.ch, S.w, S.ch, 0.1);
        const id = view === 1 ? `C-${String(n + 1).padStart(2, '0')}` : `S-${String(n + 1).padStart(3, '0')}`;
        const name = view === 1 ? COURSES[n] : view === 2 ? COURSES[(n * 3) % 7] : `student_${String(n + 1).padStart(2, '0')}`;
        S.text(x0, y, id.padEnd(7) + name.padEnd(16), on ? 0 : 1);
        if (view === 0) S.text(x0 + 23, y, `IS-${21 + (n % 3)}`, 2);
        else if (view === 1) S.text(x0 + 23, y, String(5 + (n % 2)), 2);
        else { const v = 0.3 + 0.7 * hash(n, 3), bx = (x0 + 23) * S.cw, bw = Math.max(0, S.w - bx - S.cw); rect(c, bx, (y + 0.3) * S.ch, bw, S.ch * 0.4, 0.15); rect(c, bx, (y + 0.3) * S.ch, bw * v, S.ch * 0.4, on ? RED : 0.7); }
      }
      const ly = 3.5 + rows + 1.5, lh = Math.min(8, Math.floor(S.rows - 2 - ly - 1));
      if (lh >= 3) {
        rect(c, x0 * S.cw, (ly - 0.4) * S.ch, S.w - x0 * S.cw, 2, 0.35);
        S.text(x0, ly, T.lmsLog, 2);
        const LOG = ['load students.txt ... ok', 'open course OOP', 'enroll student_07 -> OOP', 'grade student_03 OOP 88', 'list --course ADS', 'save students.txt ... ok', 'open course Databases', 'enroll student_11 -> Databases'];
        const k = Math.floor(t * 1.6);
        for (let i = 0; i < lh; i++) {
          const j = k - (lh - 1) + i; if (j < 0) continue;
          const line = LOG[j % LOG.length], last = i === lh - 1, typed = last ? line.slice(0, Math.floor(((t * 1.6) % 1) * line.length * 1.6)) : line;
          S.text(x0, ly + 1 + i, '> ' + typed + (last && Math.floor(t * 3) % 2 ? '_' : ''), last ? 0 : line.endsWith('ok') ? 1 : 2);
        }
      }
      rect(c, 0, (S.rows - 1.6) * S.ch, S.w, 2, 0.5);
      S.text(1, S.rows - 1, T.lmsKeys, 2);
      S.text(S.cols - 10, S.rows - 1, view === 1 ? `${sel + 1}/7` : `${scroll + 1}/24`, 3);
    },
    // Свой язык: слева исходник, справа поток токенов и дерево разбора, внизу вывод.
    repl(c, S, t) {
      const src = ['var a = 2;', 'var b = 3;', '', 'fun sum(x, y) {', '  return x + y;', '}', '', 'print sum(a, b) * 2;'];
      const KW = /^(var|fun|return|print)$/, cyc = t % 12, half = Math.round(S.cols * 0.46);
      S.text(1, 0, 'main.lox', 2); S.text(half + 2, 0, 'tokens', 2);
      let budget = Math.floor(cyc * 22);
      src.forEach((l, i) => {
        S.text(0, 2 + i, String(i + 1).padStart(2), 4);
        let x = 3;
        for (const tok of l.split(/(\s+|[(){};,*+=])/)) { if (!tok) continue; const k = KW.test(tok) ? 3 : /^\d+$/.test(tok) ? 0 : /^[(){};,*+=]$/.test(tok) ? 2 : 1; const s = tok.slice(0, Math.max(0, budget)); budget -= tok.length; S.text(x, 2 + i, s, k); x += tok.length; }
      });
      rect(c, (half + 0.5) * S.cw, S.ch, 2, S.h - S.ch * 4, 0.35);
      const TOK = ['VAR', 'IDENT a', 'EQUAL', 'NUMBER 2', 'SEMI', 'VAR', 'IDENT b', 'EQUAL', 'NUMBER 3', 'SEMI', 'FUN', 'IDENT sum', 'LPAREN', '...', 'PRINT', 'IDENT sum', 'LPAREN', 'IDENT a', 'COMMA', 'IDENT b', 'RPAREN', 'STAR', 'NUMBER 2', 'SEMI', 'EOF'];
      const tk = Math.min(TOK.length, Math.floor(cyc * 3)), vis = Math.max(1, Math.floor((S.rows - 4) * 0.45));
      for (let i = 0; i < vis; i++) { const j = tk - vis + i; if (j < 0) continue; S.text(half + 2, 2 + i, TOK[j], j === tk - 1 ? 3 : 2); }
      // Дерево разбора строится, когда сканер дошёл до конца.
      const ay = 2 + vis + 1, cx = (half + (S.cols - half) / 2) * S.cw, k = clamp01((cyc - 8) / 2);
      if (k > 0 && ay + 6 < S.rows) {
        const N = [[cx, ay, 'print'], [cx, ay + 2, '*'], [cx - S.cw * 8, ay + 4, 'sum()'], [cx + S.cw * 8, ay + 4, '2'], [cx - S.cw * 13, ay + 6, 'a'], [cx - S.cw * 3, ay + 6, 'b']];
        const E = [[0, 1], [1, 2], [1, 3], [2, 4], [2, 5]];
        const shown = Math.ceil(k * N.length);
        E.forEach(([a, b]) => { if (b < shown) poly(c, [[N[a][0], (N[a][1] + 0.9) * S.ch], [N[b][0], (N[b][1] + 0.1) * S.ch]], 0.4, LW(S, 0.4)); });
        N.slice(0, shown).forEach(([x, y, n], i) => { S.blank(Math.round(x / S.cw - n.length / 2) - 1, y, n.length + 2); S.text(Math.round(x / S.cw - n.length / 2), y, n, i === 0 ? 3 : 0); });
      }
      rect(c, 0, (S.rows - 2.6) * S.ch, S.w, 2, 0.5);
      S.text(0, S.rows - 2, '> ' + (cyc > 10 ? '10' : ''), cyc > 10 ? 0 : 2);
      if (Math.floor(t * 2) % 2) S.text(cyc > 10 ? 5 : 2, S.rows - 2, '_', 3);
    },
    // Онлайн-доска: сетка точек, фигуры рисуются, стикеры, два курсора с подписями.
    board(c, S, t) {
      const { w, h } = S, lw = LW(S, 0.5), k = (t % 14) / 14;
      for (let y = S.ch; y < h; y += S.ch * 2) for (let x = S.cw * 2; x < w; x += S.cw * 4) disc(c, x, y, 1.6, 0.35);
      const draw = (pts, from, to, v) => { const q = clamp01((k - from) / (to - from)); if (q <= 0) return; const n = Math.max(2, Math.ceil(q * (pts.length - 1)) + 1); const sub = pts.slice(0, n); const last = pathAt(pts.slice(0, n), 1); poly(c, sub.slice(0, -1).concat([last]), v, lw); };
      const rectPts = (x, y, ww, hh) => { const p = []; for (let i = 0; i <= 40; i++) { const u = i / 40 * 4, s = Math.floor(u), f = u - s; p.push(s === 0 ? [x + ww * f, y] : s === 1 ? [x + ww, y + hh * f] : s === 2 ? [x + ww * (1 - f), y + hh] : [x, y + hh * (1 - f)]); } return p; };
      draw(rectPts(w * 0.08, h * 0.16, w * 0.3, h * 0.28), 0.02, 0.2, 0.9);
      draw(rectPts(w * 0.58, h * 0.52, w * 0.3, h * 0.26), 0.25, 0.42, 0.9);
      draw(Array.from({ length: 30 }, (_, i) => [lerp(w * 0.38, w * 0.58, i / 29), h * 0.3 + Math.sin(i / 29 * Math.PI) * h * 0.18 + (i / 29) * h * 0.35]), 0.45, 0.58, RED);
      if (k > 0.6) { rect(c, w * 0.14, h * 0.6, w * 0.17, h * 0.2, 0.5); S.label(w * 0.225, h * 0.7, T.idea, 0); }
      if (k > 0.66) { rect(c, w * 0.66, h * 0.12, w * 0.17, h * 0.2, 0.5); S.label(w * 0.745, h * 0.22, 'api', 0); }
      if (k > 0.2) S.label(w * 0.23, h * 0.3, 'front', 1);
      if (k > 0.42) S.label(w * 0.73, h * 0.65, 'back', 1);
      const cur = (cx, cy, v, name, kk) => { shape(c, [[cx, cy], [cx + S.cw * 2.2, cy + S.ch * 1.4], [cx + S.cw * 0.6, cy + S.ch * 1.5], [cx, cy + S.ch * 2.4]], v); S.text(Math.round(cx / S.cw) + 3, Math.round(cy / S.ch) + 2, name, kk); };
      cur(w * (0.3 + 0.25 * Math.sin(t * 0.7)), h * (0.4 + 0.25 * Math.sin(t * 1.1)), RED, T.me, 3);
      cur(w * (0.65 + 0.2 * Math.sin(t * 0.5 + 2)), h * (0.35 + 0.2 * Math.cos(t * 0.9)), 1, T.friend, 0);
      S.text(1, S.rows - 1, T.online, 2);
    },
  });

  /* ================= блоки ================= */
  // Все canvas[data-scene], кроме экрана предметов: шрифт по месту, наведение — от карточки.
  function initScenes() {
    document.querySelectorAll('canvas[data-scene]').forEach((cv) => {
      const name = cv.dataset.scene, fn = SCENES[name];
      if (!fn || name === 'course') return;
      const font = cv.closest('.pcover') ? (W) => (W < 520 ? 9 : 12) : cv.closest('.t-big') ? 11 : name === 'diploma' ? 6 : cv.closest('.tile') ? (W) => (W < 260 ? 7 : 9) : (W) => (W < 320 ? 8 : 9);
      // Мелкие плитки «Вне учёбы» видно по 6–8 сразу: им 12 кадров в секунду.
      createAsciiScene(cv, { scene: fn, font, fps: name === 'diploma' ? 10 : cv.closest('.tile:not(.t-big)') ? 12 : 20, pointerEl: cv.closest('.tile, .step, .pcard, .mail-tile') });
    });
  }

  function initEducation() {
    const k = document.querySelector('[data-obj="kbtu"]');
    if (k && window.KBTU) { const o = createGlyphObject(k, { name: 'kbtu', build: OBJECTS.kbtu, yaw: 9, pitch: 5, depth: 0.14, cell: 8, sideRed: false, glowK: 0.04 }); assembleOnEnter(o); }
    // Экспозиция: живое поле за зданием.
    const stage = document.querySelector('.uni-stage'), fc = document.querySelector('.uni-field');
    if (fc) createFieldLayer(fc, { strength: 0.6, pointerEl: stage });
    // Путь «школа → сейчас»: линия рисуется по скроллу, по ней бежит импульс.
    const pl = document.querySelector('.path-line');
    if (pl) {
      // Дорожка видна целиком (вторичный текст), концы светлые, по ней идёт красный импульс с хвостом (2h).
      const a = createAscii(pl, { font: 12, fps: 20, draw: (g, t) => {
        const p = pl._p ?? 1, n = Math.max(1, Math.round(g.cols * p)), y = (g.rows / 2) | 0;
        for (let x = 0; x < n; x++) g.put(x, y, '-', 1);
        g.put(0, y, 'o', 0);
        if (p >= 1) {
          g.put(g.cols - 1, y, 'o', 0);
          const q = 1 + Math.floor((t * 14) % Math.max(1, g.cols - 2));
          for (let k = 1; k <= 4; k++) if (q - k > 0) g.put(q - k, y, '=', k <= 2 ? 3 : 2);
          g.put(q, y, '>', 3);
        } else g.put(n - 1, y, '>', 3);
      } });
      const upd = () => { const r = pl.getBoundingClientRect(); pl._p = reduced() ? 1 : clamp01((innerHeight * 0.92 - r.top) / (innerHeight * 0.4)); a.render(); };
      onScroll.add(upd); upd();
    }
  }

  function initCourses() {
    const cv = document.querySelector('.screen-canvas'); if (!cv) return;
    const name = document.querySelector('.screen-name'), count = document.querySelector('.screen-count'), foot = document.querySelector('.screen-foot');
    const items = [...document.querySelectorAll('.courses li')];
    const sc = createAsciiScene(cv, { scene: SCENES.course, font: (W) => (W < 420 ? 8 : 10), fps: 24 });
    let cur = -1;
    const pick = (i) => {
      if (i === cur) return; cur = i;
      sc.S.state.i = i; sc.S.glitch = reduced() || !foot.textContent ? -1 : performance.now();
      name.textContent = items[i].querySelector('.cname').textContent;
      count.textContent = `${String(i + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
      foot.textContent = items[i].querySelector('details p').textContent;
      items.forEach((li, j) => li.classList.toggle('on', j === i));
      sc.kick(); sc.render();
    };
    pick(0);
    // Активный пункт — тот, что проходит середину экрана. Наведение и фокус тоже выбирают.
    const list = document.querySelector('.courses');
    onScroll.add(() => {
      const lr = list.getBoundingClientRect(); if (lr.bottom < 0 || lr.top > innerHeight) return;
      const mid = innerHeight * 0.5; let best = cur, bd = Infinity;
      items.forEach((li, i) => { const r = li.getBoundingClientRect(), d = Math.abs(r.top + Math.min(r.height, 120) / 2 - mid); if (d < bd) { bd = d; best = i; } });
      pick(best);
    });
    items.forEach((li, i) => {
      li.addEventListener('pointerenter', () => pick(i));
      li.querySelector('summary').addEventListener('focus', () => pick(i));
      li.querySelector('details').addEventListener('toggle', (e) => { if (e.target.open) pick(i); });
    });
  }

  function initProjects() {
    // Стопка: следующая карточка наезжает, предыдущая уменьшается до 0,94 и темнеет.
    const cards = [...document.querySelectorAll('.pcard')];
    // Только когда карточки липкие (широкий и высокий экран): на телефоне затемнение снижало контраст читаемого текста.
    const stacked = matchMedia('(min-width: 64em) and (min-height: 40em)');
    if (!reduced()) onScroll.add(() => {
      const on = stacked.matches;
      const ks = cards.map((c, i) => {
        const next = cards[i + 1]; if (!on || !next) return 0;
        const top = c._top ?? (c._top = parseFloat(getComputedStyle(c).top) || 0);
        return clamp01(1 - (next.getBoundingClientRect().top - top) / Math.max(1, innerHeight - top));
      });
      cards.forEach((c, i) => {
        const art = c.firstElementChild, k = ks[i];
        const tr = k > 0 ? `scale(${1 - 0.06 * k})` : '', fl = k > 0 ? `brightness(${1 - 0.45 * k})` : '';
        if (art._tr !== tr) { art.style.transform = tr; art.style.filter = fl; art._tr = tr; }
      });
    });
    addEventListener('resize', () => cards.forEach((c) => { c._top = undefined; }));
    // Терминал навыков: слева дерево папок, справа вывод. Печатает команды, потом пункты по одному.
    const term = document.querySelector('.term'); if (!term) return;
    const rows = [...term.querySelectorAll('.term-row')], sel = term.querySelector('.st-sel');
    // Печатается вся строка: команда и название категории. Повторный запуск отменяет прошлый.
    const typeRow = (row) => new Promise((res) => {
      const dt = row.querySelector('dt'), pr = dt.querySelector('.pr'), items = [...row.querySelectorAll('.ls li')];
      const lab = row._lab || (row._lab = [...dt.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()));
      const cmd = pr.dataset.cmd || (pr.dataset.cmd = pr.textContent), label = row._label ?? (row._label = lab.textContent);
      // Повторный запуск строки отменяет прошлый, но обещание прошлого запуска отпускаем: иначе очередь строк встаёт.
      clearInterval(row._iv); (row._tm || []).forEach(clearTimeout); row._tm = []; if (row._res) row._res(); row._res = res;
      // Высота строки фиксируется на время печати: короткий текст не меняет раскладку под скроллом.
      if (!row._res) dt.style.minHeight = `${dt.offsetHeight}px`;
      row.classList.remove('wait'); row.classList.add('typing'); items.forEach((c) => c.classList.add('off'));
      const full = cmd + label; let i = 0;
      pr.textContent = ''; lab.textContent = '';
      row._iv = setInterval(() => {
        i++; pr.textContent = full.slice(0, Math.min(i, cmd.length)); lab.textContent = full.slice(cmd.length, Math.max(cmd.length, i));
        if (i >= full.length) {
          clearInterval(row._iv); row.classList.remove('typing');
          items.forEach((c, j) => row._tm.push(setTimeout(() => c.classList.remove('off'), 50 * (j + 1))));
          row._tm.push(setTimeout(() => { row._res = null; dt.style.minHeight = ''; res(); }, 50 * (items.length + 1)));
        }
      }, 26);
    });
    if (!reduced()) {
      term.classList.add('armed');
      onLine(term, 0.75, async () => {
        rows.forEach((r) => r.classList.add('wait')); term.classList.remove('armed');
        for (const r of rows) await typeRow(r);
      });
    }
    term.querySelectorAll('.tree-btns button').forEach((b) => b.addEventListener('click', () => {
      const row = rows.find((r) => r.dataset.cat === b.dataset.cat);
      term.querySelectorAll('.tree-btns button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      rows.forEach((r) => r.classList.toggle('hi', r === row));
      sel.textContent = b.textContent;
      term.classList.remove('armed'); row.classList.remove('wait');
      if (!reduced()) typeRow(row);
      else rows.forEach((r) => r.classList.remove('wait'));
    }));
  }

  function initPlans() {
    // Живой график нагрузки: красная линия из глифов, под ней заливка плотностью. Чисел нет.
    const cv = document.querySelector('.plans-graph');
    if (cv) createAscii(cv, { font: 12, fps: 20, lh: 1.25, draw: (g, t) => {
      const FILL = '.:-=+*#';
      let prevY = null;
      for (let x = 0; x < g.cols; x++) {
        const u = x * 0.08 + t * 0.9;
        const v = 0.45 + 0.18 * Math.sin(u) + 0.1 * Math.sin(u * 2.3 + 1) + 0.06 * Math.sin(u * 5.1) + 0.08 * (noise2(u * 0.6, 3) - 0.5);
        const y = Math.round(g.rows * (1 - clamp01(v)));
        for (let yy = y + 1; yy < g.rows; yy++) { const d = (yy - y) / (g.rows - y); g.put(x, yy, FILL[Math.min(FILL.length - 1, (d * FILL.length) | 0)], d < 0.15 ? 2 : 4); }
        const ch = prevY === null || prevY === y ? '_' : prevY > y ? '/' : '\\';
        g.put(x, y, ch, 3); prevY = y;
      }
    } });
    // Компании: перебор глифов при входе и на наведение карточки.
    document.querySelectorAll('[data-scramble]').forEach((el, i) => {
      if (reduced()) return;
      onLine(el, 0.8, (skipped) => { if (!skipped) setTimeout(() => scrambleIn(el, 900), i * 150); });
      const li = el.closest('li'); let busy = 0;
      li.addEventListener('pointerenter', () => { const now = performance.now(); if (now - busy < 700) return; busy = now; scrambleIn(el, 600); });
    });
  }

  // Знаки соцсетей глифами: официальные пути (simple-icons, CC0), монохром.
  const LOGO_PATHS = {
    github: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
    telegram: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z',
    linkedin: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  };
  function initContacts() {
    // Почта (2g): буквы адреса перебираются на наведение и фокус и встают на место за 400 мс. Имя ссылки — в aria-label.
    const mail = document.getElementById('email');
    // scrambleIn сам отменяет прошлый запуск и помнит настоящий адрес в data-word.
    if (mail && !reduced()) { const run = () => scrambleIn(mail, 400); mail.addEventListener('pointerenter', run); mail.addEventListener('focus', run); }
    // Знаки соцсетей (2g): по знаку медленно и едва заметно идёт диагональная полоса света.
    // На наведение полоса замирает, знак снизу вверх дорисовывается в полную яркость, контур краснеет. Свечение слабое.
    document.querySelectorAll('.soc-logo').forEach((cv) => {
      const path = new Path2D(LOGO_PATHS[cv.dataset.logo]);
      const link = cv.closest('.soc');
      let cov = null, edgeM = null, nz = null, cc = 0, hover = 0, vel = 0, tgt = 0, ph = 0, lastT = 0;
      const SH = ' .:-=+*#%@';
      const busy = () => Math.abs(tgt - hover) > 0.002 || Math.abs(vel) > 0.01;
      const a = createAscii(cv, { font: 11, fps: () => (busy() ? 60 : 30), lh: 1.15, glow: () => 2 + 3 * hover, draw: (g, t) => {
        if (!cov || cc !== g.cols * g.rows) {
          cc = g.cols * g.rows;
          const S = 6, w = g.cols * S, h = Math.round(g.rows * S * 1.15 / 0.6), size = Math.min(w, h) * 0.78;
          const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
          x.translate((w - size) / 2, (h - size) / 2); x.scale(size / 24, size / 24); x.fillStyle = '#fff'; x.fill(path);
          const d = x.getImageData(0, 0, w, h).data; cov = new Float32Array(cc);
          for (let yy = 0; yy < g.rows; yy++) for (let xx = 0; xx < g.cols; xx++) { let s = 0, n = 0; const y0 = Math.floor(yy * h / g.rows), y1 = Math.floor((yy + 1) * h / g.rows); for (let py = y0; py < y1; py += 2) for (let px = xx * S; px < (xx + 1) * S; px += 2) { s += d[(py * w + px) * 4 + 3]; n++; } cov[yy * g.cols + xx] = s / (n * 255 || 1); }
          // Край знака: соседняя ячейка пустая. Маска считается вместе с покрытием, а не на каждом кадре.
          const C = g.cols, Rw = g.rows, off = (i) => cov[i] < 0.08; edgeM = new Uint8Array(cc);
          for (let yy = 0; yy < Rw; yy++) for (let xx = 0; xx < C; xx++) { const i = yy * C + xx; edgeM[i] = xx <= 0 || yy <= 0 || xx >= C - 1 || yy >= Rw - 1 || off(i - 1) || off(i + 1) || off(i - C) || off(i + C) ? 1 : 0; }
          // Шум клетки: размывает фронт заливки и порог, с которого клетка контура краснеет.
          nz = new Float32Array(cc); for (let i = 0; i < cc; i++) nz[i] = hash(i % C, (i / C) | 0);
        }
        const dt = Math.min(0.05, Math.max(0, t - lastT)); lastT = t;
        tgt = link.matches(':hover, :focus-visible') ? 1 : 0;
        // Критически задемпфированная пружина (2h): без рывка на старте, без перелёта.
        // Вход около 450 мс (ω 10), выход мягче, около 600 мс (ω 7,5).
        if (reduced()) { hover = tgt; vel = 0; }
        else {
          const w = tgt > hover ? 10 : 7.5;
          vel += (w * w * (tgt - hover) - 2 * w * vel) * dt; hover = Math.min(1, Math.max(0, hover + vel * dt));
          if (!busy()) { hover = tgt; vel = 0; }
        }
        ph += dt * 0.6 * (1 - hover);
        const C = g.cols, Rw = g.rows;
        for (let y = 0; y < Rw; y++) for (let x = 0; x < C; x++) {
          const i = y * C + x, v = cov[i]; if (v < 0.08) continue;
          // Полоса света по диагонали: мягкий синус, вклад 0,18 — перелив едва заметен.
          const band = 0.5 + 0.5 * Math.sin((x * 0.22 + y * 0.5) - ph * 2.4);
          // Дорисовка снизу вверх с мягким фронтом: доля заливки k плавно растёт на 0,18 высоты, край размыт шумом.
          const front = 1 - y / Rw + 0.12 * (nz[i] - 0.5), x0 = hover * 1.2;
          const s = Math.min(1, Math.max(0, (x0 - front + 0.18) / 0.18)), k = s * s * (3 - 2 * s);
          const base = Math.min(1, v * (0.62 + 0.18 * band * band)), lum = base + (Math.min(1, v * 1.05) - base) * k;
          g.chars[i] = SH[Math.max(1, Math.min(SH.length - 1, Math.round(lum * (SH.length - 1))))];
          // Контур краснеет по клеткам, каждая на своём пороге: красный проступает, а не включается разом.
          g.col[i] = edgeM[i] && k > 0.3 + 0.6 * nz[i] ? 3 : lum > 0.72 ? 0 : 1;
        }
      } });
      link.addEventListener('pointerenter', a.kick); link.addEventListener('focus', a.kick);
    });
  }

  // Знак в шапке: на наведение буквы перебирают глифы. Имя ссылки фиксировано, чтобы перебор не читался вслух.
  function initMark() {
    document.querySelectorAll('.mark').forEach((a) => {
      const t = a.querySelector('.mark-t'); if (!t) return;
      a.setAttribute('aria-label', (t.textContent + (a.querySelector('.visually-hidden')?.textContent || '')).trim());
      const parts = [...t.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim()).map((n) => { const s = document.createElement('span'); s.textContent = n.textContent; n.replaceWith(s); return s; });
      if (reduced()) return;
      let busy = 0;
      const go = () => { const now = performance.now(); if (now - busy < 800) return; busy = now; parts.forEach((s, i) => setTimeout(() => scrambleIn(s, 500), i * 90)); };
      a.addEventListener('pointerenter', go); a.addEventListener('focus', go);
    });
  }

  // Футер проясняется по скроллу, как у pensatori: слова из размытия, строки сбоку на 1rem.
  function initFooter() {
    const row = document.querySelector('[data-foot]'); if (!row || reduced()) return;
    const parts = [...row.children];
    const upd = () => {
      // Полностью чёткий футер — у самого низа страницы.
      const rem = document.documentElement.scrollHeight - innerHeight - scrollY;
      // Фокус с клавиатуры в футере делает его чётким сразу.
      const p = row.contains(document.activeElement) ? 1 : clamp01(1 - rem / (innerHeight * 0.3));
      parts.forEach((el, i) => { const k = clamp01(p * 1.4 - i * 0.2); el.style.opacity = k; el.style.filter = k < 1 ? `blur(${(1 - k) * 10}px)` : ''; el.style.transform = k < 1 ? `translateX(${(1 - k)}rem)` : ''; });
    };
    onScroll.add(upd); upd();
    row.addEventListener('focusin', upd); row.addEventListener('focusout', () => setTimeout(upd));
  }

  fontsReady().then(() => {
    const t0 = performance.now();
    try { initAll(); } finally { const sp = window.PROTO.splash; sp.mark(0.8); requestAnimationFrame(() => {
      // Ошибка одного объекта не держит сплэш до сторожа.
      OBJS.forEach((o) => { try { o.warm(); } catch (err) { console.warn('прогрев', err); } });
      requestAnimationFrame(() => sp.mark(1));
    }); }
    perf.reveal = performance.now() - t0;
  });
  function initAll() {
    initTitles(); initScrubWords(); initReveal();
    initMark(); initScenes(); initEducation(); initCourses(); initProjects(); initPlans(); initContacts(); initFooter();
    initTears(); initSmoothScroll(); headerTheme();
    window.__blocks = { tears, perf };
  }
  // The React application mounts only the KBTU scene. Override the legacy
  // page bootstrap after its declarations have been evaluated so no unrelated
  // prototype interactions attach to the document.
  initAll = () => {
    const host = document.querySelector('[data-kbtu-model]');
    if (!host || !window.KBTU) return;
    const object = createGlyphObject(host, {
      name: 'kbtu', build: OBJECTS.kbtu, yaw: 9, pitch: 5, depth: 0.14,
      cell: 8, sideRed: false, glowK: 0.04,
    });
    assembleOnEnter(object);
    object.warm();
    const stage = host.closest('.uni-stage');
    const field = stage && stage.querySelector('.uni-field');
    if (field) createFieldLayer(field, { strength: 0.6, pointerEl: stage });
  };
})();
