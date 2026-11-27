(function () {
  'use strict';

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==================== 0. FIRST-VISIT LOADER ==================== */
  // 花が咲き終わる約3.0秒後に、花へ吸い込まれるように画面を開く（合計約3.5秒）
  const root = document.documentElement;
  const pageLoader = document.getElementById('page-loader');
  if (root.classList.contains('is-loading') && pageLoader) {
    try { sessionStorage.setItem('kahana-loaded', '1'); } catch (e) { /* noop */ }
    const wait = Math.max(0, 3000 - performance.now());
    setTimeout(() => {
      pageLoader.classList.add('is-leaving');
      // 画面が開き始めたらヒーローの花を咲かせ始める
      root.classList.remove('hero-hold');
      window.dispatchEvent(new Event('kahana:reveal'));
      setTimeout(() => {
        root.classList.remove('is-loading');
        pageLoader.remove();
      }, 560);
    }, wait);
  } else {
    root.classList.remove('is-loading', 'hero-hold');
    pageLoader?.remove();
  }

  /* ==================== 1. ACCESSIBLE MOBILE / TABLET DRAWER ==================== */
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('nav-toggle');
  const toggleLabel = document.getElementById('nav-toggle-label');
  const drawer = document.getElementById('mobile-drawer');
  const drawerClose = document.getElementById('drawer-close');
  const backdrop = document.getElementById('drawer-backdrop');

  let closeTimer = null;

  function openDrawer() {
    if (!drawer || !backdrop || !toggle) return;
    if (closeTimer) clearTimeout(closeTimer);

    drawer.hidden = false;
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'メニューを閉じる');
    if (toggleLabel) toggleLabel.textContent = '閉じる';

    requestAnimationFrame(() => {
      drawer.classList.add('is-open');
      backdrop.classList.add('is-visible');
      drawerClose?.focus();
    });
  }

  function closeDrawer(returnFocus = true) {
    if (!drawer || !backdrop || !toggle) return;
    drawer.classList.remove('is-open');
    backdrop.classList.remove('is-visible');
    document.body.style.overflow = '';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'メニューを開く');
    if (toggleLabel) toggleLabel.textContent = 'メニュー';

    closeTimer = setTimeout(() => {
      drawer.hidden = true;
      backdrop.hidden = true;
    }, 320);

    if (returnFocus) toggle.focus();
  }

  toggle?.addEventListener('click', () => {
    const isOpen = toggle.getAttribute('aria-expanded') === 'true';
    if (isOpen) closeDrawer();
    else openDrawer();
  });

  drawerClose?.addEventListener('click', () => closeDrawer());
  backdrop?.addEventListener('click', () => closeDrawer());

  window.addEventListener('resize', () => {
    if (window.innerWidth > 1080 && toggle?.getAttribute('aria-expanded') === 'true') {
      closeDrawer(false);
    }
  });

  /* ==================== 2. HEADER SCROLL ELEVATION ==================== */
  function updateHeaderState() {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 18);
  }
  window.addEventListener('scroll', updateHeaderState, { passive: true });
  updateHeaderState();

  /* ==================== 3. GENTLE SCROLL REVEAL ==================== */
  const revealItems = document.querySelectorAll('.reveal');
  if (prefersReduced || !('IntersectionObserver' in window)) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );
    revealItems.forEach((el) => observer.observe(el));
  }

  /* ==================== 4. FALLING PETALS (TOP HERO) ==================== */
  // 桜型の花びらが、風にゆられて裏返りながら舞い落ちる。奥行き（z）で大きさ・速さ・濃さを変える。
  const floralCanvas = document.getElementById('floral-canvas');
  const floralStage = document.getElementById('hero-floral');
  const floralSvg = floralStage?.querySelector('.floral-svg');

  if (floralCanvas && floralStage && !prefersReduced) {
    const ctx = floralCanvas.getContext('2d');
    const palettes = [
      ['#f7c6d3', '#e690aa'], // 桜
      ['#fbd9e2', '#eda7bb'], // 淡い桜
      ['#fde1c8', '#f0a873'], // アプリコット
      ['#fff4f6', '#f2bccb']  // 白に近い桜
    ];

    let w = 0;
    let h = 0;
    const petals = [];
    const motes = [];

    function resizeCanvas() {
      const rect = floralStage.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width || 440;
      h = rect.height || 530;
      floralCanvas.width = w * dpr;
      floralCanvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    function makePetal(initial) {
      const z = 0.45 + Math.random() * 0.55;
      // 一部は中央の花のあたりから「散る」
      const fromFlower = !initial && Math.random() < 0.35;
      return {
        x: fromFlower ? w * (0.42 + Math.random() * 0.16) : Math.random() * w,
        y: initial ? Math.random() * h : fromFlower ? h * (0.36 + Math.random() * 0.06) : -20,
        z,
        size: 4 + z * 6.5,
        vy: 0.22 + z * 0.42,
        drift: (Math.random() - 0.5) * 0.25,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.02,
        flip: Math.random() * Math.PI * 2,
        flipSpeed: 0.02 + Math.random() * 0.035,
        phase: Math.random() * Math.PI * 2,
        palette: palettes[Math.floor(Math.random() * palettes.length)]
      };
    }

    const PETAL_COUNT = w < 380 ? 12 : 16;
    for (let i = 0; i < PETAL_COUNT; i++) petals.push(makePetal(true));
    for (let i = 0; i < 9; i++) {
      motes.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.8 + Math.random() * 1.6,
        vy: 0.08 + Math.random() * 0.14,
        phase: Math.random() * Math.PI * 2
      });
    }

    function petalPath(s) {
      ctx.beginPath();
      ctx.moveTo(0, s);
      ctx.bezierCurveTo(-s * 0.95, s * 0.25, -s * 0.7, -s * 0.85, -s * 0.18, -s);
      ctx.lineTo(0, -s * 0.76);
      ctx.lineTo(s * 0.18, -s);
      ctx.bezierCurveTo(s * 0.7, -s * 0.85, s * 0.95, s * 0.25, 0, s);
      ctx.closePath();
    }

    let isStageVisible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        isStageVisible = entries[0].isIntersecting;
      }, { threshold: 0.02 }).observe(floralStage);
    }

    let start = performance.now();
    // ローディング演出がある場合は、画面が開いた時点から花びらの登場を数える
    window.addEventListener('kahana:reveal', () => { start = performance.now(); });

    function frame(now) {
      requestAnimationFrame(frame);
      if (!isStageVisible || document.hidden) return;

      const t = now - start;
      // 花が咲き終わるころに、ふわっと花びらが現れる
      const intro = Math.min(1, Math.max(0, (t - 1800) / 1800));
      // ゆるやかに強弱のある風
      const wind = Math.sin(t * 0.00031) * 0.35 + Math.sin(t * 0.00117 + 1.3) * 0.18;

      ctx.clearRect(0, 0, w, h);

      // 光の粒（ゆっくり上へ）
      for (const m of motes) {
        m.y -= m.vy;
        m.x += Math.sin(t * 0.0006 + m.phase) * 0.15;
        if (m.y < -6) { m.y = h + 6; m.x = Math.random() * w; }
        const a = (0.35 + 0.35 * Math.sin(t * 0.0015 + m.phase)) * intro;
        ctx.globalAlpha = a;
        ctx.fillStyle = '#fffaf0';
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.y += p.vy;
        p.x += p.drift + wind * p.z + Math.sin(t * 0.0012 + p.phase) * 0.35 * p.z;
        p.angle += p.spin + wind * 0.004;
        p.flip += p.flipSpeed;

        if (p.y > h + 24 || p.x < -30 || p.x > w + 30) {
          petals[i] = makePetal(false);
          continue;
        }

        const flipScale = Math.cos(p.flip);
        // 裏返る瞬間は少し暗く、正面を向くと明るく
        const shade = 0.55 + 0.45 * Math.abs(flipScale);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.scale(1, Math.max(0.12, Math.abs(flipScale)));
        ctx.globalAlpha = (0.45 + p.z * 0.5) * shade * intro;

        const g = ctx.createLinearGradient(0, p.size, 0, -p.size);
        g.addColorStop(0, p.palette[1]);
        g.addColorStop(1, p.palette[0]);
        ctx.fillStyle = g;
        petalPath(p.size);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(frame);

    // ポインタに合わせて、花（奥）と花びら（手前）を少しだけずらす
    if (floralSvg && window.matchMedia('(hover: hover)').matches) {
      floralStage.addEventListener('pointermove', (e) => {
        const rect = floralStage.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        floralSvg.style.transform = `translate3d(${nx * 6}px, ${ny * 4}px, 0)`;
        floralCanvas.style.transform = `translate3d(${nx * -10}px, ${ny * -6}px, 0)`;
      });
      floralStage.addEventListener('pointerleave', () => {
        floralSvg.style.transform = '';
        floralCanvas.style.transform = '';
      });
    }
  }

  /* ==================== 5. LOCAL LINE CONSULTATION MODAL (Prevents External Redirects) ==================== */
  const LINE_INFO = {
    homecare: {
      badge: '訪問看護ステーションkahana',
      badgeClass: 'badge--primary',
      title: '訪問看護のLINE相談のご案内',
      lead: '0〜18歳のお子さんの不登校・発達特性・登校への不安、保護者さまの心のつらさについて、まずはLINE感覚でお気軽にご相談いただけます。',
      steps: [
        '1. 今気になっていることやお子さんのご様子を簡単にお知らせください',
        '2. 担当スタッフが内容を確認し、丁寧にお返事いたします',
        '3. 訪問看護と整体院のどちらが合いそうかも一緒に整理できます'
      ],
      telLabel: '070-1498-9871',
      telHref: 'tel:07014989871',
      hours: '受付時間：平日 8:30〜17:30（土日祝休）'
    },
    seitai: {
      badge: '整体院kahana',
      badgeClass: 'badge--secondary',
      title: '整体院のLINE相談・ご予約案内',
      lead: '妊活・マタニティ・産後ケア・赤ちゃんの体の使い方や発達の違和感をご相談いただけます。現在は枠を縮小して受付しております。',
      steps: [
        '1. ご相談内容（妊活／産前産後／赤ちゃんなど）をお知らせください',
        '2. 空き状況を確認のうえ、ご希望に合う日程をご案内いたします',
        '3. 受診が難しいお子さまの最初の相談先としてもご利用いただけます'
      ],
      telLabel: '090-5377-1479',
      telHref: 'tel:09053771479',
      hours: '不定休・完全予約制（まずはお気軽にお問い合わせください）'
    }
  };

  function ensureLineModal() {
    let backdropEl = document.getElementById('line-modal-backdrop');
    if (backdropEl) return backdropEl;

    backdropEl = document.createElement('div');
    backdropEl.id = 'line-modal-backdrop';
    backdropEl.className = 'line-modal-backdrop';
    backdropEl.hidden = true;
    backdropEl.setAttribute('role', 'dialog');
    backdropEl.setAttribute('aria-modal', 'true');
    backdropEl.setAttribute('aria-labelledby', 'line-modal-title');
    backdropEl.innerHTML = `
      <div class="line-modal">
        <button type="button" class="line-modal__close" id="line-modal-close" aria-label="閉じる">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
        <span class="badge" id="line-modal-badge"></span>
        <h3 id="line-modal-title"></h3>
        <p class="line-modal__lead" id="line-modal-lead"></p>
        <ul class="line-modal__steps" id="line-modal-steps"></ul>
        <div class="line-modal__actions">
          <a class="button button--primary button--full" href="contact.html#contact-form" id="line-modal-contact">お問い合わせフォームから相談する</a>
          <a class="tel-link" id="line-modal-tel" href="#"></a>
        </div>
        <p class="line-modal__note" id="line-modal-note"></p>
      </div>
    `;
    document.body.appendChild(backdropEl);

    backdropEl.addEventListener('click', (e) => {
      if (e.target === backdropEl || e.target.closest('#line-modal-close')) {
        closeLineModal();
      }
    });
    return backdropEl;
  }

  function openLineModal(type) {
    const info = LINE_INFO[type] || LINE_INFO.homecare;
    const modalBackdrop = ensureLineModal();

    const badgeEl = modalBackdrop.querySelector('#line-modal-badge');
    badgeEl.className = `badge ${info.badgeClass}`;
    badgeEl.textContent = info.badge;

    modalBackdrop.querySelector('#line-modal-title').textContent = info.title;
    modalBackdrop.querySelector('#line-modal-lead').textContent = info.lead;
    modalBackdrop.querySelector('#line-modal-steps').innerHTML = info.steps.map((s) => `<li>${s}</li>`).join('');

    const telEl = modalBackdrop.querySelector('#line-modal-tel');
    telEl.href = info.telHref;
    telEl.className = type === 'seitai' ? 'tel-link tel-link--secondary' : 'tel-link';
    telEl.textContent = `お電話：${info.telLabel}`;

    const contactBtn = modalBackdrop.querySelector('#line-modal-contact');
    contactBtn.className = type === 'seitai' ? 'button button--secondary button--full' : 'button button--primary button--full';

    modalBackdrop.querySelector('#line-modal-note').textContent =
      `${info.hours} ※プレビュー版のため外部LINEサイトへは遷移せず、サイト内で完結してご案内しています。`;

    if (toggle?.getAttribute('aria-expanded') === 'true') {
      closeDrawer(false);
    }

    modalBackdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    modalBackdrop.querySelector('#line-modal-close')?.focus();
  }

  function closeLineModal() {
    const modalBackdrop = document.getElementById('line-modal-backdrop');
    if (modalBackdrop && !modalBackdrop.hidden) {
      modalBackdrop.hidden = true;
      document.body.style.overflow = '';
    }
  }

  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-line-modal]');
    if (!trigger) return;
    e.preventDefault();
    openLineModal(trigger.dataset.lineModal);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (toggle?.getAttribute('aria-expanded') === 'true') closeDrawer();
      closeLineModal();
    }
  });

  /* ==================== 6. FILTER TABS (VOICE & FAQ PAGES) ==================== */
  document.querySelectorAll('[data-filter-group]').forEach((group) => {
    const targetSelector = group.dataset.filterGroup;
    const tabs = group.querySelectorAll('.filter-tab');
    const items = document.querySelectorAll(targetSelector);

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const val = tab.dataset.filter;
        tabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-pressed', String(active));
        });
        items.forEach((item) => {
          const cats = (item.dataset.category || '').split(' ');
          item.hidden = val !== 'all' && !cats.includes(val);
        });
      });
    });
  });

  /* ==================== 7. CONTACT FORM DEMO VALIDATION ==================== */
  const contactForm = document.getElementById('kahana-contact-form');
  if (contactForm) {
    const feedback = document.getElementById('contact-form-feedback');
    contactForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = contactForm.name.value.trim();
      const topic = contactForm.topic.value;
      const email = contactForm.email.value.trim();
      const message = contactForm.message.value.trim();

      if (!name || !topic || !email || !email.includes('@') || !message) {
        if (feedback) {
          feedback.className = 'form-feedback form-feedback--error';
          feedback.textContent = 'お名前・ご相談内容の種類・正しいメールアドレス・ご相談内容をご入力ください。';
          feedback.hidden = false;
        }
        return;
      }

      if (feedback) {
        feedback.className = 'form-feedback form-feedback--success';
        feedback.textContent = `${name} さま、ご相談内容（「${topic}」）を受け付けました（ローカルプレビュー確認完了）。実際のご連絡はお電話またはLINE窓口より承ります。`;
        feedback.hidden = false;
      }
      contactForm.reset();
    });
  }
})();
