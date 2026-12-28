import { useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
export const names = ['', 'Fox', 'Owl', 'Hare', 'Bear'];
export const colors = ['', '#bb492b', '#20669e', '#0a7869', '#8141a1'];

function Animal({ id }) {
  const fur = ['', '#ff913e', '#77badd', '#fffaf1', '#bc805a'][id];
  const ink = '#193856';
  return (
    <svg viewBox="0 0 86 94" aria-hidden="true" className="critter">
      <ellipse cx="43" cy="89" rx="28" ry="4" fill="#22436a" opacity=".2" />
      <g className="bob" strokeLinejoin="round" strokeWidth="2.4" stroke={ink}>
        {[25, 61].map((x) => (
          <ellipse key={x} cx={x} cy="83" rx="10" ry="6" fill={ink} />
        ))}
        <rect x="20" y="48" width="46" height="36" rx="17" fill={colors[id]} />
        <path d="M43 62v20" opacity=".4" />
        {[1, -1].map((i) => (
          <g key={i} transform={'translate(43 0) scale(' + i + ' 1)'}>
            <ellipse
              cx="26"
              cy="70"
              rx="8"
              ry="11"
              fill={colors[id]}
              transform="rotate(-30 26 70)"
            />
            {id === 4 ? (
              <circle cx="21" cy="26" r="11" fill={fur} />
            ) : id === 3 ? (
              <>
                <ellipse
                  cx="13"
                  cy="20"
                  rx="8"
                  ry="18"
                  fill={fur}
                  transform="rotate(12 13 20)"
                />
                <ellipse
                  cx="14"
                  cy="17"
                  rx="3"
                  ry="10"
                  fill="#ffa6ac"
                  stroke="none"
                />
              </>
            ) : (
              <path
                d={id === 1 ? 'M7 26L26 6L29 38Z' : 'M10 25L30 16L27 40Z'}
                fill={fur}
              />
            )}
          </g>
        ))}
        <path d="M25 58Q43 65 61 58L64 65Q43 74 22 65Z" fill="#ffcf56" />
        <path d="M13 43C13 12 73 12 73 43Q78 64 43 64Q8 64 13 43" fill={fur} />
        {id === 1 && (
          <path
            d="M14 43Q34 41 43 54Q53 41 72 43Q70 62 43 62Q16 62 14 43"
            fill="#fff6de"
            stroke="none"
          />
        )}
        {id === 4 && (
          <ellipse
            cx="43"
            cy="52"
            rx="13"
            ry="9"
            fill="#ffe6bc"
            stroke="none"
          />
        )}
        {[30, 56].map((x) => (
          <g key={x} stroke="none">
            {id === 2 && <circle cx={x} cy="42" r="12" fill="#fff" />}
            <ellipse
              cx={x}
              cy="43"
              rx="4.6"
              ry="5.8"
              className="blink"
              fill="#142f47"
            />
            <circle cx={x - 1} cy="41" r="1.8" fill="white" />
            <ellipse
              cx={x + (x === 30 ? -6 : 6)}
              cy="51"
              rx="4.2"
              ry="2.6"
              fill="#ff8882"
            />
          </g>
        ))}
        <path
          d={
            id === 2
              ? 'M38 47L43 54L48 47Q43 43 38 47'
              : 'M39 49Q43 47 47 49Q43 56 39 49'
          }
          fill={id === 2 ? '#ffab28' : ink}
          stroke="none"
        />
        {id !== 2 && (
          <path
            d="M38 54Q43 59 48 54"
            strokeWidth="1.6"
            fill="none"
            strokeLinecap="round"
          />
        )}
      </g>
    </svg>
  );
}
function Health({ hp = 3 }) {
  return (
    <span
      className="hp"
      role="meter"
      aria-label="Health"
      aria-valuenow={hp}
      aria-valuemin="0"
      aria-valuemax="3"
    >
      {[1, 2, 3].map((n) => (
        <i
          key={n}
          style={{
            background: n > hp ? '#62788d' : hp === 1 ? '#ff7462' : '#65ebae',
          }}
        />
      ))}
    </span>
  );
}
export function impact(d) {
  const target = document.querySelector(
    '[data-player="' + d.to + '"] .critter',
  );
  target?.animate(
    {
      rotate: ['0deg', '16deg', '-14deg', '6deg', '0deg'],
      scale: [1, 0.78, 1.1, 1],
    },
    { duration: 450 },
  );
  const burst = document.createElement('div');
  burst.className = 'splat';
  burst.style.left = d.x * 100 + '%';
  burst.style.top = d.y * 100 + '%';
  burst.textContent = d.hp ? '−1' : 'Frozen!';
  document.querySelector('.workshop')?.append(burst);
  for (let i = 0; i < 16; i++) {
    const flake = document.createElement('i');
    burst.append(flake);
    flake.animate(
      {
        transform: [
          'none',
          'translate(' +
            Math.cos(i * 2.4) * (38 + i * 2) +
            'px,' +
            Math.sin(i * 2.4) * (38 + i * 2) +
            'px)',
        ],
        opacity: [1, 0],
      },
      { duration: 530 },
    );
  }
  setTimeout(() => burst.remove(), 900);
}
export default function Battle({
  players,
  me,
  active,
  send,
  engine,
  toast,
  pop,
}) {
  const drag = useRef(),
    last = useRef(0);
  const [small, fold] = useState(false);
  const ranked = [...players].sort((a, b) => b.score - a.score || a.id - b.id);
  const nearby = players.some((p) => p.battle && p.id !== me.id);
  function action(e) {
    if (!me.hp || e.button !== 0) return;
    const x = e.clientX / innerWidth,
      y = e.clientY / innerHeight;
    if (Math.hypot((x - me.x) * innerWidth, (y - me.y) * innerHeight) < 40) {
      drag.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (!nearby) return toast('Ask a friend to join battle');
    if (Date.now() - last.current < 550) return;
    if (!engine.current.scoop(me.x * innerWidth, 11, true))
      return toast('Low snow · Move or use More snow');
    last.current = Date.now();
    send({ type: 'aim', x, y });
    pop(145);
  }
  function move(e) {
    if (drag.current === e.pointerId && me.hp)
      send({
        type: 'move',
        x: e.clientX / innerWidth,
        y: e.clientY / innerHeight,
      });
  }
  return (
    <>
      {active && (
        <div
          className="surface duel"
          onPointerDown={action}
          onPointerMove={move}
          onPointerUp={(e) => {
            move(e);
            drag.current = null;
          }}
          onPointerCancel={() => (drag.current = null)}
        />
      )}
      <aside
        className={'ranks ' + (small ? 'compact' : '')}
        aria-label="Live scoreboard"
      >
        <button aria-expanded={!small} onClick={() => fold(!small)}>
          <Trophy size={15} /> Scoreboard <span>{small ? '+' : '−'}</span>
        </button>
        {!small &&
          ranked.map((p) => (
            <div key={p.id} className="rank" style={{ '--team': colors[p.id] }}>
              <Animal id={p.id} />
              <strong>
                {names[p.id]}
                {me.id === p.id ? ' · You' : ''}
              </strong>
              {p.battle ? <Health hp={p.hp} /> : <small>Build</small>}
              <b>{p.score}</b>
            </div>
          ))}
      </aside>
      {players.map((p) => (
        <div
          key={p.id}
          data-player={p.id}
          className={
            (p.id === me.id ? 'mine' : 'visitor') +
            ' racer ' +
            (p.hp === 0 ? 'frozen' : '') +
            (p.battle ? ' fighter' : ' builder')
          }
          style={{
            left: p.x * 100 + '%',
            top: p.y * 100 + '%',
            '--team': colors[p.id],
          }}
        >
          <span className="nametag">
            {p.hp === 0 ? 'Frozen' : p.id === me.id ? 'You' : names[p.id]}
            {p.battle && <Health hp={p.hp} />}
          </span>
          <Animal id={p.id} />
        </div>
      ))}
      {active && (
        <span className="duelTip">
          {!me.hp
            ? 'Frozen · Back in 3 seconds'
            : !nearby
              ? 'Waiting for another battler…'
              : 'Drag your animal to dodge · Tap a rival to throw'}
        </span>
      )}
    </>
  );
}
