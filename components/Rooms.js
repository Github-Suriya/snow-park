import validScene from '../scene.cjs';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Battle, { names, colors, impact } from './Battle';
import { launch } from './activities';
export default function Rooms({
  visible,
  tool,
  panelOpen,
  setBattle,
  pop,
  engine,
  network,
  online,
  toast,
  choose,
}) {
  const [host, setHost] = useState(process.env.NEXT_PUBLIC_ROOM_URL || '');
  const [code, setCode] = useState(''),
    [self, identify] = useState(null),
    [players, list] = useState([]);
  const [busy, wait] = useState(false),
    [panel, target] = useState(null);
  const socket = useRef();
  const fight = useRef(false),
    channel = useRef(),
    sound = useRef(pop);
  sound.current = pop;
  useEffect(() => {
    if (tool !== 'Throw' && fight.current)
      channel.current?.({ type: 'battle', active: false });
  }, [tool]);
  const retry = useRef(),
    cancelled = useRef(false);
  const [message, info] = useState('');
  function cancelConnect() {
    cancelled.current = true;
    clearTimeout(retry.current);
    socket.current?.close(1000);
    wait(false);
    info('');
  }
  useEffect(() => {
    const invite = location.hash.slice(1).toUpperCase();
    if (/^[0-9A-F]{6}$/.test(invite)) setCode(invite);
  }, []);
  useEffect(() => {
    target(visible ? document.getElementById('room-panel') : null);
  }, [visible]);
  useEffect(() => {
    if (!host && location.hostname === 'github-suriya.github.io')
      setHost('wss://jiljilcabs.in/snowpark-rooms/');
    else if (!host && location.protocol === 'http:')
      setHost('ws://' + location.hostname + ':8787');
    return () => {
      clearTimeout(retry.current);
      socket.current?.close(1000);
    };
  }, []);
  function connect(invite, started = Date.now(), attempt = 1) {
    cancelled.current = false;
    clearTimeout(retry.current);
    info(
      attempt > 1
        ? `Still connecting… retrying (attempt ${attempt})`
        : 'Connecting to Snow Park…',
    );
    let ws;
    try {
      const url = new URL(host);
      if (!['ws:', 'wss:'].includes(url.protocol)) throw Error();
      ws = new WebSocket(url);
    } catch {
      wait(false);
      return info('Enter a valid room server address');
    }
    socket.current = ws;
    wait(true);
    let joined = false;
    const guests = new Map();
    let last = '',
      interval,
      pendingMove;
    const send = (data) => {
      if (ws.readyState === 1) ws.send(JSON.stringify(data));
    };
    const shots = new Map();
    let myId,
      roster = [],
      legacy = false,
      revive,
      participating = false;
    const life = new Map();
    function refresh() {
      list(
        roster.map((p) => {
          const hp = p.hp ?? life.get(p.id) ?? 3;
          return {
            ...p,
            hp,
            battle: p.battle || (!hp && (p.id !== myId || participating)),
          };
        }),
      );
    }
    function displayShot(d) {
      const key = d.shotId ?? 'legacy-' + performance.now();
      const stop = launch(d);
      shots.set(key, stop);
      setTimeout(() => shots.delete(key), 2200);
    }
    channel.current = (d) => {
      if (d.type === 'battle') {
        participating = d.active;
        if (legacy && d.active) {
          send({
            type: 'move',
            x: [0, 0.2, 0.8, 0.35, 0.65][myId],
            y: myId <= 2 ? 0.65 : 0.82,
          });
          if (life.get(myId) === 0) return;
        }
      }
      if (d.type === 'aim') d.view = engine.current.view();
      if (d.type === 'aim' && legacy) {
        const me = roster.find((p) => p.id === myId);
        if (!me?.battle) return;
        const shot = {
          type: 'shot',
          x: me.x,
          y: me.y,
          vx: (d.x - me.x) / 0.55,
          vy: (d.y - me.y) / 0.55 - 0.65 * 0.55,
        };
        send(shot);
        displayShot(shot);
        return;
      }
      if (d.type === 'move')
        pendingMove = {
          x: Math.min(0.93, Math.max(0.07, d.x)),
          y: Math.min(0.91, Math.max(0.48, d.y)),
        };
      else send(d);
    };
    const move = (e) => {
      if (fight.current || e.target.closest?.('button,.sheet,.dock,header'))
        return;
      pendingMove = { x: e.clientX / innerWidth, y: e.clientY / innerHeight };
    };
    const cursorTimer = setInterval(() => {
      if (!pendingMove) return;
      send({ type: 'move', ...pendingMove });
      pendingMove = null;
    }, 55);
    ws.onopen = () => send({ type: 'join', code: invite });
    ws.onmessage = (event) => {
      const d = JSON.parse(event.data);
      if (d.type === 'joined') {
        wait(false);
        joined = true;
        info('');
        identify(d);
        myId = d.id;
        online(true);
        choose('Build');
        toast('Room ' + d.code + ' · Share this code with friends');
        network.current = (shot) => send({ ...shot, type: 'shot' });
        window.addEventListener('pointermove', move);
        interval = setInterval(() => {
          if (!engine.current) return;
          const { balls, snowmen, strokes } = engine.current.snapshot();
          const scene = {
            hp: life.get(myId) ?? 3,
            balls: balls.slice(-100),
            snowmen: snowmen.slice(-60),
            strokes: strokes.slice(-20).map((l) => ({
              ...l,
              points: l.points
                .filter((_, i) => i % 3 === 0)
                .map((a) => a.map((v) => +v.toFixed(4))),
            })),
          };
          const msg = JSON.stringify({ type: 'scene', scene }, (_, v) =>
            typeof v === 'number' ? +v.toFixed(4) : v,
          );
          if (
            msg !== last &&
            ws.readyState === 1 &&
            ws.bufferedAmount < 100000
          ) {
            ws.send(msg);
            last = msg;
          }
        }, 250);
      }
      if (d.type === 'players') {
        roster = d.list;
        legacy = roster[0]?.hp === undefined;
        for (const id of life.keys())
          if (!roster.some((p) => p.id === id)) life.delete(id);
        refresh();
        const active = legacy
          ? participating
          : !!d.list.find((p) => p.id === myId)?.battle;
        if (active !== fight.current) {
          pendingMove = null;
          fight.current = active;
          setBattle(active);
        }
        for (const id of guests.keys())
          if (!d.list.some((p) => p.id === id)) guests.delete(id);
      }
      if (d.type === 'scene' && validScene(d.scene)) {
        guests.set(d.id, d.scene);
        if ([0, 1, 2, 3].includes(d.scene.hp)) {
          life.set(d.id, d.scene.hp);
          if (legacy) refresh();
        }
      }
      if (d.type === 'scene' || d.type === 'players')
        engine.current?.visitors([...guests.values()]);
      if (d.type === 'shot') displayShot(d);
      if (d.type === 'shatter') {
        shots.get(d.shotId)?.();
        if (d.owner === myId) engine.current?.smashId(d.id);
        else {
          const scene = guests.get(d.owner);
          if (scene) {
            engine.current?.burst(scene.snowmen.find((m) => m.id === d.id));
            scene.snowmen = scene.snowmen.filter((m) => m.id !== d.id);
          }
        }
        sound.current(240);
        toast(names[d.owner] + '’s snowman broke apart!');
      }
      if (d.type === 'hit') {
        if (legacy) {
          const victim = roster.find((p) => p.id === d.to);
          if (!victim) return;
          d.x = victim.x;
          d.y = victim.y;
          d.hp = Math.max(0, (life.get(d.to) ?? 3) - 1);
          life.set(d.to, d.hp);
          if (d.to === myId) {
            last = '';
            if (!d.hp) {
              send({ type: 'battle', active: false });
              clearTimeout(revive);
              revive = setTimeout(() => {
                life.set(myId, 3);
                last = '';
                refresh();
                if (participating) send({ type: 'battle', active: true });
              }, 3000);
            }
          }
          refresh();
          const first = shots.keys().next().value;
          shots.get(first)?.();
          shots.delete(first);
        } else shots.get(d.shotId)?.();
        impact(d);
        sound.current(d.to === myId ? 110 : 740);
        toast(names[d.from] + ' hit ' + names[d.to] + '! +1');
      }
    };
    ws.onclose = (e) => {
      window.removeEventListener('pointermove', move);
      clearTimeout(revive);
      clearInterval(interval);
      clearInterval(cursorTimer);
      if (
        !joined &&
        !cancelled.current &&
        e.code === 1006 &&
        Date.now() - started < 85000
      ) {
        retry.current = setTimeout(
          () => connect(invite, started, attempt + 1),
          3500,
        );
        return;
      }
      if (!cancelled.current && invite && e.code !== 1000) setCode(invite);
      const reason =
        e.reason ||
        (e.code === 4001
          ? 'Room not found or full.'
          : e.code === 1000
            ? ''
            : 'Connection lost. Try joining again.');
      info(cancelled.current ? '' : reason);
      fight.current = false;
      setBattle(false);
      shots.forEach((stop) => stop());
      network.current = null;
      engine.current?.visitors([]);
      online(false);
      wait(false);
      identify(null);
      list([]);
      toast(
        e.reason ||
          (e.code === 1000 ? 'Left room' : 'Disconnected · Check room server'),
      );
    };
  }
  const me = players.find((p) => p.id === self?.id);
  return (
    <>
      {panel &&
        visible &&
        createPortal(
          self ? (
            <>
              <strong>
                Room {self.code} · You are {names[self.id]}
              </strong>
              <p>
                Share this code with up to three friends. Everyone edits their
                own creations.
              </p>
              {players.map((p) => (
                <p key={p.id} style={{ color: colors[p.id] }}>
                  {names[p.id]} · {p.battle ? 'Battle' : 'Building'} · {p.score}{' '}
                  hits
                </p>
              ))}
              <button
                onClick={() => {
                  channel.current({ type: 'battle', active: !me?.battle });
                  choose(me?.battle ? 'Build' : 'Throw');
                }}
              >
                {me?.battle ? 'Stop battle' : 'Join battle'}
              </button>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      location.origin + location.pathname + '#' + self.code,
                    );
                    toast('Invite link copied');
                  } catch {
                    toast('Share room code ' + self.code);
                  }
                }}
              >
                Copy invite link
              </button>
              <button onClick={() => socket.current.close(1000)}>
                Leave room
              </button>
            </>
          ) : (
            <>
              <p>
                Invite friends to build side by side. Your drawings and
                creations will be visible in the room.
              </p>
              {message && <p role="status">{message}</p>}
              {busy && (
                <button type="button" onClick={cancelConnect}>
                  Cancel
                </button>
              )}
              {!process.env.NEXT_PUBLIC_ROOM_URL &&
                location.hostname !== 'github-suriya.github.io' && (
                  <label>
                    Room server
                    <input
                      value={host}
                      placeholder="wss://…"
                      onChange={(e) => setHost(e.target.value)}
                    />
                  </label>
                )}
              <button disabled={busy} onClick={() => connect('')}>
                Create room
              </button>
              <input
                aria-label="Room code"
                placeholder="Six-character code"
                disabled={busy}
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.trim().toUpperCase())}
              />
              <button
                disabled={busy || code.length !== 6}
                onClick={() => connect(code)}
              >
                Join room
              </button>
            </>
          ),
          panel,
        )}
      {self && (
        <div className="roomtag">
          {self.code} · {players.length}/4{' '}
          {me?.battle
            ? ' · ' + me.score + (me.score === 1 ? ' hit' : ' hits')
            : ''}
        </div>
      )}
      {me && (
        <Battle
          {...{ players, me, engine, toast, pop }}
          send={channel.current}
          active={me.battle && tool === 'Throw' && !panelOpen}
        />
      )}
    </>
  );
}
