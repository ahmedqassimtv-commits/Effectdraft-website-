// Exchange (exchange.effectdraft.com): browse approved add-ons, search,
// submit for review. Buying is closed until the payment provider is settled:
// no prices, no checkout buttons, no invented listings. Data: /api/exchange/*.
(function () {
  'use strict';
  var AR = document.documentElement.lang === 'ar';
  var T = function (en, ar) { return AR ? ar : en; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) {
    return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
  var APP_NAMES = { all: T('All apps', 'كل التطبيقات') };
  (window.ED_APPS || []).forEach(function (a) { APP_NAMES[a.k] = a.n; });
  var CATS = { effects: T('Effect plugins', 'إضافات المؤثرات'), templates: T('Templates', 'القوالب'),
    presets: T('Presets', 'الإعدادات الجاهزة'), panels: T('HTML panels', 'لوحات HTML'),
    scripts: T('Scripts & automation', 'السكربتات والأتمتة'), assets: T('Assets', 'الأصول') };
  var api = function (path, opts) {
    return fetch(path, Object.assign({ credentials: 'same-origin' }, opts || {}))
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw Object.assign(new Error(j.error || 'failed'), { data: j, status: r.status }); return j; }); });
  };
  var post = function (path, data) { return api(path, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); };
  var errText = function (e) {
    if (e.message === 'banned_word') return T('That text contains a word that is not allowed here.',
      'يحتوي النص على كلمة غير مسموح بها هنا.');
    if (e.message === 'invalid_website') return T('The website must start with https://', 'يجب أن يبدأ الموقع بـ https://');
    if (e.message === 'unverified') return T('Verify your email first, then come back.', 'وثّق بريدك أولًا، ثم عد.');
    if (e.message === 'locked') return T('Too many submissions today. Try again tomorrow.',
      'تقديمات كثيرة اليوم. حاول غدًا.');
    return T('Something went wrong. Check the fields and try again.', 'حدث خطأ. تحقق من الحقول وحاول مرة أخرى.');
  };
  var card = function (x) {
    return '<div><b><a href="' + (AR ? '/ar' : '') + '/listing/?slug=' + encodeURIComponent(x.slug) + '">'
      + esc(x.name) + '</a></b><span>' + esc(x.tagline || x.description.slice(0, 120)) + '</span>'
      + '<span>' + esc(CATS[x.category] || x.category) + ' · ' + esc(APP_NAMES[x.app] || x.app)
      + ' · ' + esc(x.developer) + (x.version ? ' · v' + esc(x.version) : '') + '</span></div>';
  };

  // ---------- browse pages (home + categories) ----------
  var root = document.querySelector('[data-exchange]');
  if (root) {
    var category = root.dataset.category || '', q = '', app = '';
    var list = root.querySelector('[data-exchange-list]');
    var load = function () {
      var qs = '?category=' + encodeURIComponent(category) + '&app=' + encodeURIComponent(app)
        + '&q=' + encodeURIComponent(q);
      return api('/api/exchange/listings' + qs).then(function (d) {
        list.innerHTML = d.listings.length
          ? '<div class="cards3">' + d.listings.map(card).join('') + '</div>'
          : '<p class="lead">' + (q || app
              ? T('No approved add-ons match yet.', 'لا إضافات معتمدة تطابق بعد.')
              : T('No approved add-ons yet. The store opens with the first reviewed submissions — yours can be one of them.',
                  'لا إضافات معتمدة بعد. يفتح المتجر مع أول تقديمات تُراجع — ويمكن أن تكون إضافتك واحدة منها.')) + '</p>';
      }).catch(function () {
        list.innerHTML = '<p class="lead">' + T('Add-ons could not be loaded. Please refresh.',
          'تعذّر تحميل الإضافات. حدّث الصفحة من فضلك.') + '</p>';
      });
    };
    var form = root.querySelector('[data-exchange-search]');
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.querySelector('input').addEventListener('input', function (e) { q = e.target.value.trim(); load(); });
    root.querySelector('#exApp').addEventListener('change', function (e) { app = e.target.value; load(); });
    load();
    // Signed-in extras: my submissions + owner review queue.
    api('/api/forum/me').then(function (d) {
      var me = d.user; if (!me) return;
      api('/api/exchange/mine').then(function (m) {
        if (!m.listings.length) return;
        root.querySelector('[data-exchange-mine]').innerHTML =
          '<article class="ac-card" style="margin-top:48px"><h2>' + T('Your submissions', 'تقديماتك') + '</h2>'
          + m.listings.map(function (x) {
              return '<div class="ac-row"><span class="ac-v"><b>' + esc(x.name) + '</b> · '
                + esc(CATS[x.category] || x.category) + '</span><span class="ac-pill">' + esc(x.status) + '</span></div>';
            }).join('') + '</article>';
      }).catch(function () {});
      if (me.moderator) api('/api/exchange/pending').then(function (m) {
        var box = root.querySelector('[data-exchange-review]');
        box.innerHTML = '<article class="ac-card" style="margin-top:48px"><h2>'
          + T('Review queue (owner)', 'قائمة المراجعة (المالك)') + '</h2>'
          + (m.listings.length ? m.listings.map(function (x) {
              return '<div class="ac-row"><span class="ac-v"><b>' + esc(x.name) + '</b> · '
                + esc(x.developer) + ' (' + esc(x.developerEmail) + ')<br><span class="ac-note">'
                + esc(x.description.slice(0, 200)) + '</span></span><span class="ac-pill">' + esc(x.status) + '</span>'
                + '<span class="ac-actions">'
                + '<button type="button" class="btn ghost sm" data-review="approve:' + esc(x.slug) + '">' + T('Approve', 'اعتماد') + '</button>'
                + '<button type="button" class="btn ghost sm" data-review="reject:' + esc(x.slug) + '">' + T('Reject', 'رفض') + '</button>'
                + '<button type="button" class="btn ghost sm" data-review="hide:' + esc(x.slug) + '">' + T('Hide', 'إخفاء') + '</button>'
                + '</span></div>';
            }).join('') : '<p class="ac-note">' + T('Nothing to review.', 'لا شيء للمراجعة.') + '</p>')
          + '</article>';
        box.querySelectorAll('[data-review]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var p = btn.dataset.review.split(':');
            post('/api/exchange/moderate', { action: p[0], slug: p[1] })
              .then(function () { location.reload(); })
              .catch(function (e) { window.EDUI.ask({ title: errText(e), note: true }); });
          });
        });
      }).catch(function () {});
    }).catch(function () {});
  }

  // ---------- listing page ----------
  var listingBox = document.querySelector('[data-exchange-listing]');
  if (listingBox) {
    var slug = new URLSearchParams(location.search).get('slug') || '';
    document.querySelectorAll('a[href$="/listing/"],a[href$="/ar/listing/"]').forEach(function (a) {
      if (slug) a.href = a.getAttribute('href') + '?slug=' + encodeURIComponent(slug);
    });
    api('/api/exchange/listing?slug=' + encodeURIComponent(slug)).then(function (d) {
      var x = d.listing;
      document.title = x.name + ' — EffectDraft Exchange';
      listingBox.innerHTML = '<article class="ac-card"><p class="ac-note">'
        + esc(CATS[x.category] || x.category) + ' · ' + esc(APP_NAMES[x.app] || x.app)
        + (x.version ? ' · v' + esc(x.version) : '') + '</p>'
        + '<h2>' + esc(x.name) + '</h2>'
        + (x.tagline ? '<p><b>' + esc(x.tagline) + '</b></p>' : '')
        + '<p>' + esc(x.description).replace(/\n/g, '<br>') + '</p>'
        + '<div class="ac-row"><span class="ac-k">' + T('Developer', 'المطوّر') + '</span><span class="ac-v">'
        + esc(x.developer) + '</span></div>'
        + (x.website ? '<div class="ac-row"><span class="ac-k">' + T('Website', 'الموقع')
            + '</span><span class="ac-v"><a href="' + esc(x.website) + '" rel="nofollow noopener" target="_blank" dir="ltr">'
            + esc(x.website) + '</a></span></div>' : '')
        + '<p class="ac-note"><b>' + T('Buying opens later.', 'الشراء يفتح لاحقًا.') + '</b> '
        + T('Checkout opens after the payment provider is settled, so there is no price and nothing to buy yet.',
            'يفتح الدفع بعد حسم مزود الدفع، فلا سعر ولا شيء يُشترى بعد.') + '</p></article>';
    }).catch(function (e) {
      listingBox.innerHTML = '<p class="lead">' + (e.status === 404
        ? T('This add-on does not exist, or it has not been approved yet.',
            'هذه الإضافة غير موجودة، أو لم تُعتمد بعد.')
        : T('The add-on could not be loaded. Please refresh.', 'تعذّر تحميل الإضافة. حدّث الصفحة من فضلك.')) + '</p>';
    });
  }

  // ---------- submit page ----------
  var submitForm = document.querySelector('[data-exchange-submit-form]');
  if (submitForm) {
    var signinP = document.querySelector('[data-exchange-signin]');
    api('/api/forum/me').then(function (d) {
      if (d.user && d.user.verified) { submitForm.hidden = false; signinP.hidden = true; }
      else if (d.user) signinP.innerHTML = '<a class="btn" href="https://account.effectdraft.com'
        + (AR ? '/ar' : '') + '/verify/">' + T('Verify your email to submit', 'وثّق بريدك لتقدّم') + '</a>';
    }).catch(function () {});
    submitForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = submitForm.querySelector('.msg'); msg.textContent = '';
      post('/api/exchange/submit', { name: submitForm.name.value, tagline: submitForm.tagline.value,
        category: submitForm.category.value, app: submitForm.app.value, version: submitForm.version.value,
        website: submitForm.website.value, description: submitForm.description.value })
        .then(function () {
          msg.textContent = T('Submitted for review. It appears in the store only after approval. Buying opens later.',
            'تم التقديم للمراجعة. يظهر في المتجر بعد الاعتماد فقط. الشراء يفتح لاحقًا.');
          submitForm.reset();
        })
        .catch(function (err) { msg.textContent = errText(err); msg.classList.add('bad'); });
    });
  }
})();
