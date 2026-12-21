# الدومينات الفرعية لـ effectdraft.com: المواصفات الكاملة للـ agent المنفّذ

آخر تحديث: 22 ديسمبر 2026 (عناوين برامج الويب). صاحب القرار: المالك (أحمد قاسم). الملف ده مكتوب لـ agent جديد هيبني كل الدومينات الفرعية للموقع بنفس نظام Adobe. اقراه كله قبل أي تعديل.

---

## 0. شغلتك وقواعدها

**المطلوب:** تبني كل الدومينات الفرعية اللي في القسم 3، بنفس تصميم الموقع الحالي بالظبط، بالعربي والإنجليزي. الترتيب والأولوية في القسم 6.

**الريبو:** `github.com/ahmedqassimtv-commits/Effectdraft-website-` (خاص). الفرع الرئيسي `main`.

**قواعد ما تتكسرش:**

1. **التصميم ثابت.** ممنوع تغيّر اللوجو أو الألوان أو الأنيميشن أو أي CSS موجود. أي صفحة جديدة بتتبني من نفس القطع اللي في `src3/build.py`: `head()` و`nav()` و`phero()` و`foot()` و`write()`، وكلاسات `sec` و`cards3` و`lg-grid` و`lg-toc` و`lg-body` و`lg-sec`. والـ CSS في `src3/assets/css/site.css` و`type.css`.
2. **لغتين في كل صفحة.** كل نص بيتكتب بـ `p.t(en, ar)`. العربي فصحى سهلة، والصفحات العربية تحت `/ar/`. الخط العربي ثمانية: Serif Display للعناوين وSans للنص (معمول في `type.css`، ما تغيّرهوش).
3. **الكلام لازم يكون صادق.** البرامج لسه ما نزلتش. أي ميزة مش موجودة يتكتب جنبها إنها «تتوفر تباعًا بدءًا من الإطلاق» (EN: *rolling out from launch*). وأول برنامج هو FilmDraft Pro 2027 على Windows. ممنوع تخترع أرقام أو ميزات أو مستخدمين أو تقييمات. مصدر الحقيقة عن البرامج هو ملفات `README.md` و`AGENTS.md` و`docs/ROADMAP.md` في ريبو `qassimz-draft-core`.
4. **ممنوع تلمس:** الأسعار، والدفع (Paddle)، والتجربة المجانية، وتسجيل الدخول والأمان في `src/worker.js`، وملفات الـ migrations الموجودة، وأي secrets. لو احتجت جدول جديد، اعمله في migration جديدة برقم بعد آخر رقم.
5. **الأسماء:** الشركة والبراند EffectDraft. والبرنامج اللي بيثبّت البرامج ويحدّثها اسمه **EffectDraft Space**. على الموقع لسه مكتوب «EffectDraft Suite»، وما تغيّرش الاسم ده في الصفحات الموجودة من غير أمر من المالك، لكن في أي صفحة جديدة اكتب «EffectDraft Space». البرامج الـ 19: FilmDraft Pro، MotionDraft Pro، FotoDraft، AudioDraft، DraftEncoder، VectorDraft، DrawDraft، LayoutDraft، InterfaceDraft، ColorDraft، AssetDraft، ModelDraft، TextureDraft، MaterialDraft، SceneDraft، CharacterDraft، DocumentDraft، PDFDraft، QuickDraft.
6. **ممنوع تستخدم اسم Adobe أو شعارها أو صورها** في أي صفحة. «زي Adobe» معناها نفس البنية وطريقة الشغل، مش نفس الشكل ولا الكلام.
7. **طريقة الشغل:** فرع لكل دومين فرعي، وPR لكل فرع، ووصف الـ PR يقول: إيه اتعمل، وإيه اتجرّب (بالأمر)، وإيه ما اتجرّبش. ابنِ الموقع محلياً (`cd src3 && python3 build.py`) وافتح الصفحات في متصفح قبل أي PR. **النشر (`npm run deploy`) بيعمله المالك**، لأنه محتاج صلاحية Cloudflare.

