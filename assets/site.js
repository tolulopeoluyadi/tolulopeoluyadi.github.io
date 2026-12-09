/* Shared behaviour for every room of the Dream House:
   contact dialog, the "back to the house" pill, visited rooms,
   scroll reveals, count-ups, copy-to-clipboard and the toast. */
(() => {
  const root = document.documentElement;
  root.classList.add('js');
  const script = document.currentScript;
  const BASE = script ? script.src.replace(/assets\/site\.js(\?.*)?$/, '') : '/';
  const page = root.dataset.page || '';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const PAGES = ['about', 'procurehub', 'ai-routing', 'case-iq', 'janney-grants', 'voyager', 'take-phone', 'sipfinity'];
  const VISITED_KEY = 'dh-visited-v2';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ } },
  };
  const visited = () => { try { return JSON.parse(store.get(VISITED_KEY) || '[]'); } catch (e) { return []; } };
  if (page && PAGES.includes(page)) {
    const v = new Set(visited()); v.add(page); store.set(VISITED_KEY, JSON.stringify([...v]));
  }
  window.DreamHouse = { BASE, PAGES, visited, store, toast, openContact };

  /* ── Toast ── */
  let toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'dh-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  /* ── Back to the house pill (every page but the house itself) ── */
  if (page && page !== 'home' && !root.hasAttribute('data-no-pill')) {
    const a = document.createElement('a');
    a.className = 'dh-pill';
    a.href = BASE;
    a.title = 'Back to the Dream House (Esc)';
    a.innerHTML = '<span class="dh-pill-face" aria-hidden="true"></span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span><span class="dh-pill-long">Back to the </span>Dream House</span>';
    a.addEventListener('click', () => { try { sessionStorage.setItem('dh-curtain', '#FFD3E6'); } catch (e) { /* ignore */ } });
    document.body.appendChild(a);
  }

  /* Links that open another room can tint the arrival curtain with that room's color */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[data-curtain]');
    if (a) { try { sessionStorage.setItem('dh-curtain', a.dataset.curtain); } catch (err) { /* ignore */ } }
  });

  /* ── Reveal on scroll + count-ups ── */
  const countUp = el => {
    const end = parseFloat(el.dataset.count);
    if (isNaN(end) || reduceMotion) { el.textContent = el.dataset.count; return; }
    const dec = (el.dataset.count.split('.')[1] || '').length;
    const t0 = performance.now(), dur = 1100;
    const step = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = (end * e).toFixed(dec);
      if (p < 1) requestAnimationFrame(step); else el.textContent = el.dataset.count;
    };
    requestAnimationFrame(step);
  };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      en.target.classList.add('is-in');
      $$('[data-count]', en.target).forEach(countUp);
      if (en.target.hasAttribute('data-count')) countUp(en.target);
      io.unobserve(en.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 }) : null;
  const watch = () => $$('[data-reveal]:not(.is-in), [data-count]:not([data-reveal] [data-count])').forEach(el => io ? io.observe(el) : el.classList.add('is-in'));
  watch();
  window.DreamHouse.watch = watch;

  /* ── Copy buttons ── */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const text = b.dataset.copy;
    const ok = () => toast(`Copied ${text}`);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => toast(text)); else toast(text);
  });

  /* ── Contact dialog ── */
  const CONTACT_EMAIL = 'oluyadit@gmail.com';
  // Free Web3Forms access key (web3forms.com). When empty, visitors send through their own email.
  const WEB3FORMS_KEY = '65e7b26e-2a31-4c4d-af3b-fcb263a452bf';
  let dlg, draft = null;
  function buildDialog() {
    dlg = document.createElement('dialog');
    dlg.className = 'dh-dlg';
    dlg.setAttribute('aria-labelledby', 'dhTitle');
    dlg.innerHTML = `
      <form class="dh-form" novalidate>
        <div class="dh-head">
          <div class="dh-face" role="img" aria-label="Photo of Tolulope"></div>
          <div><span class="dh-kicker">Ring the doorbell</span><h2 id="dhTitle">Send me a message</h2><p>Whether it&rsquo;s a role, a project, or a quick question, I&rsquo;d love to hear from you.</p></div>
          <button type="button" class="dh-x" data-close aria-label="Close">&times;</button>
        </div>
        <div class="dh-row">
          <label class="dh-field"><span>Your name</span><input name="name" type="text" required autocomplete="name"></label>
          <label class="dh-field"><span>Your email</span><input name="email" type="email" required autocomplete="email"></label>
        </div>
        <label class="dh-field"><span>What&rsquo;s this about?</span>
          <select name="topic"><option>A job opportunity</option><option>A project or collaboration</option><option>A coffee chat</option><option>Something else</option></select>
        </label>
        <label class="dh-field"><span>Message</span><textarea name="message" rows="5" required placeholder="Tell me a little about what you have in mind"></textarea></label>
        <input class="dh-hp" type="checkbox" name="botcheck" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="dh-err" role="alert" hidden></p>
        <div class="dh-actions">
          <button class="dh-btn primary" type="submit">Send message</button>
          <span class="dh-or">or email <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></span>
        </div>
      </form>
      <div class="dh-done" data-view="ready" hidden>
        <div class="dh-face" aria-hidden="true"></div>
        <h3>Almost there!</h3>
        <p data-ready-lead>Pick how you&rsquo;d like to send it. Your note is already filled in.</p>
        <div class="dh-actions">
          <a class="dh-btn primary" data-gmail href="#" target="_blank" rel="noopener">Send with Gmail</a>
          <a class="dh-btn" data-mailto href="#">Use my email app</a>
          <button class="dh-btn" type="button" data-copy-draft>Copy message</button>
        </div>
        <button class="dh-link" type="button" data-edit>&larr; Edit my message</button>
      </div>
      <div class="dh-done" data-view="done" hidden>
        <div class="dh-face" aria-hidden="true"></div>
        <h3>Message sent!</h3>
        <p>Thank you for reaching out. I&rsquo;ll get back to you soon.</p>
        <div class="dh-actions"><button class="dh-btn" type="button" data-close>Close</button></div>
      </div>`;
    document.body.appendChild(dlg);
    const form = $('form', dlg), f = form.elements, err = $('.dh-err', dlg), send = $('button[type=submit]', form);
    const views = { form, ready: $('[data-view=ready]', dlg), done: $('[data-view=done]', dlg) };
    const show = v => Object.entries(views).forEach(([k, el]) => { el.hidden = k !== v; });
    dlg._show = show;
    const bodyText = d => `${d.message}\n\n${d.name}\n${d.email}`;
    const showReady = (d, failed) => {
      draft = d;
      $('[data-ready-lead]', dlg).textContent = failed
        ? 'My message service didn’t answer, so let’s send it from your email instead. Your note is already filled in.'
        : 'Pick how you’d like to send it. Your note is already filled in.';
      $('[data-gmail]', dlg).href = `https://mail.google.com/mail/?view=cm&fs=1&to=${CONTACT_EMAIL}&su=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(bodyText(d))}`;
      $('[data-mailto]', dlg).href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(d.subject)}&body=${encodeURIComponent(bodyText(d))}`;
      show('ready');
      $('[data-gmail]', dlg).focus();
    };
    dlg.addEventListener('click', e => {
      if (e.target === dlg || e.target.closest('[data-close]')) closeContact();
      if (e.target.closest('[data-edit]')) { show('form'); f.namedItem('message').focus(); }
      if (e.target.closest('[data-copy-draft]') && draft) {
        const text = `To: ${CONTACT_EMAIL}\nSubject: ${draft.subject}\n\n${bodyText(draft)}`;
        const ok = () => toast(`Copied! Paste it into an email to ${CONTACT_EMAIL}`);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, () => toast(`Email ${CONTACT_EMAIL}`)); else toast(`Email ${CONTACT_EMAIL}`);
      }
    });
    ['name', 'email', 'message'].forEach(n => f.namedItem(n).addEventListener('input', e => { e.target.classList.remove('invalid'); err.hidden = true; }));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      err.hidden = true;
      const bad = ['name', 'email', 'message'].map(n => f.namedItem(n)).filter(el => !el.value.trim() || !el.checkValidity());
      bad.forEach(el => el.classList.add('invalid'));
      if (bad.length) {
        err.textContent = bad[0].name === 'email' && bad[0].value.trim()
          ? 'That email doesn’t look quite right. Could you check it so I can reply?'
          : 'Please add your name, your email, and a short message.';
        err.hidden = false;
        bad[0].focus();
        return;
      }
      if (f.namedItem('botcheck').checked) { show('done'); return; }
      const d = { name: f.namedItem('name').value.trim(), email: f.namedItem('email').value.trim(), topic: f.namedItem('topic').value, message: f.namedItem('message').value.trim() };
      d.subject = `Portfolio message from ${d.name}: ${d.topic}`;
      if (!WEB3FORMS_KEY) { showReady(d, false); return; }
      send.disabled = true; send.textContent = 'Sending…';
      try {
        const ctrl = 'AbortController' in window ? new AbortController() : null;
        const timer = ctrl && setTimeout(() => ctrl.abort(), 12000);
        const res = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          signal: ctrl ? ctrl.signal : undefined,
          body: JSON.stringify({ access_key: WEB3FORMS_KEY, subject: d.subject, from_name: 'Tolulope Oluyadi portfolio', replyto: d.email, name: d.name, email: d.email, topic: d.topic, message: d.message, page: location.pathname, botcheck: '' }),
        });
        if (timer) clearTimeout(timer);
        const out = await res.json().catch(() => ({}));
        if (!res.ok || out.success !== true) throw new Error(out.message || `HTTP ${res.status}`);
        form.reset();
        show('done');
        $('[data-view=done] button', dlg).focus();
      } catch (ex) {
        if (window.console) console.warn('Contact form:', ex && ex.message);
        showReady(d, true);
      } finally {
        send.disabled = false; send.textContent = 'Send message';
      }
    });
  }
  function openContact() {
    if (!dlg) buildDialog();
    dlg._show('form');
    $('.dh-err', dlg).hidden = true;
    if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', '');
    setTimeout(() => $('input[name=name]', dlg).focus(), 40);
  }
  function closeContact() {
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) dlg.close(); else dlg.removeAttribute('open');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-contact]');
    if (!b) return;
    e.preventDefault();
    openContact();
  });
  if (location.hash === '#contact-me') openContact();

  /* ── Esc steps back outside to the house ── */
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || page === 'home' || !page) return;
    if ((dlg && dlg.open) || document.querySelector('dialog[open]')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    location.href = BASE;
  });
})();
