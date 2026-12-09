(() => {
  // Decorative intro only; it does not read or change app data.
  if (location.pathname !== '/' && location.pathname !== '/index.html') return;
  if (new URLSearchParams(location.search).has('open')) return;
  if (document.visibilityState !== 'visible' ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      typeof Element.prototype.animate !== 'function' ||
      typeof Element.prototype.attachShadow !== 'function') return;

  const host = document.createElement('div');
  host.id = 'seridays-opening';
  host.setAttribute('aria-hidden', 'true');
  host.inert = true;
  const stage = host.attachShadow({ mode: 'open' });
  stage.innerHTML = `
    <style>
      :host{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;
        pointer-events:none;overflow:hidden;opacity:0;box-sizing:border-box;
        color:#fff5df;background:radial-gradient(ellipse at 50% 44%,#311e2e 0%,#171221 48%,#0c0b13 79%);color-scheme:dark}
      *,*::before,*::after{box-sizing:border-box;pointer-events:none}
      .stage{position:relative;isolation:isolate;display:grid;place-items:center;text-align:center;
        width:min(83vw,620px);height:min(70vh,340px);overflow:hidden;
        border:1px solid #fbcf9a30;border-radius:22px}
      .beam{position:absolute;inset:-26%;z-index:-1;
        background:linear-gradient(107deg,transparent 35%,#f8a69d24 47%,#ffdbaf52 51%,transparent 63%);
        transform:translateX(-70%);opacity:0}
      .perfs{position:absolute;inset:12px 16px;
        background:repeating-linear-gradient(90deg,#f9c49566 0 8px,transparent 8px 21px) top/100% 3px no-repeat,
                   repeating-linear-gradient(90deg,#f9c49566 0 8px,transparent 8px 21px) bottom/100% 3px no-repeat}
      .mark{position:relative;opacity:0;display:grid;justify-items:center;gap:10px;padding:18px}
      .icon{width:48px;height:48px;border:1px solid #ffd59c99;border-radius:14px;
        display:grid;place-items:center;color:#ffd59c;background:#ffbb7a14}
      .brand{font:700 clamp(40px,10vw,84px)/.95 Georgia,serif;letter-spacing:-.055em;
        text-shadow:0 4px 30px #ffb37c55;white-space:nowrap}
      .line{font:600 clamp(13px,3.6vw,15px)/1.5 system-ui,sans-serif;color:#ffdbb5}
    </style>
    <div class="stage">
      <div class="beam"></div><div class="perfs"></div>
      <div class="mark">
        <span class="icon">
          <svg viewBox="0 0 24 24" width="27" height="27" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 10 3 6l15.5-3.5 1 4zM8 4.9l3 3.2m2.4-4.5 3 3.2"/>
            <path d="m10 12.8 4 2.2-4 2.2z"/>
          </svg>
        </span>
        <span class="brand">SeriDays</span>
        <span class="line">คืนนี้ดูอะไรดี?</span>
      </div>
    </div>`;

  let timer;
  const stop = () => {
    host.remove();
    clearTimeout(timer);
    document.removeEventListener('pointerdown', stop, true);
    document.removeEventListener('keydown', stop, true);
    document.removeEventListener('visibilitychange', stop);
  };
  document.body.append(host);
  timer = setTimeout(stop, 1600);
  document.addEventListener('pointerdown', stop, { capture: true, passive: true });
  document.addEventListener('keydown', stop, true);
  document.addEventListener('visibilitychange', stop);
  const fade = host.animate([
    { opacity: 0 }, { opacity: .98, offset: .10 }, { opacity: .98, offset: .68 }, { opacity: 0 }
  ], { duration: 1460, fill: 'forwards' });
  stage.querySelector('.mark').animate([
    { opacity: 0, transform: 'translateY(11px) scale(.97)' },
    { opacity: 1, transform: 'translateY(0) scale(1)' }
  ], { duration: 420, delay: 75, easing: 'cubic-bezier(.2,.75,.3,1)', fill: 'both' });
  stage.querySelector('.beam').animate([
    { opacity: 0, transform: 'translateX(-70%)' }, { opacity: .9, offset: .33 },
    { opacity: 0, transform: 'translateX(66%)' }
  ], { duration: 950, delay: 125, easing: 'ease-out' });
  fade.addEventListener('finish', stop, { once: true });
})();
