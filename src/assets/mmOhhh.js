// «Ohhh!»: il momento del passaggio di livello, come nei giochi di ruolo. Una colonna di luce, raggi dorati,
// scintille che salgono e la scritta in alto. Si chiude da sola, o toccandola.

const el = (style, text) => {
  const e = document.createElement('div');
  Object.assign(e.style, style);
  if (text) e.textContent = text;
  return e;
};

export function ohhh({ level, name, lines }) {
  document.getElementById('mm-ohhh')?.remove();
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const root = el({ position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', zIndex: '2147483000', overflow: 'hidden', cursor: 'pointer', background: 'radial-gradient(ellipse at 50% 30%, rgba(120,53,15,.82), rgba(2,6,23,.93) 70%)', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '14vh', textAlign: 'center', userSelect: 'none', WebkitUserSelect: 'none' });
  root.id = 'mm-ohhh';
  root.setAttribute('role', 'status');
  const animate = (node, frames, options) => !calm && node.animate?.(frames, options);

  const rays = el({ position: 'absolute', left: 'calc(50% - 75vmax)', top: 'calc(24vh - 75vmax)', width: '150vmax', height: '150vmax', borderRadius: '50%', pointerEvents: 'none', background: 'repeating-conic-gradient(rgba(253,224,71,.20) 0deg 7deg, transparent 7deg 20deg)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 55%)', maskImage: 'radial-gradient(circle, #000 0%, transparent 55%)' });
  const beam = el({ position: 'absolute', left: 'calc(50% - 90px)', top: '0', bottom: '0', width: '180px', pointerEvents: 'none', transformOrigin: '50% 100%', background: 'linear-gradient(90deg, transparent, rgba(254,240,138,.55), rgba(255,255,255,.75), rgba(254,240,138,.55), transparent)', opacity: '.55', filter: 'blur(6px)' });
  root.append(rays, beam);
  animate(rays, [{ transform: 'rotate(0deg) scale(.3)', opacity: 0 }, { transform: 'rotate(30deg) scale(1)', opacity: 1, offset: 0.2 }, { transform: 'rotate(110deg) scale(1.05)', opacity: 1 }], { duration: 4600, easing: 'ease-out', fill: 'forwards' });
  animate(beam, [{ transform: 'scaleY(0) scaleX(.2)', opacity: 0 }, { transform: 'scaleY(1) scaleX(1.5)', opacity: 0.95, offset: 0.25 }, { transform: 'scaleY(1) scaleX(.7)', opacity: 0.35 }], { duration: 2600, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });

  const shout = el({ position: 'relative', fontFamily: 'Cinzel, serif', fontWeight: '900', fontSize: 'clamp(64px, 20vw, 170px)', lineHeight: '1', color: '#fde047', textShadow: '0 0 18px #f59e0b, 0 0 46px #f59e0b, 0 4px 0 #92400e' }, 'Ohhh!');
  const title = el({ position: 'relative', marginTop: '18px', fontFamily: 'Cinzel, serif', fontWeight: '800', fontSize: 'clamp(22px, 6vw, 40px)', color: '#fff', textShadow: '0 0 14px #f59e0b' }, '✨ Livello ' + level + ' ✨');
  const who = el({ position: 'relative', marginTop: '6px', fontSize: '16px', fontWeight: '700', color: '#fde68a', padding: '0 16px' }, name || '');
  root.append(shout, title, who);
  (lines || []).forEach((line, n) => {
    const row = el({ position: 'relative', marginTop: n ? '6px' : '18px', fontSize: '14px', fontWeight: '800', color: '#bbf7d0', padding: '0 16px' }, line);
    root.append(row);
    animate(row, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 500, delay: 900 + n * 200, fill: 'backwards' });
  });
  animate(shout, [{ transform: 'scale(.1) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1.3) rotate(3deg)', opacity: 1, offset: 0.55 }, { transform: 'scale(.94) rotate(-1deg)', offset: 0.75 }, { transform: 'scale(1) rotate(0deg)', opacity: 1 }], { duration: 850, easing: 'ease-out' });
  animate(shout, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.55)' }, { filter: 'brightness(1)' }], { duration: 900, delay: 850, iterations: 4 });
  animate(title, [{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 600, delay: 450, fill: 'backwards' });
  animate(who, [{ opacity: 0 }, { opacity: 1 }], { duration: 600, delay: 700, fill: 'backwards' });

  if (!calm)
    for (let n = 0; n < 48; n++) {
      const size = 10 + Math.random() * 22;
      const spark = el({ position: 'absolute', left: Math.random() * 100 + '%', bottom: '-40px', fontSize: size + 'px', color: ['#fde047', '#fff', '#fbbf24', '#a7f3d0'][n % 4], textShadow: '0 0 8px currentColor', pointerEvents: 'none' }, n % 3 ? '✦' : '✧');
      root.append(spark);
      animate(spark, [{ transform: 'translateY(0) rotate(0deg)', opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: 'translate(' + (Math.random() * 90 - 45) + 'px, -' + (55 + Math.random() * 55) + 'vh) rotate(260deg)', opacity: 0 }], { duration: 1600 + Math.random() * 1900, delay: Math.random() * 1700, fill: 'both', easing: 'ease-out' });
    }

  let gone = false;
  const close = () => {
    if (gone) return;
    gone = true;
    const fade = root.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' });
    setTimeout(() => root.remove(), fade ? 360 : 0);
  };
  root.addEventListener('click', close);
  document.body.append(root);
  setTimeout(close, 4600);
}
