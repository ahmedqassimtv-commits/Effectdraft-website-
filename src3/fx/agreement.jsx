// The agreement at a person's first sign-in: they sign the terms on the Signature pad, and the Distortion wave opens
// from the button and carries the page into the welcome. Whoever cannot draw types their name instead.
import { useRef, useState } from 'react';
import { DistortionWave } from 'distortion-waves';
import { Signature } from './SignaturePad.tsx';

const whole = strokes => strokes.map(s => s.map(p => [Math.round(p.x * 10), Math.round(p.y * 10), Math.round(p.w * 10)]));

export default function Agreement({ t, name, links, apps, next, send }) {
  const [drawn, setDrawn] = useState(null), [typing, setTyping] = useState(false), [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false), [done, setDone] = useState(false), [bad, setBad] = useState('');
  const go = useRef(null), welcome = useRef(null);
  const ready = typing ? typed.trim().length > 1 : !!drawn;
  const agree = async () => {
    setBusy(true); setBad('');
    try { await send(typing ? { name: typed.trim() } : { signature: whole(drawn) }); setDone(true); }
    catch (e) { setBad(e.message || t('It was not saved. Try again.', 'ما اتحفظش. جرّب تاني.')); setBusy(false); }
  };
  const view = <div className="agr-view" inert={done}><div className="agr-in">
    <h1>{t(`One signature, ${name}`, `توقيع واحد يا ${name}`)}</h1>
    <p>{t('Sign to agree to the ', 'وقّع بالموافقة على ')}<a href={links.terms} target="_blank" rel="noopener">{t('terms of use', 'شروط الاستخدام')}</a>{t(' and the ', ' و')}<a href={links.privacy} target="_blank" rel="noopener">{t('privacy policy', 'سياسة الخصوصية')}</a>.</p>
    {typing ? <div className="agr-type"><label htmlFor="agr-name">{t('Your full name', 'اسمك بالكامل')}</label><input id="agr-name" value={typed} maxLength={80} autoComplete="name" autoFocus onChange={e => setTyped(e.target.value)} /></div>
      : <Signature onSigned={setDrawn} words={{ hint: t('Sign here', 'وقّع هنا'), clear: t('Clear', 'امسح'), signed: t('Signed', 'اتوقّع'), again: t('Signed. Sign again', 'اتوقّع. وقّع تاني'), pad: t('Your signature', 'توقيعك'), empty: t('Empty signature pad', 'مكان التوقيع فاضي') }} />}
    <button type="button" className="agr-link" onClick={() => { setTyping(!typing); setDrawn(null); }}>{typing ? t('Draw my signature instead', 'أرسم توقيعي بداله') : t('Type my name instead', 'أكتب اسمي بداله')}</button>
  </div></div>;
  const after = <div className="agr-view agr-after" inert={!done} ref={welcome} tabIndex={-1}><div className="agr-in">
    <h1>{t('Welcome to EffectDraft', 'أهلًا بيك في EffectDraft')}</h1>
    <p>{t('Your account is ready. These work in your browser now:', 'حسابك جاهز. دول شغالين في متصفحك دلوقتي:')}</p>
    <div className="agr-apps">{apps.map(a => <a key={a.name} href={a.href} title={a.name}><img src={a.icon} alt={a.name} /></a>)}</div>
  </div></div>;
  return <DistortionWave className="agr" type="vertical" palette="ocean" revealed={done} source={go} revealedContent={after} onFinish={r => { if (r) { welcome.current?.focus({ preventScroll: true }); } }}
    overlay={<div className="agr-go">{done ? <a ref={go} className="btn" href={next}>{t('Start', 'ابدأ')}</a>
      : <><p className="agr-msg" role="alert">{bad}</p><button ref={go} type="button" className="btn" disabled={!ready || busy} onClick={agree}>{t('Agree and continue', 'موافق، كمّل')}</button></>}</div>}>
    {view}
  </DistortionWave>;
}