---

## 1. النظام الحالي (حقائق، اتأكدت منها)

| الجزء | التفاصيل |
|---|---|
| الاستضافة | Cloudflare Worker اسمه `effectdraft-site` (`src/worker.js`)، ومعاه Static Assets من فولدر `dist/` |
| بناء الصفحات | `src3/build.py` بيكتب الصفحات في `out/`، وبعدها `src3/protect.py` بيصغّرها في `dist/` ويطلّع ملفات `server/`. والكلام بتاع البرامج في `src3/content.py` |
| الملفات الكبيرة | الصور والخطوط محفوظة base64 في `assets-archive/`، وبترجع بـ `python3 scripts/restore-assets.py` (بيتشغّل تلقائي في `npm run build`) |
| قاعدة البيانات | D1 اسمها `effectdraft-db`، والـ binding اسمه `DB`، والـ migrations في `migrations/` (من 0001 لـ 0013) |
| جداول D1 | `users`، `sessions`، `email_tokens`، `waitlist`، `downloads_log`، `rate_limits`، `oauth_accounts`، `devices`، `device_codes`، `stripe_events`، `billing_events`، `paddle_events`، `auth_events`، `broadcasts`، `broadcast_deliveries` |
| التخزين | R2 اسمه `effectdraft-downloads`، والـ binding اسمه `DOWNLOADS`. فيه المثبّتات، و`releases/latest.json` بيحدد آخر إصدار (التفاصيل في `DOWNLOADS-R2.md`) |
| مهمة يومية | Cron كل يوم الساعة 9 الصبح UTC (`0 9 * * *`) |
| الإيميل | عن طريق Resend (`EMAIL-DELIVERABILITY.md`)، والقوالب في `emails/` و`src/email-templates.js` |
| الحماية | Cloudflare Turnstile في الفورمز، وCSP وHSTS في `server/_headers`، وحدود معدّل للطلبات في D1 |
| الدفع | Paddle **مقفول**. Paddle رفض الدومين، والاستئناف اتبعت يوم 18 ديسمبر، فالفوترة `configured:false` والـ checkout بيرجّع 503 (التفاصيل في `BILLING-PADDLE.md`). ما تلمسش ده |
| توجيه الدومينات الفرعية | كل الدومينات الفرعية رايحة لنفس الـ Worker عن طريق `routes` في `wrangler.jsonc` (`custom_domain: true`)، والـ Worker بيقرّر يعرض إيه حسب الـ `Host`. **اقرا التوجيه في `src/worker.js` قبل أي إضافة** |
| الروابط المطلقة والـ canonical | `head()` في `build.py` بيحدد الـ canonical وhreflang. `fonts/` و`checkout/` ليهم معالجة خاصة لدوميناتهم. والدوال `Page.account()` و`Page.fonts()` بتبني روابط الدومينات الفرعية |
| مسارات الـ Worker أولاً | `assets.run_worker_first` في `wrangler.jsonc`: المسارات اللي لازم تعدّي على الـ Worker قبل الملفات الثابتة |

---

## 2. الدومينات الفرعية الموجودة النهارده

