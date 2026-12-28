'use client';

import { useEffect, useRef, useState } from 'react';
import Workshop from './Workshop';
import PlaygroundBackdrop from './PlaygroundBackdrop';
import { createSnowGameEngine } from './snowGameEngine';

const PHASE_HINTS = {
  start: 'Sweep snow to roll a ball!',
  'carrying-first': 'Slide to grow it — click or tap to place!',
  'need-second': 'Roll another ball, or drag this one!',
  'can-add-third': 'Drag your snowman or stack a third ball!',
  'dragging-ball': 'Drop to roll, toss off the edge, or stack!',
  'carrying-second': 'Bring it to a ball or 2-ball snowman!',
  'snap-ready': 'Click to make a 2-ball snowman!',
  'snap-third-ready': 'Click to pop the 3rd ball on top!',
  'snowman-made': 'Yay! 2-ball snowman! Add a 3rd ball anytime!',
  'snowman-three-made': 'Three stacked! Drag your snowman to move it.',
};

const WIND_MODES = [
  { id: 'calm', label: 'Calm' },
  { id: 'breeze', label: 'Breeze' },
  { id: 'gusty', label: 'Gusty' },
];

export default function SnowGame() {
  const bgCanvasRef = useRef(null);
  const fgCanvasRef = useRef(null);
  const ledgeRef = useRef(null);
  const engineRef = useRef(null);

  const [tool, setTool] = useState('Build');
  const [hud, setHud] = useState({
    phase: 'start',
    placedBalls: 0,
    snowmenCount: 0,
    carryingRadius: 0,
    flurryOn: false,
    windMode: 'calm',
    windSpeed: 0,
  });

  useEffect(() => {
    if (!bgCanvasRef.current || !fgCanvasRef.current || !ledgeRef.current)
      return;
    const engine = createSnowGameEngine({
      bgCanvas: bgCanvasRef.current,
      fgCanvas: fgCanvasRef.current,
      ledgeEl: ledgeRef.current,
      onStateChange: (next) => setHud(next),
    });
    engineRef.current = engine;
    window.SnowGameEngine = engine;
    return () => {
      engine.destroy();
      if (window.SnowGameEngine === engine) delete window.SnowGameEngine;
      engineRef.current = null;
    };
  }, []);

  const hintText = PHASE_HINTS[hud.phase] || PHASE_HINTS.start;
  const hintClass =
    hud.phase === 'snowman-made' ||
    hud.phase === 'snowman-three-made' ||
    hud.phase === 'snap-ready' ||
    hud.phase === 'snap-third-ready'
      ? 'game-hint is-celebrate'
      : hud.carryingRadius > 0 || hud.phase === 'dragging-ball'
        ? 'game-hint is-holding'
        : 'game-hint';

  return (
    <div className="game-root" data-tool={tool}>
      <PlaygroundBackdrop windMode={hud.windMode} />

      <canvas
        ref={bgCanvasRef}
        id="snow-bg-canvas"
        className="snow-canvas snow-canvas-bg"
        aria-hidden="true"
      />

      <header className="hud">
        <div className="hud-group">
          <div
            id="snowman-counter"
            className="hud-pill hud-count"
            aria-live="polite"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              <circle
                cx="12"
                cy="15.8"
                r="5.4"
                fill="#F2F8FC"
                stroke="#8FB0C9"
                strokeWidth="1.2"
              />
              <circle
                cx="12"
                cy="8.2"
                r="3.6"
                fill="#FFFFFF"
                stroke="#8FB0C9"
                strokeWidth="1.2"
              />
              <circle cx="10.7" cy="7.6" r="0.7" fill="#1E2F3D" />
              <circle cx="13.3" cy="7.6" r="0.7" fill="#1E2F3D" />
              <polygon points="12,8.6 15.6,9.4 12,10.2" fill="#EA6B2C" />
              <rect
                x="8.6"
                y="11"
                width="6.8"
                height="1.8"
                rx="0.9"
                fill="#D94F4F"
              />
            </svg>
            <span>
              Snowmen: <strong>{hud.snowmenCount}</strong>
            </span>
          </div>
        </div>

        <div className="hud-group hud-controls">
          <div className="wind-control" role="group" aria-label="Wind strength">
            <svg
              className="wind-icon"
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 6.5h8.2a2.2 2.2 0 1 0-2.1-2.8" />
              <path d="M2.5 9.5h11a2 2 0 1 1-1.9 2.6" />
              <path d="M2.5 12.5h5.2" />
            </svg>
            {WIND_MODES.map((w) => (
              <button
                key={w.id}
                type="button"
                id={`wind-${w.id}-btn`}
                data-wind={w.id}
                aria-pressed={hud.windMode === w.id}
                className={`wind-seg${hud.windMode === w.id ? ' is-active' : ''}`}
                onClick={() => engineRef.current?.setWindMode(w.id)}
              >
                {w.label}
              </button>
            ))}
          </div>

          <button
            id="flurry-btn"
            type="button"
            className={`hud-pill${hud.flurryOn ? ' is-active' : ''}`}
            aria-pressed={hud.flurryOn}
            onClick={() => engineRef.current?.toggleFlurry()}
          >
            <svg
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <line x1="9" y1="2" x2="9" y2="16" />
              <line x1="2.9" y1="5.5" x2="15.1" y2="12.5" />
              <line x1="15.1" y1="5.5" x2="2.9" y2="12.5" />
            </svg>
            <span>{hud.flurryOn ? 'Calm snow' : 'More snow'}</span>
          </button>

          <button
            id="reset-btn"
            type="button"
            className="hud-pill hud-reset"
            onClick={() =>
              window.confirm('Clear your snowmen, balls and artwork?') &&
              engineRef.current?.reset()
            }
          >
            <svg
              viewBox="0 0 18 18"
              width="16"
              height="16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3.8 9a5.2 5.2 0 1 1 1.5 3.7" />
              <polyline points="3.5 5.4 3.5 9 7.1 9" />
            </svg>
            <span>Reset</span>
          </button>
        </div>
      </header>

      <main className="scene-stage">
        <h1 className="game-title">Snow Park!</h1>
        <p
          id="game-hint"
          className={hintClass}
          role="status"
          aria-live="polite"
        >
          {{
            Play: 'Tap the trees, swings, slide or animal!',
            Paint: 'Drag to draw in the snow',
            Throw: 'Tap a snowman or target to throw!',
            Style: 'Pick a look, then tap a snowman',
          }[tool] || hintText}
        </p>

        <div
          ref={ledgeRef}
          id="snow-ledge"
          className="snow-ledge"
          aria-label="Wooden snow ledge play area"
        />
      </main>
      <Workshop engine={engineRef} tool={tool} setTool={setTool} hud={hud} />

      <canvas
        ref={fgCanvasRef}
        id="snow-fg-canvas"
        className="snow-canvas snow-canvas-fg"
        aria-hidden="true"
      />
    </div>
  );
}
