import { useEffect, useRef, useState } from 'react';
import {
  Hand,
  Snowflake,
  Palette,
  Brush,
  Trees,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  X,
  Trophy,
  Undo2,
} from 'lucide-react';
import Rooms from './Rooms';
import { launch, playObject } from './activities';

const tools = {
  Build: Hand,
  Play: Trees,
  Throw: Snowflake,
  Style: Palette,
  Paint: Brush,
};
const colors = ['#d84840', '#ef9223', '#16856e', '#286ac2', '#8d50bc'];
const tasks = {
  trees: 'Shake a tree',
  slide: 'Ride the slide',
  pet: 'Meet a friend',
  build: 'Build a snowman',
  target: 'Hit the target',
};
const times = ['Day', 'Sunset', 'Night', 'Dawn'];
export default function Workshop({ engine, tool, setTool, hud }) {
  const [panel, open] = useState('');
  const [color, dye] = useState(colors[0]),
    [hat, wear] = useState(2);
  const [map, travel] = useState('Park'),
    [time, setTime] = useState('Day'),
    [cycle, auto] = useState(false);
  const [sound, mute] = useState(true),
    [done, mark] = useState([]),
    [notice, tell] = useState('');
  const [pet, hop] = useState(0),
    [room, online] = useState(false);
  const audio = useRef(),
    timer = useRef(),
    gesture = useRef(),
    network = useRef();
  function toast(msg) {
    tell(msg);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => tell(''), 2300);
  }
  function earn(key) {
    if (done.includes(key)) return;
    mark((old) => [...new Set([...old, key])]);
    toast('★  ' + tasks[key] + '  ·  +10 stars');
  }
  function pop(freq = 420) {
    if (!sound || !window.AudioContext) return;
    const ctx = (audio.current ??= new AudioContext());
    if (ctx.state === 'suspended') ctx.resume();
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime;
    osc.frequency.value = freq;
    osc.frequency.exponentialRampToValueAtTime(freq * 1.65, t + 0.1);
    gain.gain.value = 0.065;
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(t + 0.18);
  }
  useEffect(
    () => () => {
      audio.current?.close();
      clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    engine.current?.mode(tool === 'Build' && !panel);
  }, [tool, panel, engine]);
  useEffect(() => {
    engine.current?.style({ color, hat });
  }, [color, hat, engine, tool]);
  useEffect(() => {
    if (hud.snowmenCount) {
      earn('build');
      pop(720);
    }
  }, [hud.snowmenCount]);
  useEffect(() => {
    if (!cycle) return;
    const id = setInterval(
      () => setTime((t) => times[(times.indexOf(t) + 1) % 4]),
      30000,
    );
    return () => clearInterval(id);
  }, [cycle]);
  useEffect(() => {
    const root = document.querySelector('.game-root');
    engine.current?.setIce(map === 'Lake');
    root.dataset.map = map;
    root.dataset.time = time;
  }, [time, map]);
  function choose(name) {
    open('');
    setTool(name);
    pop();
  }
  function toggle(name) {
    open(panel === name ? '' : name);
    pop();
  }
  function save(load) {
    try {
      if (load) {
        const data = JSON.parse(localStorage.getItem('park-v1'));
        if (!data) return toast('Save a park first');
        if (!confirm('Replace your creations with the saved park?')) return;
        engine.current.restore(data.scene);
        travel(data.map);
        setTime(data.time);
        mark(data.done);
      } else
        localStorage.setItem(
          'park-v1',
          JSON.stringify({ map, time, done, scene: engine.current.snapshot() }),
        );
      toast(load ? 'Park restored' : 'Saved on this device');
      open('');
    } catch {
      toast('Could not access saved park');
    }
  }
  function start(e) {
    if (panel) {
      open('');
      return;
    }
    const x = e.clientX,
      y = e.clientY;
    if (tool === 'Style') {
      if (engine.current.style({ color, hat }, x, y)) pop();
      else toast('Tap a snowman or build one with this look');
    }
    if (tool === 'Play') playObject(x, y, engine.current, earn, pop);
    if (tool === 'Paint' || tool === 'Throw') {
      e.currentTarget.setPointerCapture(e.pointerId);
      const points = [[x / innerWidth, y / innerHeight]];
      gesture.current = { id: e.pointerId, x, y, points };
      if (tool === 'Paint') engine.current.ink({ color, points });
    }
  }
  function move(e) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (tool === 'Paint' && g.points.length < 400)
      g.points.push([e.clientX / innerWidth, e.clientY / innerHeight]);
    if (tool === 'Throw') {
      const line = document.querySelector('.aim');
      line?.setAttribute(
        'd',
        'M' +
          g.x +
          ' ' +
          g.y +
          ' l' +
          (g.x - e.clientX) +
          ' ' +
          (g.y - e.clientY),
      );
    }
  }
  function end(e) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    if (tool !== 'Throw') return;
    document.querySelector('.aim')?.removeAttribute('d');
    const shot = {
      x: g.x / innerWidth,
      y: g.y / innerHeight,
      vx: (3 * (g.x - e.clientX)) / innerWidth,
      vy: (3 * (g.y - e.clientY)) / innerHeight,
    };
    network.current?.(shot);
    launch(shot, () => {
      earn('target');
      pop(800);
    });
    pop(145);
  }
  return (
    <div className="workshop">
      {(tool !== 'Build' || panel) && (
        <div
          className="surface"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={() => (gesture.current = null)}
        />
      )}
      {tool === 'Throw' && (
        <>
          <svg className="guide">
            <path
              className="aim"
              stroke="#215583"
              strokeWidth="4"
              strokeDasharray="3 7"
            />
          </svg>
          <div className="bullseye" />
        </>
      )}
      <button
        className="buddy"
        aria-label="Pet animal"
        style={{ left: [52, 65, 32][pet] + '%' }}
        onClick={() => {
          hop((pet + 1) % 3);
          earn('pet');
          pop(640);
        }}
      >
        {map === 'Lake' ? '🐧' : map === 'Village' ? '🐿️' : '🐇'}
      </button>
      <nav className="dock" aria-label="Park tools">
        {Object.entries(tools).map(([name, Icon]) => (
          <button
            key={name}
            aria-pressed={tool === name}
            onClick={() => choose(name)}
          >
            <Icon />
            {name}
          </button>
        ))}
        <button
          aria-pressed={panel === 'Friends' || room}
          onClick={() => toggle('Friends')}
        >
          <Users />
          Friends
        </button>
        <button aria-pressed={panel === 'Park'} onClick={() => toggle('Park')}>
          <SlidersHorizontal />
          Park
        </button>
      </nav>
      {!panel && ['Style', 'Paint'].includes(tool) && (
        <div className="swatches">
          {colors.map((c) => (
            <button
              key={c}
              aria-label={'Color ' + c}
              style={{ background: c }}
              aria-pressed={color === c}
              onClick={() => dye(c)}
            />
          ))}
          {tool === 'Paint' ? (
            <button
              aria-label="Undo stroke"
              onClick={() => engine.current.undoInk()}
            >
              <Undo2 />
            </button>
          ) : (
            ['None', 'Top hat', 'Beanie'].map((v, i) => (
              <button key={v} aria-pressed={hat === i} onClick={() => wear(i)}>
                {v}
              </button>
            ))
          )}
        </div>
      )}
      <div className="extras">
        <button onClick={() => toggle('Missions')}>
          <Trophy size={17} /> {done.length * 10}
        </button>
        <button
          aria-label="Sound"
          aria-pressed={sound}
          onClick={() => mute(!sound)}
        >
          {sound ? <Volume2 /> : <VolumeX />}
        </button>
      </div>
      {panel && (
        <section className="sheet">
          <button aria-label="Close" className="close" onClick={() => open('')}>
            <X />
          </button>
          <h2>{panel}</h2>
          {panel === 'Missions' && (
            <>
              {Object.entries(tasks).map(([key, v]) => (
                <p key={key}>
                  {done.includes(key) ? '⭐' : '○'} {v}
                </p>
              ))}
              {done.length === 5 && <strong>🏆 Park explorer</strong>}
            </>
          )}
          {panel === 'Park' && (
            <>
              <h3>Playground</h3>
              {['Park', 'Lake', 'Village'].map((v) => (
                <button
                  key={v}
                  aria-pressed={map === v}
                  onClick={() => travel(v)}
                >
                  {v}
                </button>
              ))}
              <h3>Sky</h3>
              {times.map((v) => (
                <button
                  key={v}
                  aria-pressed={time === v}
                  onClick={() => {
                    setTime(v);
                    auto(false);
                  }}
                >
                  {v}
                </button>
              ))}
              <button aria-pressed={cycle} onClick={() => auto(!cycle)}>
                Auto cycle {cycle ? 'on' : 'off'}
              </button>
              <h3>On this device</h3>
              <button onClick={() => save(false)}>Save park</button>
              <button onClick={() => save(true)}>Load park</button>
              <p>
                Sweep snow on the ledge or ground. Tap to place, then stack two
                or three balls.
              </p>
            </>
          )}
          <div id="room-panel" />
        </section>
      )}
      <Rooms
        visible={panel === 'Friends'}
        {...{ engine, network, online, toast, choose }}
      />
      {notice && <output>{notice}</output>}
    </div>
  );
}
