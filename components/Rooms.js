import validScene from '../scene.cjs';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MousePointer2 } from 'lucide-react';
import { launch } from './activities';
const names = ['', 'Fox', 'Owl', 'Hare', 'Bear'];
const colors = ['', '#ba4132', '#1762a1', '#11735a', '#843dae'];
export default function Rooms({
  visible,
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
  const retry = useRef();
  const [message, info] = useState('');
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
  function connect(invite, started = Date.now()) {
    info('Connecting to Snow Park…');
    let ws;
    try {
      const url = new URL(host);
      if (!['ws:', 'wss:'].includes(url.protocol)) throw Error();
      ws = new WebSocket(url);
    } catch {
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
    const move = (e) => {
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
        online(true);
        choose('Build');
        toast('Room ' + d.code + ' · Share this code with friends');
        network.current = (shot) => send({ ...shot, type: 'shot' });
        window.addEventListener('pointermove', move);
        interval = setInterval(() => {
          if (!engine.current) return;
          const { balls, snowmen, strokes } = engine.current.snapshot();
          const scene = {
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
        list(d.list);
        for (const id of guests.keys())
          if (!d.list.some((p) => p.id === id)) guests.delete(id);
      }
      if (d.type === 'scene' && validScene(d.scene)) guests.set(d.id, d.scene);
      if (d.type === 'scene' || d.type === 'players')
        engine.current?.visitors([...guests.values()]);
      if (d.type === 'shot') launch(d);
      if (d.type === 'hit')
        toast(names[d.from] + ' hit ' + names[d.to] + '! +1');
    };
    ws.onclose = (e) => {
      window.removeEventListener('pointermove', move);
      clearInterval(interval);
      clearInterval(cursorTimer);
      if (!joined && e.code === 1006 && Date.now() - started < 85000) {
        retry.current = setTimeout(() => connect(invite, started), 3500);
        return;
      }
      info(
        e.reason ||
          (e.code === 1000 ? '' : 'Connection lost. Try joining again.'),
      );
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
                  socket.current.send(
                    JSON.stringify({ type: 'battle', active: !me?.battle }),
                  );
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
      {players
        .filter((p) => p.id !== self?.id)
        .map((p) => (
          <span
            key={p.id}
            className="visitor"
            style={{
              left: p.x * 100 + '%',
              top: p.y * 100 + '%',
              color: colors[p.id],
            }}
          >
            <MousePointer2 fill="currentColor" />
            {names[p.id]} {p.battle ? '⚔ ' + p.score : ''}
          </span>
        ))}
    </>
  );
}
