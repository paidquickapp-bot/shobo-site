/* SHOBO source tracking.
   Remembers where a visitor first came from and where they came from last
   (ad tags, link tags or the referring site), sends sign-ups, checkouts and
   demo bookings to Google Analytics as events, and passes the source on to
   Stripe checkout links. Stored only in this browser. */
(function () {
  var KEY = 'shobo_src';
  var TAGS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid'];
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} }
  function ev(name, params) { if (typeof gtag === 'function') gtag('event', name, params || {}); }

  function once(k) { try { if (sessionStorage.getItem(k)) return false; sessionStorage.setItem(k, 1); } catch (e) {} return true; }

  // 1. Work out this visit's source
  var q = new URLSearchParams(location.search), hit = {}, any = false;
  TAGS.forEach(function (t) { var v = q.get(t); if (v) { hit[t] = v.slice(0, 100); any = true; } });
  if (!any) {
    var ref = document.referrer, host = '';
    try { host = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (host && host !== location.hostname.replace(/^www\./, '')) {
      hit.utm_source = host;
      hit.utm_medium = /google|bing|duckduckgo|yahoo/.test(host) ? 'organic' : 'referral';
      any = true;
    }
  }
  var s = load();
  if (any) {
    hit.page = location.pathname; hit.at = new Date().toISOString().slice(0, 10);
    if (!s.first) s.first = hit;
    s.last = hit;
    save(s);
  } else if (!s.first) {
    s.first = s.last = { utm_source: '(direct)', utm_medium: '(none)', page: location.pathname, at: new Date().toISOString().slice(0, 10) };
    save(s);
  }
  window.shoboSource = s;
  var src = s.last || s.first || {};
  var p = { lead_source: src.utm_source || '(direct)', lead_medium: src.utm_medium || '(none)', lead_campaign: src.utm_campaign || '', first_source: (s.first && s.first.utm_source) || '(direct)' };

  // 2. Stripe links: carry the source into checkout, and count the click
  function tagStripe(a) {
    try {
      var u = new URL(a.href);
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'].forEach(function (t) { if (src[t]) u.searchParams.set(t, src[t]); });
      a.href = u.toString();
    } catch (e) {}
  }
  document.querySelectorAll('a[href*="buy.stripe.com"]').forEach(tagStripe);

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    if (a.href.indexOf('buy.stripe.com') > -1) ev('begin_checkout', Object.assign({ currency: 'USD', value: 149 }, p));
    else if (a.href.indexOf('calendar.google.com') > -1) ev('schedule_demo', p);
  }, true);

  // 3. Sender forms: count a sign-up once the form shows its thank-you
  function watchForm(host) {
    var root = host.shadowRoot; if (!root || host.__watched) return; host.__watched = true;
    var armed = false, fired = false, timer;
    function emailGone() { var i = root.querySelector('input[type=email]'); return !i || i.offsetParent === null; }
    function done() {
      if (fired || !armed || !emailGone()) return;
      fired = true;
      var name = /\/start\//.test(location.pathname) ? 'sign_up' : /\/welcome\//.test(location.pathname) ? 'checklist_signup' : 'generate_lead';
      if (name === 'generate_lead' && !once('ev_lead')) return;
      ev(name, Object.assign({ method: 'sender_form' }, p));
      var em = root.querySelector('input[type=email]'), fn = root.querySelector('input[name=firstname]');
      try { window.dispatchEvent(new CustomEvent('shobo:signup', { detail: { form: name, email: host.__email || (em ? em.value : ''), first: host.__first || (fn ? fn.value : ''), fields: host.__fields || {} } })); } catch (e) {}
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button, input[type=submit], a.sender-block-button, .sender-block-button');
      if (!b || /×/.test(b.textContent)) return;
      var i = root.querySelector('input[type=email]');
      if (i && /.+@.+\..+/.test(i.value)) { var f0 = root.querySelector('input[name=firstname]'); host.__email = i.value; host.__first = f0 ? f0.value : ''; host.__fields = {}; root.querySelectorAll('input[name]').forEach(function (x) { if (x.type !== 'checkbox') host.__fields[x.name] = x.value; }); armed = true; clearTimeout(timer); timer = setTimeout(function () { armed = false; }, 15000); }
    }, true);
    // If Sender's form fails (for example "Not found" while Sender reviews the account), the trial
    // still goes to the setup robot so nobody is lost.
    function failed() {
      if (fired || !armed || emailGone()) return;
      var t = root.textContent || '';
      if (!/not found|something went wrong|try again later|error/i.test(t)) return;
      if (!/\/start\//.test(location.pathname)) return;
      fired = true;
      ev('sign_up', Object.assign({ method: 'robot_fallback' }, p));
      try { window.dispatchEvent(new CustomEvent('shobo:signup', { detail: { form: 'sign_up', email: host.__email || '', first: host.__first || '', fields: host.__fields || {}, fallback: true } })); } catch (e) {}
    }
    new MutationObserver(function () { done(); setTimeout(failed, 300); }).observe(root, { childList: true, subtree: true, attributes: true, characterData: true });
  }
  var tries = 0, iv = setInterval(function () {
    document.querySelectorAll('.sender-form-v2').forEach(watchForm);
    if (++tries > 40) clearInterval(iv);
  }, 500);

  // 4. Page-level conversions
  if (/\/guide\/thanks/.test(location.pathname) && once('ev_lead')) ev('generate_lead', Object.assign({ method: 'guide_download' }, p));
  if (/\/welcome\//.test(location.pathname) && once('ev_purchase')) ev('purchase', Object.assign({ currency: 'USD', value: 149, transaction_id: 'w' + Date.now() }, p));
})();