| الدومين | مقابله عند Adobe | بيعمل إيه | بيتخدم إزاي |
|---|---|---|---|
| `effectdraft.com` و`www.` | adobe.com | الموقع الرئيسي: البرامج، والـ Suite، وDraft AI، والخطط، والمحرك، والمساعدة، والتعلّم، والجديد، والمطوّرين، والقانوني | ملفات ثابتة، والـ Worker أولاً لمسارات معينة |
| `account.effectdraft.com` | account.adobe.com | الدخول والتسجيل والتوثيق واسترجاع الباسورد، وصفحة الحساب والتحميلات | صفحات `account/` + API في `/api/*`. والكوكي `__Host-ed_session` مربوطة بالدومين ده بس |
| `fonts.effectdraft.com` | fonts.adobe.com | مكتبة Draft Fonts: تصفّح، وباقات، ومشاريع ويب | صفحة `fonts/` مع `fonts-data.js` و`fonts.js` |
| `checkout.effectdraft.com` | commerce.adobe.com | صفحة الدفع (overlay بتاع Paddle) | صفحة `checkout/`، noindex. **مقفولة لحد ما Paddle يوافق** |
| `get.effectdraft.com` و`downloads.effectdraft.com` | adobe.com/download | تحميل المثبّت بعد التأكد من الدخول والاشتراك | `/mac` و`/win` من R2، وبيرجّع 503 `not_yet` لحد الإطلاق |
| `pdf.effectdraft.com` | acrobat.adobe.com | PDFDraft على الويب | `/account/pdfdraft/`، والعربي `/ar`. الرجوع بعد الدخول لنفس البرنامج |
| `ai.effectdraft.com` | firefly.adobe.com | Draft AI على الويب | `/account/ai/`، والعربي `/ar` |
| `quick.effectdraft.com` | express.adobe.com | QuickDraft، والمحرر على `/editor` | `/quickdraft/` و`/quickdraft/editor/`، والعربي `/ar` و`/ar/editor` |
| `foto.effectdraft.com` | photoshop.adobe.com | FotoDraft على الويب | `/fotodraft/`، والعربي `/ar` |
| `www.effectdraft.com` | www.adobe.com | تحويل للعنوان الأساسي | 301 لـ`effectdraft.com` بنفس المسار والاستعلام (GET/HEAD غير API) |

عناوين البرامج دي هي اللي روابط الموقع بتشاور عليها من 22 ديسمبر 2026، والعناوين القديمة (`account.../pdfdraft` و`/ai` و`effectdraft.com/quickdraft/` و`/fotodraft/`) فضلت شغالة من غير تحويل، عشان التثبيتات والتصميمات المحفوظة مربوطة بعنوانها.

---

## 3. الدومينات الفرعية الجديدة

كل دومين هنا فيه: مقابله عند Adobe، والغرض، والصفحات، ومصدر البيانات، والـ backend، وإمتى يتبني، وإزاي نعرف إنه خلص.

### 3.1 `help.effectdraft.com` ← helpx.adobe.com (يتبني دلوقتي)
- **الغرض:** مركز مساعدة فيه مقالات لكل موضوع ولكل برنامج.
- **الموجود:** صفحة `/help/` في `build.py` (دالة `help_center` وبيانات `HELP`). انقلها للدومين ده، وخلّي `/help/` القديمة تحوّل عليه بـ 301.
- **الصفحات:**
  - الرئيسية: بحث وفئات (البداية، والتثبيت والتحديث، والحساب والفواتير، وكل برنامج، والأعطال).
  - صفحة لكل مقال: `help.effectdraft.com/<app>/<slug>/` وبالعربي `/ar/...`.
  - صفحة لكل برنامج: مقالات FilmDraft Pro موجودة فعلاً، وباقي البرامج «تتوفر تباعًا بدءًا من الإطلاق».
- **البيانات:** المقالات في ملف بايثون جديد `src3/help_content.py`، بنفس شكل `HELP` (عنوان ونص بالعربي والإنجليزي). والبحث ملف `help-index.json` بيتولّد وقت البناء، والبحث نفسه JavaScript في المتصفح من غير سيرفر.
- **الـ backend:** زرار «هل المقال ده ساعدك؟»: جدول `help_feedback (id, article, lang, helpful INTEGER, created_at)` في migration رقم 0014، و`POST /api/help/feedback` عليه Turnstile وحد معدّل.
- **خلص لما:** الدومين بيفتح بالعربي والإنجليزي، والبحث بيلاقي المقالات، والـ canonical وhreflang صح، و`/help/` بتحوّل، والمقالات في sitemap بتاعة الدومين.

