// checkout.effectdraft.com — Paddle payment-link landing page.
(() => {
  'use strict';
  const ar = document.documentElement.lang === 'ar';
  const status = document.querySelector('[data-checkout-status]');
  const reopen = document.querySelector('[data-checkout-reopen]');
  if (!status) return;
  const hasTransaction = new URLSearchParams(location.search).has('_ptxn');
  if (!hasTransaction) {
    status.textContent = ar
      ? 'اختار Standard أو Pro تحت عشان تكمل للدفع الآمن عبر Paddle.'
      : 'Choose Standard or Pro below to continue to secure payment with Paddle.';
    return;
  }
  status.textContent = ar ? 'بنفتح الدفع الآمن عبر Paddle…' : 'Opening secure checkout with Paddle…';
  fetch('/api/billing/status', { credentials: 'same-origin' })
    .then(r => r.json())
    .then(j => {
      if (!j.clientToken) {
        status.textContent = ar
          ? 'الدفع هيفتح بعد اكتمال موافقة Paddle وتجهيز مفاتيح الدفع. مفيش مبلغ اتخصم.'
          : 'Checkout opens once Paddle approval and payment keys are ready. Nothing has been charged.';
        if (reopen) reopen.hidden = true;
      }
    })
    .catch(() => {
      status.textContent = ar
        ? 'مش قادرين نوصل لخدمة الدفع دلوقتي. حدّث الصفحة وحاول تاني.'
        : 'We could not reach the payment service. Refresh and try again.';
    });
})();
