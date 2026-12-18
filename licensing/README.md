# EffectDraft Activation / Licensing — نظام التفعيل

نفس فكرة Adobe: البرنامج ما بيشتغلش بمفتاح ثابت، بيشتغل بحساب واشتراك.
البرنامج يسجل دخول → السيرفر يتأكد من الاشتراك وعدد الأجهزة → يدي البرنامج
توكن ترخيص موقّع قصير العمر. الاشتراك خلص وما اتجددش → التحقق يفشل → البرنامج يقف.

## الفكرة ببساطة

1. **تسجيل الدخول:** إيميل + باسورد من جوه البرنامج، أو كود جهاز (Device Code)
   لمستخدمي Google: البرنامج يعرض كود زي `ABCD-2345` ورابط
   `https://effectdraft.com/activate?code=ABCD-2345`، المستخدم يوافق من المتصفح.
2. **حد الأجهزة:** جهازين لكل حساب (`DEVICE_LIMIT = 2` في `src/worker.js`).
   جهاز تالت → `409 device_limit` مع قائمة الأجهزة، والمستخدم يلغي جهاز قديم
   من صفحة الحساب (`GET /api/license/devices` + `POST /api/license/devices/revoke`)
   أو من البرنامج نفسه (`POST /api/license/deactivate`).
3. **توكن الترخيص:** JWT موقّع ES256 (ECDSA P-256)، صلاحيته 7 أيام كحد أقصى
   ومش بيعدي تاريخ انتهاء الاشتراك. المفتاح الخاص سر في Cloudflare
   (`LICENSE_PRIVATE_KEY`)، والمفتاح العام مضمّن في البرنامج
   (`public-key.pem`، kid `ed-2026-1`) فيقدر يتحقق منه **أوفلاين** من غير شبكة.
4. **فترة سماح أوفلاين:** بعد انتهاء التوكن، البرنامج يكمل لحد
   `offlineGraceUntil` (7 أيام زيادة، ومش بعد انتهاء الاشتراك + 7 أيام).
   بعدها يقف ويطلب اتصال/تجديد.
5. **التحقق الدوري:** عند كل تشغيل ومرة يوميًا البرنامج ينادي
   `POST /api/license/check` بـ refresh token (بيتغير كل مرة — rotation).
   الاشتراك منتهي → `403 subscription_inactive` → شاشة تجديد والبرنامج يقف.
6. **التجديد:** الدفع يجدد `plan_expires_at` في قاعدة البيانات، والتحقق اللي
   بعده ينجح لوحده. مفيش مفاتيح تتبعت ولا تتسرق.

## API

| Endpoint | الوصف |
|---|---|
| `POST /api/activate` | `{email,password,deviceId,deviceName,platform,appId,appVersion}` → `{license,refreshToken,claims,subscription}` |
| `POST /api/device/code` | يبدأ كود الجهاز → `{userCode,deviceCode,verificationUrl,expiresIn,interval}` |
| `GET /activate?code=XXXX-XXXX` | صفحة موافقة المستخدم في المتصفح |
| `POST /api/device/approve` | موافقة (جلسة متصفح) |
| `POST /api/device/token` | البرنامج يسأل كل 5 ثواني لحد الموافقة |
| `POST /api/license/check` | `{refreshToken,deviceId}` → توكن جديد + refresh جديد |
| `POST /api/license/deactivate` | إلغاء تفعيل الجهاز الحالي |
| `GET /api/license/devices` | أجهزة الحساب (جلسة متصفح) |
| `POST /api/license/devices/revoke` | إلغاء جهاز من صفحة الحساب |

أخطاء مهمة: `401 invalid` (بيانات غلط)، `403 unverified`،
`403 subscription_inactive` (مفيش اشتراك/منتهي — اعرض التجديد)،
`409 device_limit`، `429 locked`.

## مثال C++

`EffectDraftLicense.h/.cpp` — libcurl + OpenSSL:

```cpp
effectdraft::Licensing lic("suite");
effectdraft::License out; std::string err;
if (!lic.activate(email, password, out, err)) { /* show err / renew */ }
// persist out.refreshToken in OS keychain; on each launch:
if (!lic.check(savedRefresh, out, err)) {
  if (err == "subscription_inactive") showRenewScreenAndStop();
  else { auto off = lic.verifyOffline(savedToken); if (!off.valid) stop(); }
}
```

CMake: `find_package(CURL OpenSSL REQUIRED)` واربط `CURL::libcurl OpenSSL::Crypto`.

## أمان وملحوظات

- الباسورد ما بيتخزنش في البرنامج؛ الـ refresh token بس، في Keychain نظام التشغيل.
- `deviceId` UUID بيتولد مرة ويتحفظ؛ السيرفر بيخزن hash بس.
- التوكن الموقّع ما ينفعش يتزور من غير المفتاح الخاص، وتعديل أي claim بيكسر التوقيع.
- أي نظام ترخيص على جهاز المستخدم ممكن يتلعب فيه نظريًا؛ الهدف رفع التكلفة
  ومنع المشاركة العادية، مش حماية مطلقة. خلي التحقق في أكتر من مكان في الكود.
- تدوير المفتاح: ولّد زوج جديد، حط الخاص سر جديد، وحدّث العام في البرنامج مع kid جديد.
