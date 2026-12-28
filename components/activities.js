function ball(x, y, size = 19) {
  const el = document.createElement('i');
  el.className = 'powder';
  Object.assign(el.style, {
    left: x + 'px',
    top: y + 'px',
    width: size + 'px',
    height: size + 'px',
  });
  document.querySelector('.game-root').append(el);
  return el;
}
export function launch({ x, y, vx, vy }, finish, smash) {
  const el = ball(x * innerWidth, y * innerHeight, 23);
  const start = performance.now();
  let previous = 0;
  function frame(now) {
    if (!el.isConnected) return;
    const time = Math.min(2, Math.max(0, (now - start) / 1000));
    const target = finish && document.querySelector('.bullseye');
    const rect = target?.getBoundingClientRect();
    // Check the full flight between animation frames, including slow devices.
    for (let t = previous; ; t = Math.min(time, t + 0.006)) {
      const px = (x + vx * t) * innerWidth,
        py = (y + vy * t + 0.65 * t * t) * innerHeight;
      const distance = rect
        ? Math.hypot(
            px - rect.left - rect.width / 2,
            py - rect.top - rect.height / 2,
          )
        : Infinity;
      const broken = t > 0.06 && smash?.(px, py);
      const hit = broken || (rect && distance < rect.width / 2 + 10);
      if (hit || py > innerHeight || px < 0 || px > innerWidth || t >= 2) {
        el.remove();
        if (hit) {
          if (!broken)
            target.animate({ scale: [1, 1.25, 0.9, 1] }, { duration: 360 });
          for (let i = 0; i < 15; i++) {
            const p = ball(px, py, 5 + (i % 5));
            p.animate(
              {
                transform: [
                  'none',
                  'translate(' +
                    Math.cos(i * 2.4) * 48 +
                    'px,' +
                    Math.sin(i * 2.4) * 48 +
                    'px)',
                ],
                opacity: [1, 0],
              },
              { duration: 460 },
            ).onfinish = () => p.remove();
          }
        }
        finish?.(!!hit, broken);
        return;
      }
      if (t >= time) {
        el.style.left = px + 'px';
        el.style.top = py + 'px';
        break;
      }
    }
    previous = time;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return () => {
    el.remove();
    finish = null;
  };
}
function rattle(el) {
  el.animate(
    { translate: ['0', '-8px', '7px', '-4px', '2px', '0'] },
    { duration: 470 },
  );
}
export function playObject(x, y, engine, earn, pop) {
  for (const name of ['slide', 'swings', 'trees-left', 'trees-right']) {
    const node = document.getElementById('pg-' + name);
    const r = node.getBoundingClientRect();
    if (x < r.left - 6 || x > r.right + 6 || y < r.top - 8 || y > r.bottom + 8)
      continue;
    pop(240);
    if (name === 'slide') {
      const endX = r.left + r.width * 0.14;
      const el = ball(0, 0);
      el.animate(
        [
          [0.58, 0.21],
          [0.49, 0.28],
          [0.4, 0.5],
          [0.3, 0.73],
          [0.14, 0.94],
        ].map(([a, b]) => ({
          left: r.left + a * r.width + 'px',
          top: r.top + b * r.height + 'px',
        })),
        { duration: 780, easing: 'ease-in', fill: 'forwards' },
      ).onfinish = () => {
        el.remove();
        engine.drop(endX, r.bottom);
        earn('slide');
      };
    } else if (name === 'swings') {
      for (const seat of node.querySelectorAll('.swing-seat-group'))
        seat.animate(
          {
            transform: [0, 38, -31, 24, -18, 12, -7, 0].map(
              (a) => 'rotate(' + a + 'deg)',
            ),
          },
          { duration: 3300, easing: 'ease-in-out' },
        );
    } else {
      rattle(node);
      earn('trees');
      for (let i = 0; i < 24; i++) {
        const el = ball(
          r.left + Math.random() * r.width,
          r.top + Math.random() * r.height * 0.6,
          4 + Math.random() * 8,
        );
        el.animate(
          { translate: ['0', '0 ' + r.height + 'px'], opacity: [1, 0] },
          { duration: 550 + Math.random() * 850, easing: 'ease-in' },
        ).onfinish = () => el.remove();
      }
      engine.drop(r.left + r.width / 2, r.bottom - 25);
    }
    return;
  }
}
