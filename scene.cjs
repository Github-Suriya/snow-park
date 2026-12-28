const number = (v, min = 0, max = 1) =>
  Number.isFinite(v) && v >= min && v <= max;
function validScene(s) {
  return (
    Array.isArray(s?.balls) &&
    s.balls.length <= 100 &&
    s.balls.every(
      (b) =>
        number(b.x, -1, 2) &&
        number(b.y, -2, 2) &&
        number(b.r, 1, 250) &&
        number(b.seed, 0, 1e8),
    ) &&
    Array.isArray(s.snowmen) &&
    s.snowmen.length <= 60 &&
    s.snowmen.every(
      (m) =>
        number(m.xRatio) &&
        [2, 3].includes(m.tier) &&
        number(m.bottomR, 1, 250) &&
        number(m.headR, 1, 250) &&
        number(m.midR, 0, 250) &&
        [
          'seed',
          'bounce',
          'dropOffsetY',
          'armTilt',
          'scarfTailDir',
          'midSeed',
          'headSeed',
        ].every((k) => number(m[k], -1e5, 1e5)) &&
        (!m.color || /^#[0-9a-f]{6}$/i.test(m.color)),
    ) &&
    Array.isArray(s.strokes) &&
    s.strokes.length <= 80 &&
    s.strokes.every(
      (l) =>
        /^#[0-9a-f]{6}$/i.test(l.color) &&
        Array.isArray(l.points) &&
        l.points.length <= 400 &&
        l.points.every(
          (a) => Array.isArray(a) && number(a[0], -1, 2) && number(a[1], -1, 2),
        ),
    )
  );
}
module.exports = validScene;
