// Status page: real checks from GET /api/status, refreshed every minute.
(function () {
  var AR = document.documentElement.lang === 'ar';
  var labels = {
    up: AR ? 'يعمل' : 'Operational',
    down: AR ? 'لا يعمل' : 'Down',
    not_enabled: AR ? 'لم يُفعَّل بعد' : 'Not yet enabled',
    unknown: AR ? 'لا بيانات بعد' : 'No data yet'
  };
  function load() {
    fetch('/api/status').then(function (r) { return r.json(); }).then(function (d) {
      (d.services || []).forEach(function (s) {
        var el = document.querySelector('[data-status="' + s.service + '"]');
        if (el) el.textContent = labels[s.state] || s.state;
      });
      var up = document.querySelector('[data-status-uptime]');
      if (up && d.uptime90 != null) up.textContent = (AR ? 'نسبة التشغيل في آخر 90 يومًا: ' : 'Uptime, last 90 days: ') + d.uptime90 + '%';
    }).catch(function () {});
  }
  load();
  setInterval(load, 60000);
})();
