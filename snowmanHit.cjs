// Project the stacked snowballs onto the thrower's screen.
module.exports = function snowmanHit(sm, view, x, y, pad = 11) {
  const { w, h, left, width, top } = view;
  const ledge = sm.surface === 'ledge';
  const cx = ledge ? left + width * sm.xRatio : w * sm.xRatio;
  const dx = x - cx;
  const bottom = (ledge ? top - 1.5 : h - 3.5) - sm.bottomR * 0.86;
  const middle =
    sm.tier === 3 ? bottom - sm.bottomR * 0.72 - sm.midR * 0.68 : bottom;
  const head =
    middle - (sm.tier === 3 ? sm.midR : sm.bottomR) * 0.72 - sm.headR * 0.68;
  const touches = (cy, r) => dx * dx + (y - cy) ** 2 <= (r + pad) ** 2;
  return (
    touches(bottom, sm.bottomR) ||
    (sm.tier === 3 && touches(middle, sm.midR)) ||
    touches(head + sm.dropOffsetY, sm.headR)
  );
};
