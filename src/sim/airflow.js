// Integrate air displacement in simulation seconds. Multiplying the latest
// wind by the age of the world made an ordinary change of direction send the
// entire snowfall flying, particularly after the first few minutes of play.
export function createAirflow() {
  const offset = new Float64Array(4);
  const last = new Float64Array(4);
  let previous;
  const component = (i, speed, dt, initial) => {
    if (initial) offset[i] = speed * dt;
    else offset[i] += (last[i] + speed) * 0.5 * dt;
    last[i] = speed;
  };
  return {
    reset() {
      previous = undefined;
    },
    sample(t, { wd = [0.86, -0.51], wind, drift = 0 }) {
      // A backwards seek or new capture needs a deterministic initial field.
      const initial = previous === undefined || t < previous;
      const dt = initial ? t : t - previous;
      previous = t;
      component(0, wd[0] * wind, dt, initial);
      component(1, wd[1] * wind, dt, initial);
      component(2, wd[0] * drift, dt, initial);
      component(3, wd[1] * drift, dt, initial);
      return offset;
    },
  };
}
