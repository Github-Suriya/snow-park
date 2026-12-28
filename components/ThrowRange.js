import { useState, useEffect, useRef } from 'react';
import { launch } from './activities';

const spots = [
  [81, 54],
  [32, 60],
  [74, 70],
  [47, 49],
  [85, 62],
];
// Same normalized gravity as the room server.
const flight = 0.68;
function aimAt(x, y, origin) {
  return {
    x: origin,
    y: 1 - 36 / innerHeight,
    vx: (x / innerWidth - origin) / flight,
    vy: (y / innerHeight - 1 + 36 / innerHeight) / flight - 0.65 * flight,
  };
}
export default function ThrowRange({ engine, network, earn, pop }) {
  const [round, set] = useState({ hits: 0, shots: 0 });
  const [feedback, say] = useState('');
  const [origin, chooseBank] = useState(0.19);
  const ready = origin !== null;
  function reload() {
    const source = [0.19, 0.32, 0.09, 0.44, 0.57, 0.7, 0.82, 0.93].find((x) =>
      engine.current?.scoop(x * innerWidth, 11, false),
    );
    chooseBank(source ?? null);
  }
  const [point, aim] = useState(null);
  const busy = useRef(false),
    cancel = useRef(),
    timer = useRef();
  const complete = round.shots === 5;
  const [tx, ty] = spots[round.shots % 5];
  useEffect(() => {
    reload();
    const id = setInterval(() => {
      if (!busy.current && !document.querySelector('.guide path')) reload();
    }, 300);
    return () => {
      clearInterval(id);
      clearTimeout(timer.current);
      cancel.current?.();
    };
  }, [engine]);
  function fire(e) {
    if (busy.current || complete || e.button !== 0) return;
    if (!ready || !engine.current.scoop(origin * innerWidth, 11, true)) {
      reload();
      return;
    }
    busy.current = true;
    const shot = aimAt(e.clientX, e.clientY, origin);
    aim(null);
    say('In flight…');
    pop(155);
    network.current?.(shot);
    cancel.current = launch(
      shot,
      (hit, broken) => {
        if (hit) {
          if (!broken) earn('target');
          pop(760);
        } else pop(95);
        say(broken ? 'Snowman smashed! +1' : hit ? 'Hit! +1' : 'Miss');
        timer.current = setTimeout(() => {
          set((r) => ({ hits: r.hits + Number(hit), shots: r.shots + 1 }));
          busy.current = false;
          reload();
          say('');
        }, 680);
      },
      (x, y) => engine.current?.smashAt(x, y),
    );
  }
  const x = point?.x ?? 0,
    y = point?.y ?? 0;
  return (
    <>
      <div
        className="surface range"
        onPointerMove={(e) => {
          if (!busy.current && !complete) aim({ x: e.clientX, y: e.clientY });
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          aim({ x: e.clientX, y: e.clientY });
        }}
        onPointerUp={fire}
        onPointerCancel={() => aim(null)}
        onPointerLeave={() => aim(null)}
      />
      {!complete && (
        <>
          <div className="bullseye" style={{ left: tx + '%', top: ty + '%' }} />
          <div
            style={{ left: (origin ?? 0.19) * 100 + '%' }}
            className={'launcher ' + (ready ? '' : 'empty')}
          />
          {point && ready && !busy.current && (
            <svg className="guide">
              <path
                d={`M ${innerWidth * origin} ${innerHeight - 36} Q ${(innerWidth * origin + x) / 2} ${(innerHeight - 36 + y) / 2 - 0.325 * flight ** 2 * innerHeight} ${x} ${y}`}
                stroke="#194d79"
                strokeWidth="5"
                strokeDasharray="1 12"
                strokeLinecap="round"
                fill="none"
              />
              <circle
                cx={x}
                cy={y}
                r="10"
                fill="none"
                stroke="#183a54"
                strokeWidth="2"
              />
            </svg>
          )}
        </>
      )}
      <div className="score" role="status">
        {complete ? (
          <>
            <strong>{round.hits} of 5 hits</strong>
            <button
              onClick={() => {
                set({ hits: 0, shots: 0 });
                say('');
                aim(null);
              }}
            >
              Play again
            </button>
          </>
        ) : (
          <>
            <strong>Shot {round.shots + 1}/5</strong> · {round.hits}{' '}
            {round.hits === 1 ? 'hit' : 'hits'}
            <b>
              {!ready && !busy.current ? 'Low snow · Use More snow' : feedback}
            </b>
          </>
        )}
      </div>
    </>
  );
}