### 3.2 `effectdraft.com/learn/` ← adobe.com/learn (يتبني دلوقتي، كمسار مش دومين)
- **الغرض:** الدروس. Adobe حاطاها مسار على الدومين الرئيسي، فهنعمل زيها.
- **الموجود:** صفحة `/learn/` (دالة `learn` وبيانات `LEARN`) فيها 9 كروت.
- **المطلوب:** صفحة لكل درس `learn/<app>/<slug>/` فيها خطوات مرقّمة. المحتوى نص بس دلوقتي، والفيديو بعد الإطلاق. وكل درس مبني على أوامر موجودة فعلاً في FilmDraft Pro 2027.
- **خلص لما:** الـ 9 دروس ليهم صفحات، وكل كارت بيفتح درسه.

### 3.3 `developer.effectdraft.com` ← developer.adobe.com (الواجهة دلوقتي، والمرجع بعد الإطلاق)
- **الغرض:** بوابة المطوّرين: الـ SDK، والإضافات، ولوحات HTML.
- **الموجود:** صفحة `/developers/` (دالة `developers`). انقلها للدومين مع تحويل 301.
- **الصفحات:**
  - Overview.
  - Draft Core SDK: الواجهة العامة بس (`draft.h`)، من غير أي كود من المحرك. **ممنوع تنشر أي حاجة من ريبو المحرك غير اللي في `sdk/include`، ومن غير إذن صريح من المالك.**
  - Effect plugins.
  - HTML panels: فيه مثال في `sdk/examples/panels/project-insights` في ريبو المحرك.
  - Open formats.
- **خلص لما:** الواجهة شغالة، وكل قسم مكتوب جنبه إنه بيفتح للمطوّرين بعد الإطلاق، ومعاه فورم قائمة الانتظار.

### 3.4 `blog.effectdraft.com` ← blog.adobe.com وnews.adobe.com (يتبني دلوقتي)
- **الغرض:** الأخبار وملاحظات التطوير.
- **الموجود:** صفحة `/news/` (دالة `news` وبيانات `NEWS`). انقلها للدومين مع تحويل 301.
- **الصفحات:** قائمة بالأحدث أولاً، وصفحة لكل خبر `blog.effectdraft.com/<yyyy>/<slug>/`، وRSS في `feed.xml` (عربي وإنجليزي).
- **البيانات:** `src3/blog_content.py`. كل خبر بتاريخه، ومصدره PR مدموج في ريبو المحرك.
- **خلص لما:** الـ RSS بيعدّي على أي validator، والتواريخ حقيقية.

### 3.5 `status.effectdraft.com` ← status.adobe.com (يتبني دلوقتي)
- **الغرض:** يقول بصراحة الخدمات شغالة ولا لأ.
- **اللي بيتراقب:** الموقع، وAPI الحسابات، وصفحة التحميل، وإرسال الإيميل، والدفع. **الدفع بيظهر «لم يُفعَّل بعد»، مش «شغال».**
- **الـ backend:**
  - جدول `status_checks (id, service, ok INTEGER, ms INTEGER, checked_at)` في migration 0015.
  - مهمة cron كل 5 دقايق بتفحص كل خدمة وبتكتب نتيجة. ده محتاج تعديل في `triggers.crons`، وبلّغ المالك لأن ده بيغيّر الاستهلاك.
  - `GET /api/status` بيرجّع آخر حالة، ونسبة التشغيل في آخر 90 يوم محسوبة من الجدول.
- **ممنوع:** أي نسبة تشغيل مش محسوبة من بيانات حقيقية.
- **خلص لما:** الصفحة بتعرض الحالة الحقيقية، وبتتحدّث كل دقيقة في المتصفح.

