// Two damped modes excited by travelling gusts. For a sinusoidal
// drive this is the steady-state response of x'' + 2*zeta*w*x' + w²*x.
// Evaluating it at the simulation clock avoids an integrator per joint,
// dependence on frame rate and a restart when a tree comes back into view.
function response(angle, ratio, damping) {
  const a = 1 - ratio * ratio;
  const b = 2 * damping * ratio;
  return (a * Math.sin(angle) - b * Math.cos(angle)) / (a * a + b * b);
}

// Output in tree-local coordinates. xy is half the stem curvature in 1/m,
// zw is the smaller limb rotation in radians. Weather wind is dimensionless.
export function treeWind(out, tree, species, foliage, weather, time) {
  const speed = weather.wind;
  if (!speed) return out.fill(0);
  const { x, z, ph, rot, sc } = tree;
  const [wx, wz] = weather.wd || [0.86, -0.51];
  const c = Math.cos(rot),
    s = Math.sin(rot);
  const dx = c * wx - s * wz,
    dz = s * wx + c * wz;
  // Keep wave fronts in the prevailing wind frame. Rotating elapsed
  // time by the current heading would teleport gusts as the wind turns.
  const t = time - (0.86 * x - 0.51 * z) / 5.2;
  const side = 0.51 * x + 0.86 * z;
  const height = species.H * sc;
  const w = (2.25 + 0.23 * Math.sin(ph)) * Math.sqrt(11 / Math.max(5, height));
  const damping = 0.16 + 0.065 * foliage;
  const slow = 0.81 * t + 0.07 * side;
  const mid = 1.67 * t - 0.14 * side;
  const fast = 2.39 * t + 0.23 * side + 0.25 * Math.sin(ph);
  const surge = response(mid, 1.67 / w, damping);
  const push =
    0.75 + 0.38 * response(slow, 0.81 / w, damping) + 0.165 * surge + 0.096 * response(fast, 2.39 / w, damping);
  const across = 0.1 * response(1.24 * t + 0.2 * side, 1.24 / w, damping) - 0.045 * surge;
  // Foliage increases wind load. Slender crowns yield more than spreading oaks.
  const load = speed * (0.85 + 0.15 * Math.min(1, speed)) * (0.88 + 0.12 * foliage);
  const bend = 0.00123 * load * (1.26 - Math.min(0.64, species.R));
  const along = Math.min(1.8, push);
  out[0] = bend * (dx * along - dz * across);
  out[1] = bend * (dz * along + dx * across);
  const limb = 3.65 + 0.56 * Math.sin(ph * 1.31);
  const pulse = response(3.12 * t - 0.32 * side + ph * 0.27, 3.12 / limb, 0.25);
  const wake = response(4.38 * t + 0.27 * side + ph * 0.51, 4.38 / limb, 0.25);
  const flex = load * (0.0032 * along + 0.0058 * pulse + 0.0025 * wake);
  const roll = load * (0.0032 * across + 0.0041 * wake - 0.0022 * pulse);
  out[2] = dx * flex - dz * roll;
  out[3] = dz * flex + dx * roll;
  return out;
}

// Conservative displacement beyond the undeformed tree cylinder. A turn
// moves a point by at most angle times reach. First bound the translation,
// then the trunk tangent acting on the two arms either side of the pivot.
// Terminal shoots rotate inside their existing culling sphere.
export function windReach(h, r, wind, pose) {
  const k = pose ? Math.hypot(pose[0], pose[1]) : 0.003 * wind;
  const flex = pose ? 1.4 * Math.hypot(pose[2], pose[3]) : 0.042 * wind;
  const slope = 2 * k * h;
  const span = Math.hypot(2 * r, h + 0.25);
  return h * (0.5 * slope + (slope * slope) / 6) + slope * r + (slope + flex) * span + 0.07 * wind;
}
