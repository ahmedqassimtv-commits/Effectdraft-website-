// Community forum (community.effectdraft.com): questions and answers per app.
// Data comes from /api/forum/*; sign-in goes through the account handoff
// (account.effectdraft.com/api/community/handoff). All user text is escaped.
(function () {
  'use strict';
  var AR = document.documentElement.lang === 'ar';
  var T = function (en, ar) { return AR ? ar : en; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) {
    return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); };
  var APP_NAMES = { general: T('General', 'عام') };
  (window.ED_APPS || []).forEach(function (a) { APP_NAMES[a.k] = a.n; });
  var me = null;
  var when = function (iso) { try { return new Date(iso).toLocaleDateString(AR ? 'ar-EG' : 'en-GB',
    { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } };
  var api = function (path, opts) {
    return fetch(path, Object.assign({ credentials: 'same-origin' }, opts || {}))
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw Object.assign(new Error(j.error || 'failed'), { data: j, status: r.status }); return j; }); });
  };
  var post = function (path, data) { return api(path, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); };
  var errText = function (e) {
    var code = e && e.message;
    if (code === 'banned_word') return T('That text contains a word that is not allowed here. Please rephrase.',
      'يحتوي النص على كلمة غير مسموح بها هنا. أعد الصياغة من فضلك.');
    if (code === 'forum_banned') return T('Your account is suspended from the community.', 'حسابك موقوف عن المجتمع.')
      + ((e.data && e.data.reason) ? ' ' + e.data.reason : '');
    if (code === 'unverified') return T('Verify your email first, then come back.', 'وثّق بريدك أولًا، ثم عد.');
    if (code === 'signin') return T('Sign in first.', 'سجّل الدخول أولًا.');
    if (code === 'locked') return T('Too many posts in a short time. Wait a little and try again.',
      'منشورات كثيرة في وقت قصير. انتظر قليلًا وحاول مرة أخرى.');
    if (code === 'too_many_links') return T('Please use at most three links.', 'استخدم ثلاث روابط كحد أقصى من فضلك.');
    if (code === 'closed') return T('This question is closed.', 'هذا السؤال مغلق.');
    return T('Something went wrong. Please try again.', 'حدث خطأ. حاول مرة أخرى.');
  };
  var signinUrl = function () {
    return 'https://account.effectdraft.com/api/community/handoff?lang=' + (AR ? 'ar' : 'en')
      + '&return=' + encodeURIComponent(location.pathname + location.search);
  };
  var voteBtns = function (type, x) {
    if (!me || x.mine) return '<span class="ac-pill">' + T('Score', 'النقاط') + ' ' + x.score + '</span>';
    return '<span class="ac-actions">'
      + '<button type="button" class="btn ghost sm" data-vote="' + type + ':' + x.id + ':1" aria-pressed="' + (x.myVote === 1) + '">▲</button>'
      + '<span class="ac-pill">' + x.score + '</span>'
      + '<button type="button" class="btn ghost sm" data-vote="' + type + ':' + x.id + ':-1" aria-pressed="' + (x.myVote === -1) + '">▼</button></span>';
  };
  var modBtns = function (type, x) {
    if (!me || !me.moderator) return '';
    var b = '<button type="button" class="btn ghost sm" data-mod="' + (x.hidden ? 'unhide' : 'hide') + ':' + type + ':' + x.id + '">'
      + (x.hidden ? T('Unhide', 'إظهار') : T('Hide', 'إخفاء')) + '</button>';
    if (type === 'thread') b += '<button type="button" class="btn ghost sm" data-mod="'
      + (x.status === 'closed' ? 'reopen' : 'close') + ':thread:' + x.id + '">'
      + (x.status === 'closed' ? T('Reopen', 'إعادة فتح') : T('Close', 'إغلاق')) + '</button>';
    if (x.authorId && !x.mine) b += '<button type="button" class="btn ghost sm" data-ban="' + x.authorId + '">'
      + T('Ban author', 'حظر الكاتب') + '</button>';
    return b;
  };
  var reportBtn = function (type, x) {
    return me && !x.mine ? '<button type="button" class="btn ghost sm" data-report="' + type + ':' + x.id + '">'
      + T('Report', 'بلاغ') + '</button>' : '';
  };
  var bodyHtml = function (s) { return esc(s).replace(/\n/g, '<br>'); };

  var tellBad = function (title) { window.EDUI.ask({ title: title, note: true }); };

  function bindActions(root, reload) {
    root.querySelectorAll('[data-vote]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.dataset.vote.split(':');
        post('/api/forum/vote', { targetType: p[0], id: p[1], value: +p[2] })
          .then(reload).catch(function (e) { tellBad(errText(e)); });
      });
    });
    root.querySelectorAll('[data-report]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var reason = await window.EDUI.ask({ title: T('Why are you reporting this?', 'لماذا تبلّغ عن هذا؟'), input: 'text', max: 400, yes: T('Report', 'بلاغ') });
        if (!reason) return;
        var p = btn.dataset.report.split(':');
        post('/api/forum/report', { targetType: p[0], id: p[1], reason: reason })
          .then(function () { tellBad(T('Thanks. A moderator will look at it.', 'شكرًا. سينظر مشرف في البلاغ.')); })
          .catch(function (e) { tellBad(errText(e)); });
      });
    });
    root.querySelectorAll('[data-mod]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var p = btn.dataset.mod.split(':');
        post('/api/forum/moderate', { action: p[0], targetType: p[1], id: p[2] })
          .then(reload).catch(function (e) { tellBad(errText(e)); });
      });
    });
    root.querySelectorAll('[data-ban]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        var reason = await window.EDUI.ask({ title: T('Why ban this person?', 'سبب الحظر'), input: 'text', max: 400, yes: T('Next', 'التالي') });
        if (!reason) return;
        var days = await window.EDUI.ask({ title: T('For how many days?', 'لكم يوم؟'), text: T('Leave it empty to ban for good.', 'اتركه فارغًا ليكون الحظر دائمًا.'), input: 'number', value: '7', optional: true, yes: T('Ban', 'احظر'), danger: true });
        if (days === null) return;
        post('/api/forum/moderate', { action: 'ban', userId: btn.dataset.ban, reason: reason,
          days: days ? parseInt(days, 10) : 0 })
          .then(function () { tellBad(T('Author banned from the community.', 'تم حظر الكاتب من المجتمع.')); reload(); })
          .catch(function (e) { tellBad(errText(e)); });
      });
    });
    root.querySelectorAll('[data-accept]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        post('/api/forum/accept', { postId: btn.dataset.accept })
          .then(reload).catch(function (e) { tellBad(errText(e)); });
      });
    });
  }

  // ---------- list pages (home + one section per app) ----------
  var root = document.querySelector('[data-forum]');
  if (root) {
    var app = root.dataset.app || '';
    var list = root.querySelector('[data-forum-list]');
    var meBox = root.querySelector('[data-forum-me]');
    var askForm = root.querySelector('[data-forum-ask-form]');
    var signinP = root.querySelector('[data-forum-signin]');
    var sort = 'latest', q = '';
    var loadList = function () {
      var qs = '?sort=' + sort + (app ? '&app=' + encodeURIComponent(app) : '')
        + (q ? '&q=' + encodeURIComponent(q) : '');
      return api('/api/forum/threads' + qs).then(function (d) {
        if (!d.threads.length) {
          list.innerHTML = '<p class="lead">' + (q
            ? T('No questions match that search yet.', 'لا أسئلة تطابق هذا البحث بعد.')
            : T('No questions here yet. Yours can be the first.', 'لا أسئلة هنا بعد. يمكن أن يكون سؤالك الأول.')) + '</p>';
          return;
        }
        list.innerHTML = '<div class="cards3">' + d.threads.map(function (x) {
          return '<div><b><a href="' + (AR ? '/ar' : '') + '/thread/?id=' + x.id + '">' + esc(x.title) + '</a></b>'
            + '<span>' + esc(APP_NAMES[x.app] || x.app) + ' · ' + esc(x.author.name) + ' · ' + when(x.createdAt)
            + ' · ' + x.answers + ' ' + T('answers', 'إجابة') + ' · ' + T('Score', 'النقاط') + ' ' + x.score
            + (x.status === 'answered' ? ' · ' + T('Answered', 'تمت الإجابة') : '')
            + (x.status === 'closed' ? ' · ' + T('Closed', 'مغلق') : '')
            + (x.hidden ? ' · ' + T('Hidden', 'مخفي') : '') + '</span></div>';
        }).join('') + '</div>';
      }).catch(function () {
        list.innerHTML = '<p class="lead">' + T('Questions could not be loaded. Please refresh.',
          'تعذّر تحميل الأسئلة. حدّث الصفحة من فضلك.') + '</p>';
      });
    };
    var loadReports = function () {
      var box = root.querySelector('[data-forum-reports]');
      if (!me || !me.moderator) { box.innerHTML = ''; return; }
      api('/api/forum/reports').then(function (d) {
        box.innerHTML = '<article class="ac-card" style="margin-top:48px"><h2>'
          + T('Open reports (moderator)', 'البلاغات المفتوحة (المشرف)') + '</h2>'
          + (d.reports.length ? d.reports.map(function (r) {
              return '<div class="ac-row"><span class="ac-v"><b>' + esc(r.targetType) + '</b> '
                + esc(r.reason) + '<br><span class="ac-note">' + esc(r.reporter) + ' · ' + when(r.createdAt) + '</span></span>'
                + '<button type="button" class="btn ghost sm" data-resolve="' + r.id + '">'
                + T('Resolve', 'إغلاق البلاغ') + '</button></div>';
            }).join('') : '<p class="ac-note">' + T('No open reports.', 'لا بلاغات مفتوحة.') + '</p>')
          + '</article>';
        box.querySelectorAll('[data-resolve]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            post('/api/forum/moderate', { action: 'resolve-report', id: btn.dataset.resolve })
              .then(loadReports).catch(function (e) { tellBad(errText(e)); });
          });
        });
      }).catch(function () {});
    };
    api('/api/forum/me').then(function (d) {
      me = d.user;
      if (me) {
        meBox.innerHTML = '<p class="ac-note">' + T('Signed in as', 'مسجّل الدخول باسم') + ' <b>' + esc(me.name) + '</b>'
          + (me.moderator ? ' · ' + T('Moderator', 'مشرف') : '')
          + (me.forumBan ? ' · ' + T('Suspended from the community:', 'موقوف عن المجتمع:') + ' ' + esc(me.forumBan.reason) : '')
          + '</p>';
        if (me.verified && !me.forumBan) { askForm.hidden = false; signinP.hidden = true; }
        else if (!me.verified) signinP.innerHTML = '<a class="btn" href="https://account.effectdraft.com'
          + (AR ? '/ar' : '') + '/verify/">' + T('Verify your email to post', 'وثّق بريدك لتنشر') + '</a>';
      } else {
        meBox.innerHTML = '<p class="ac-note">' + T('You are browsing as a guest. Sign in with your EffectDraft account to ask, answer and vote.',
          'أنت تتصفح كزائر. سجّل الدخول بحساب EffectDraft لتسأل وتجيب وتصوّت.') + '</p>';
        signinP.querySelector('a').href = signinUrl();
      }
      loadList(); loadReports();
    }).catch(function () { loadList(); });
    var searchForm = root.querySelector('[data-forum-search]');
    searchForm.addEventListener('submit', function (e) { e.preventDefault(); });
    searchForm.querySelector('input').addEventListener('input', function (e) {
      q = e.target.value.trim(); loadList();
    });
    root.querySelectorAll('[data-forum-sort]').forEach(function (btn) {
      btn.addEventListener('click', function () { sort = btn.dataset.forumSort; loadList(); });
    });
    askForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = askForm.querySelector('.msg'); msg.textContent = '';
      post('/api/forum/threads', { app: askForm.app.value, title: askForm.title.value,
        body: askForm.body.value, lang: AR ? 'ar' : 'en' })
        .then(function (d) { location.href = (AR ? '/ar' : '') + '/thread/?id=' + d.id; })
        .catch(function (err) { msg.textContent = errText(err); msg.classList.add('bad'); });
    });
  }

  // ---------- thread page ----------
  var threadBox = document.querySelector('[data-forum-thread]');
  if (threadBox) {
    var id = new URLSearchParams(location.search).get('id') || '';
    // Language switch keeps the same question open in the other language.
    if (id) document.querySelectorAll('a[href$="/thread/"],a[href$="/ar/thread/"]').forEach(function (a) {
      a.href = a.getAttribute('href') + '?id=' + encodeURIComponent(id);
    });
    var load = function () {
      return api('/api/forum/me').then(function (d) { me = d.user; })
        .then(function () { return api('/api/forum/thread?id=' + encodeURIComponent(id)); })
        .then(function (d) {
          var x = d.thread;
          document.title = x.title + ' — EffectDraft';
          var html = '<article class="ac-card"><p class="ac-note">' + esc(APP_NAMES[x.app] || x.app)
            + ' · ' + esc(x.author.name) + ' · ' + when(x.createdAt)
            + (x.status === 'answered' ? ' · ' + T('Answered', 'تمت الإجابة') : '')
            + (x.status === 'closed' ? ' · ' + T('Closed', 'مغلق') : '')
            + (x.hidden ? ' · ' + T('Hidden by a moderator', 'مخفي بواسطة مشرف') : '') + '</p>'
            + '<h2>' + esc(x.title) + '</h2><p>' + bodyHtml(x.body) + '</p>'
            + '<div class="row">' + voteBtns('thread', x) + reportBtn('thread', x) + modBtns('thread', x) + '</div></article>';
          html += '<h2 style="margin-top:48px">' + T('Answers', 'الإجابات') + ' (' + d.posts.length + ')</h2>';
          html += d.posts.length ? d.posts.map(function (p) {
            var accepted = x.acceptedPostId === p.id;
            return '<article class="ac-card" style="margin-top:18px"><p class="ac-note">' + esc(p.author.name)
              + ' · ' + when(p.createdAt)
              + (accepted ? ' · <b>' + T('Accepted answer', 'الإجابة المقبولة') + '</b>' : '')
              + (p.hidden ? ' · ' + T('Hidden by a moderator', 'مخفي بواسطة مشرف') : '') + '</p>'
              + '<p>' + bodyHtml(p.body) + '</p><div class="row">' + voteBtns('post', p)
              + reportBtn('post', p) + modBtns('post', p)
              + (me && (x.mine || me.moderator) && !accepted
                  ? '<button type="button" class="btn ghost sm" data-accept="' + p.id + '">'
                    + T('Accept answer', 'قبول الإجابة') + '</button>' : '')
              + '</div></article>';
          }).join('') : '<p class="lead">' + T('No answers yet.', 'لا إجابات بعد.') + '</p>';
          if (me && me.verified && !me.forumBan && x.status !== 'closed') {
            html += '<article class="ac-card" style="margin-top:48px"><h2>' + T('Your answer', 'إجابتك') + '</h2>'
              + '<form class="ac-form" data-answer-form><div class="field"><label for="ansBody">'
              + T('Answer', 'الإجابة') + '</label><div class="inp"><textarea id="ansBody" name="body" rows="6" maxlength="8000" required></textarea></div></div>'
              + '<button class="btn" type="submit">' + T('Post answer', 'انشر الإجابة') + '</button>'
              + '<p class="msg" role="status"></p></form></article>';
          } else if (!me) {
            html += '<p style="margin-top:48px"><a class="btn" href="' + signinUrl() + '">'
              + T('Sign in to answer', 'سجّل الدخول لتجيب') + '</a></p>';
          } else if (me.forumBan) {
            html += '<p class="lead">' + T('Your account is suspended from the community:', 'حسابك موقوف عن المجتمع:')
              + ' ' + esc(me.forumBan.reason) + '</p>';
          }
          threadBox.innerHTML = html;
          bindActions(threadBox, load);
          var form = threadBox.querySelector('[data-answer-form]');
          if (form) form.addEventListener('submit', function (e) {
            e.preventDefault();
            var msg = form.querySelector('.msg');
            post('/api/forum/posts', { threadId: id, body: form.body.value })
              .then(load).catch(function (err) { msg.textContent = errText(err); msg.classList.add('bad'); });
          });
        })
        .catch(function (e) {
          threadBox.innerHTML = '<p class="lead">' + (e.status === 404
            ? T('This question does not exist, or it was hidden by a moderator.',
                'هذا السؤال غير موجود، أو أخفاه مشرف.')
            : T('The question could not be loaded. Please refresh.', 'تعذّر تحميل السؤال. حدّث الصفحة من فضلك.'))
            + '</p>';
        });
    };
    load();
  }
})();