### 3.6 `community.effectdraft.com` ← community.adobe.com (بعد الإطلاق)
- **الغرض:** منتدى أسئلة وإجابات لكل برنامج.
- **المطلوب:** الدخول بنفس الحساب، عن طريق تحويل لـ `account.` ورجوع. الكوكي الحالية مربوطة بدومين `account.` بس، فلازم تصميم دخول بين الدومينات (token قصير العمر)، **وده يتعرض على المالك قبل التنفيذ**.
- **الجداول:** `forum_threads`، `forum_posts`، `forum_votes`، `forum_reports`، `forum_bans`، وكلها مربوطة بـ `users`.
- **الإشراف:** بلاغات، وإخفاء، وحظر، وقائمة كلمات ممنوعة. والمالك بيبقى المشرف الأول.
- **يتعمل دلوقتي:** صفحة «قريباً» بنفس التصميم وفورم انتظار بس.

### 3.7 `exchange.effectdraft.com` ← exchange.adobe.com (متوقف)
- **الغرض:** متجر الإضافات.
- **متوقف ليه:** الـ SDK لسه ما فتحش. وكمان Paddle رفض الحساب لما شاف كلمة Marketplace، فأي متجر محتاج قرار من المالك بمزوّد دفع الأول.
- **يتعمل دلوقتي:** ولا حاجة. ممنوع حتى صفحة «قريباً» من غير إذن المالك.

### 3.8 `ai.effectdraft.com` ← firefly.adobe.com (شغال)
- **الغرض:** Draft AI على الويب.
- **الحالة:** شغال من ديسمبر 2026 على `/account/ai/`، والعربي `/ar`، والرجوع بعد الدخول لنفس البرنامج. الدفع اتلغى نهائيًا، فمفيش تصنيف دفع يوقفه.

### 3.9 `review.effectdraft.com` ← Frame.io (بعد الإطلاق)
- **الغرض:** روابط مراجعة: المستخدم يرفع نسخة، والعميل يعلّق على فريم بعينه، والتعليقات ترجع البرنامج.
- **محتاج:** R2 للفيديو، وجداول `review_links` و`review_comments`، ومشغّل فيديو على الويب. **وده محتاج قرار من المالك عشان تكلفة التخزين.**
- **يتعمل دلوقتي:** ولا حاجة.

### 3.10 `assets.effectdraft.com` ← assets.adobe.com (بعد الإطلاق)
- **الغرض:** ملفات المستخدم السحابية ومكتباته على الويب. ده بيعتمد على السحابة اللي البرامج نفسها لسه ما فيهاش.
- **يتعمل دلوقتي:** ولا حاجة.

### 3.11 `admin.effectdraft.com` ← adminconsole.adobe.com (بعد خطط الفرق)
- **الغرض:** إدارة مقاعد الشركات والفرق، والفواتير المجمّعة، وSSO.
- **يتعمل دلوقتي:** ولا حاجة. خطط الفرق محتاجة أسعار من المالك الأول.

### 3.12 صفحات على الدومين الرئيسي زي Adobe
- **`/education/` و`/business/`** ← adobe.com/education وadobe.com/business. **متوقفين** لحد ما المالك يحدد الأسعار.
- **`/about/`** فيها الشركة والمالك، من النص الموجود في `TERMS`. **و`/contact/`** فيها إيميل الدعم ومدة الرد (يومين عمل). **و`/security/`** ← adobe.com/trust، فيها اللي معمول فعلاً: CSP، وHSTS، وتشفير كلمات المرور PBKDF2، والجلسات المخزّنة hashed، وTurnstile، وDMARC. الصفحات التلاتة دي **تتبني دلوقتي**.
- **صفحة تحميل لكل برنامج `/apps/<app>/download/`** ← adobe.com/download/<app>. **مع الإطلاق.**

---

## 4. خطوات إضافة دومين فرعي

1. **Cloudflare:** ضيف route في `wrangler.jsonc`:
   ```jsonc
   { "pattern": "help.effectdraft.com", "custom_domain": true }
   ```
   الـ zone على Cloudflare، فالـ DNS بيتعمل تلقائي وقت النشر.
