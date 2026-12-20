// Help center: client-side search over help-index.json + article feedback.
(function () {
  var AR = document.documentElement.lang === 'ar';
  var form = document.querySelector('[data-help-search]');
  if (form) {
    var input = form.querySelector('input'), box = document.querySelector('[data-help-results]'), idx = null;
    fetch('/help-index.json').then(function (r) { return r.json(); }).then(function (d) { idx = d; }).catch(function () {});
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    input.addEventListener('input', function () {
      var q = input.value.trim().toLowerCase();
      if (!idx || q.length < 2) { box.innerHTML = ''; return; }
      var hits = idx.filter(function (a) {
        return (a.title_en + ' ' + a.title_ar + ' ' + a.text_en + ' ' + a.text_ar).toLowerCase().indexOf(q) !== -1;
      });
      box.innerHTML = hits.length
        ? '<div class="cards3">' + hits.map(function (a) {
            return '<div><b><a href="' + (AR ? a.url_ar : a.url_en) + '">' + (AR ? a.title_ar : a.title_en) + '</a></b><span>' + (AR ? a.cat_ar : a.cat_en) + '</span></div>';
          }).join('') + '</div>'
        : '<p class="lead">' + (AR ? 'لا نتائج. جرّب كلمة أخرى.' : 'No results. Try another word.') + '</p>';
    });
  }
  var fb = document.querySelector('[data-help-feedback]');
  if (fb) {
    var msg = fb.querySelector('.msg');
    fb.querySelectorAll('[data-helpful]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        try {
          var token = window.ED && window.ED.turnstileToken ? await window.ED.turnstileToken(fb) : '';
          var r = await fetch('/api/help/feedback', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin',
            body: JSON.stringify({ article: fb.dataset.article, lang: AR ? 'ar' : 'en', helpful: btn.dataset.helpful === '1', turnstileToken: token })
          });
          msg.textContent = r.ok ? (AR ? 'شكرًا لملاحظتك.' : 'Thanks for your feedback.') : (AR ? 'حدث خطأ. حاول مرة أخرى.' : 'Something went wrong. Please try again.');
        } catch (e) { msg.textContent = AR ? 'حدث خطأ. حاول مرة أخرى.' : 'Something went wrong. Please try again.'; }
      });
    });
  }
})();
