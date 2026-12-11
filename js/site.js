// Shared page behavior for getshobo.com. Every block checks its elements exist,
// so the same file runs on the home page and on every sub-page.
document.documentElement.classList.add('js');
(() => {
  const $ = id => document.getElementById(id);
  const hero = document.querySelector('.hero');
  if (hero) requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add('ready')));
  const els = document.querySelectorAll('.rise');
  if (!('IntersectionObserver' in window)) els.forEach(e => e.classList.add('in'));
  else {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    els.forEach(e => io.observe(e));
  }

  // Empty-bed calculator
  const beds = $('beds'), rent = $('rent');
  if (beds && rent) {
    const money = n => '$' + Math.round(n).toLocaleString('en-US');
    const calc = () => {
      const b = +beds.value, r = +rent.value, lost = b * r * 12, days = Math.ceil(99 / (r / 30));
      $('bedsOut').textContent = b;
      $('rentOut').textContent = money(r);
      $('lost').textContent = money(lost);
      $('payback').innerHTML = 'One filled bed covers SHOBO in <b>' + days + ' day' + (days === 1 ? '' : 's') + '</b>.';
    };
    beds.addEventListener('input', calc); rent.addEventListener('input', calc); calc();
  }

  // Live tour
  if ($('tourData')) {
    const T = JSON.parse($('tourData').textContent);
    const tabsEl = [...document.querySelectorAll('.tabs button')];
    const img = $('tImg'), check = document.querySelector('#tList .i').outerHTML;
    let cur = 0;
    const show = i => {
      cur = (i + T.length) % T.length; const d0 = T[cur]; const small = matchMedia('(max-width: 640px)').matches;
      const d = small ? { ...d0, img: d0.m, w: d0.m === d0.img ? d0.w : 1000, h: d0.m === d0.img ? d0.h : 1100 } : d0;
      tabsEl.forEach((b, j) => b.setAttribute('aria-selected', j === cur));
      $('panel-tour').setAttribute('aria-labelledby', tabsEl[cur].id);
      $('tStep').textContent = (cur + 1) + ' of ' + T.length;
      $('tTitle').textContent = d.t;
      $('tList').innerHTML = d.b.map(x => '<li>' + check + '<span>' + x + '</span></li>').join('');
      img.classList.add('fade');
      $('tLink').href = d.img;
      const n = new Image(); n.onload = () => { img.src = d.img; img.width = d.w; img.height = d.h; img.alt = d.alt; img.classList.remove('fade'); }; n.src = d.img;
    };
    tabsEl.forEach((b, j) => b.addEventListener('click', () => show(j)));
    if (matchMedia('(max-width: 640px)').matches) show(0);
    document.querySelector('.tabs').addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { show(cur + (e.key === 'ArrowRight' ? 1 : -1)); tabsEl[cur].focus(); } });
    $('tNext').addEventListener('click', () => show(cur + 1));
    $('tPrev').addEventListener('click', () => show(cur - 1));
  }

  // Free ZIP lookup
  const lf = $('lookForm');
  if (lf) {
    const lmsg = $('lookMsg'), lres = $('lookRes');
    const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const title = t => String(t).toLowerCase().replace(/\b([a-z])/g, m => m.toUpperCase());
    lf.addEventListener('submit', async e => {
      e.preventDefault();
      const zip = lf.elements.zip.value.replace(/\D/g, '');
      lmsg.classList.remove('err');
      if (zip.length !== 5) { lmsg.textContent = 'Enter a 5-digit ZIP code.'; lmsg.classList.add('err'); return; }
      const btn = lf.querySelector('button'); btn.disabled = true;
      lmsg.textContent = 'Counting referral sources near ' + zip + '...';
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 75000);
        const res = await fetch('https://noni-pathways.onrender.com/api/public/nearby?zip=' + zip, { signal: ctl.signal }); clearTimeout(t);
        const d = await res.json().catch(() => ({ ok: false }));
        if (!d.ok) throw new Error(d.error || 'The lookup is not available right now.');
        const max = Math.max(1, ...d.groups.map(g => g.count));
        $('lTotal').textContent = d.total.toLocaleString('en-US');
        $('lPlace').textContent = (d.city ? d.city + ', ' + d.state + ' ' : '') + d.zip;
        $('lGroups').innerHTML = d.groups.map(g => '<li><span>' + esc(g.name) + '</span><b>' + g.count + '</b><span class="bar"><i style="width:' + Math.round(g.count / max * 100) + '%"></i></span></li>').join('');
        $('lEx').innerHTML = d.examples.map(x => '<li>' + esc(title(x.name)) + (x.city ? ', ' + esc(title(x.city)) : '') + '</li>').join('') || '<li>Places appear once you sign up.</li>';
        lres.hidden = false;
        lmsg.textContent = d.total ? 'SHOBO can add every one of these to your contacts and mail them.' : 'We found few listings for this ZIP. Try a nearby city ZIP code.';
      } catch (err) {
        lmsg.textContent = err.name === 'AbortError' ? 'That took too long. Please try again.' : (err.message === 'Failed to fetch' ? 'The lookup is not available right now. Please try again soon.' : err.message);
        lmsg.classList.add('err');
      } finally { btn.disabled = false; }
    });
  }

  // Demo video
  const vd = $('vDlg'), vid = $('vid');
  if (vd && vid) {
    const vClose = () => { vid.pause(); vd.close(); };
    document.querySelectorAll('#vOpen,[data-video]').forEach(b => b.addEventListener('click', () => { vd.showModal(); vid.play().catch(() => {}); }));
    $('vClose').addEventListener('click', vClose);
    vd.addEventListener('click', e => { if (e.target === vd) vClose(); });
    vd.addEventListener('close', () => vid.pause());
  }

  // Help bubble
  const hb = $('hbtn'), hp = $('hpanel');
  if (hb && hp) {
    const setHelp = o => { hp.hidden = !o; hb.setAttribute('aria-expanded', o); };
    hb.addEventListener('click', () => setHelp(hp.hidden));
    hp.addEventListener('click', e => { if (e.target.closest('a')) setHelp(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !hp.hidden) { setHelp(false); hb.focus(); } });
  }

  // Mobile menu
  const nav = $('nav'), btn = $('menuBtn');
  if (nav && btn) {
    btn.addEventListener('click', () => { const o = nav.classList.toggle('open'); btn.setAttribute('aria-expanded', o); });
    $('navlinks').addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', false); } });
  }

  // In-page links land exactly on their section, even while pictures above it load.
  const offset = () => (nav?.offsetHeight || 72) + 12;
  const land = (el, smooth) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - offset(), behavior: smooth ? 'smooth' : 'instant' });
  let userMoved = false; ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, () => { userMoved = true; }, { passive: true }));
  const settle = el => { userMoved = false; [500, 1000, 1700, 2600].forEach(ms => setTimeout(() => { if (!userMoved && Math.abs(el.getBoundingClientRect().top - offset()) > 6) land(el, false); }, ms)); };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a || a.getAttribute('href').length < 2) return;
    const el = $(a.getAttribute('href').slice(1)); if (!el) return;
    e.preventDefault(); history.pushState(null, '', a.getAttribute('href')); land(el, true); settle(el);
  });
  if (location.hash.length > 1) { const el = $(location.hash.slice(1)); if (el) addEventListener('load', () => { land(el, false); settle(el); }); }

  document.querySelectorAll('.yr').forEach(e => { e.textContent = new Date().getFullYear(); });
})();