2. **الـ Worker:** في `src/worker.js`، ضيف الدومين في التوجيه حسب الـ `Host`: يقدّم الصفحات من `dist/help/` كأنها جذر الدومين، والطلبات على `effectdraft.com/help/*` تتحول 301 لنفس المسار على `help.effectdraft.com`. قلّد طريقة `fonts.` و`checkout.` بالظبط.
3. **البناء (`src3/build.py`):**
   - في `head()`: الـ canonical وen_url وar_url للدومين الجديد، زي ما `fonts/` و`checkout/` معمولين.
   - ضيف دالة في `Page` زي `fonts()`، مثلاً `help(path)`، عشان الروابط من باقي الصفحات تبقى مطلقة على الدومين.
   - الـ sitemap: كل دومين ليه `sitemap.xml` خاص بيه، و`robots.txt` خاص بيه بيشاور عليه.
   - الـ JSON-LD: `WebPage` برابط الدومين الجديد.
4. **الهيدرز:** في `server/_headers`، تأكد إن الـ CSP بتاعة الدومين الجديد بتسمح بنفس الخطوط والسكربتات، وما تفتحش أي مصدر خارجي جديد.
5. **الروابط:** حدّث عمود Resources في `foot()` للروابط الجديدة، وما تغيّرش ترتيب القائمة الرئيسية في `nav()` من غير أمر من المالك.
6. **التجربة:** `npx wrangler dev` وبعدين:
   ```
   curl -H "Host: help.effectdraft.com" http://localhost:8787/
   ```
   اتأكد من الصفحة، والـ 301 من المسار القديم، و404 للمسارات الغلط، والعربي تحت `/ar/`.

---

## 5. قواعد الكتابة

- **الجملة الأولى في كل صفحة** تقول الصفحة دي فيها إيه.
- **مفيش وعود بتواريخ.** «تتوفر تباعًا بدءًا من الإطلاق» بس.
- **الأرقام من المصدر.** مثلاً: 36 صيغة تصدير، 47 مؤثر فيديو، 11 انتقال، 29 مؤثر صوت، 191 دالة في الـ SDK. لو الرقم مش موجود في ريبو المحرك، ما تكتبوش.
- **إيميل الدعم:** `support@effectdraft.com`، ومدة الرد يومين عمل.
- **SEO:** كل صفحة ليها title وdescription بالعربي والإنجليزي، ومفيش صفحتين بنفس العنوان.

---

## 6. ترتيب الشغل

| الترتيب | الشغل | الحالة |
|---|---|---|
| 1 | `help.effectdraft.com` مع البحث وزرار «هل ساعدك؟» | يتبني دلوقتي |
| 2 | `blog.effectdraft.com` مع RSS | يتبني دلوقتي |
| 3 | `developer.effectdraft.com` (الواجهة) | يتبني دلوقتي |
| 4 | صفحات الدروس تحت `/learn/` | يتبني دلوقتي |
| 5 | `/about/` و`/contact/` و`/security/` | يتبني دلوقتي |
| 6 | `status.effectdraft.com` | يتبني دلوقتي، وبلّغ المالك عن الـ cron |
| 7 | `community.effectdraft.com` (صفحة انتظار، وبعدين المنتدى) | الصفحة دلوقتي، والمنتدى بعد موافقة المالك على تصميم الدخول |
| 8 | `review.` و`assets.` و`admin.` و`exchange.` | متوقفين على قرارات المالك والإطلاق |

## 7. محتاج من المالك

- **النشر:** `npm run deploy` بعد كل دمج، لأنه محتاج صلاحية Cloudflare.
- **cron الـ status:** موافقة على مهمة كل 5 دقايق.
- **دخول المنتدى:** موافقة على تصميم الدخول بين الدومينات.
- **الأسعار:** خطط التعليم والفرق.
- **المتجر:** قرار من المالك. Draft AI على الويب شغال، والدفع ملغي نهائيًا.
- **اسم برنامج التثبيت:** إذن بتغيير «EffectDraft Suite» لـ «EffectDraft Space» في الصفحات الموجودة.
