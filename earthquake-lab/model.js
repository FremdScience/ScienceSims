/* A shallow, constant-speed teaching model shared by all three investigations. */
(() => {
  'use strict';

  const MAP_SIZE = 1100;
  const P_SPEED = 7.5;
  const LAG_PER_KM = 0.102;
  const S_SPEED = 1 / (1 / P_SPEED + LAG_PER_KM);
  const RECORD_ORIGIN = { x: 800, y: 100 };
  const START_STATION = { x: 100, y: 600 };
  const STATIONS = [
    { name: 'A', x: 180, y: 345, color: '#39e0d0' },
    { name: 'B', x: 870, y: 335, color: '#ffcb73' },
    { name: 'C', x: 565, y: 870, color: '#c8b2fd' },
  ];
  const CASES = [
    { name: 'Cedar Basin', x: 477, y: 495, magnitude: 5.8 },
    { name: 'Juniper Ridge', x: 630, y: 560, magnitude: 5.4 },
    { name: 'West Fork', x: 366, y: 640, magnitude: 5.5 },
    { name: 'Slate Valley', x: 609, y: 366, magnitude: 5.9 },
    { name: 'Alder Pass', x: 424, y: 432, magnitude: 5.8 },
    { name: 'Granite Reach', x: 752, y: 491, magnitude: 5.5 },
  ];
  const PRACTICE = [
    { distance: 340, origin: 40, seed: 21, peak: 20 },
    { distance: 630, origin: 4, seed: 24, peak: 31 },
    { distance: 920, origin: 69, seed: 26, peak: 39 },
  ];

  // Distance corrections interpolated from the supplied classroom nomogram.
  // Its center axis gives M = 3 at 100 km and 1 mm.
  const CALIBRATION = [
    [20, -1.29], [30, -0.79], [40, -0.54], [60, -0.30], [100, 0],
    [200, 0.55], [300, 1.00], [400, 1.39], [500, 1.74],
    [600, 2.06], [700, 2.34], [800, 2.62],
  ];
  const NORM_AMPLITUDES = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  const STEP = 0.1;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function correction(km) {
    if (km < 20 || km > 800) return NaN;
    const right = CALIBRATION.findIndex(([d]) => d >= km);
    if (right === 0) return CALIBRATION[0][1];
    const [d0, a0] = CALIBRATION[right - 1];
    const [d1, a1] = CALIBRATION[right];
    return a0 + (a1 - a0) * (km - d0) / (d1 - d0);
  }

  function estimateMagnitude(km, mm) {
    return mm > 0 ? 3 + Math.log10(mm) + correction(km) : NaN;
  }

  function amplitudeAt(km, magnitude) {
    return 10 ** (magnitude - 3 - correction(km));
  }

  function arrivalTimes(km, origin = 0) {
    return { p: origin + km / P_SPEED, s: origin + km / S_SPEED };
  }

  function pulse(elapsed, seed, phase) {
    if (elapsed <= 0) return 0;
    const isS = phase === 'S';
    const attack = 1 - Math.exp(-elapsed / (isS ? 0.85 : 0.29));
    const fade = Math.exp(-elapsed / (isS ? 10 : 5.7)) * Math.max(0, 1 - elapsed / (isS ? 41 : 23));
    const carrier = Math.sin(elapsed * (isS ? 3.72 : 5.56) + seed * 1.871)
      + 0.43 * Math.sin(elapsed * (isS ? 8.33 : 10.69) + seed * 0.61)
      + 0.28 * Math.sin(elapsed * 1.94 - seed * 0.93);
    return carrier * attack * fade;
  }

  function trace(km, peak, seed = 0, origin = 0) {
    const arrivals = arrivalTimes(km, origin);
    const end = Math.ceil((arrivals.s + 45) / 10) * 10;
    const samples = [];
    let sPeak = 0;
    const noiseLevel = Math.min(1.15, peak * 0.019);

    for (let i = 0; i <= Math.round(end / STEP); i++) {
      const t = i * STEP;
      const p = pulse(t - arrivals.p, seed, 'P') * peak * 0.26;
      const noise = (Math.sin(t * 8.3 + seed) + 0.46 * Math.cos(t * 16.1 + seed)) * noiseLevel;
      const s = pulse(t - arrivals.s, seed + 2, 'S');
      samples.push({ t, base: p + noise, s });
    }

    // Normalize the rendered S phase, including the small baseline contribution.
    let low = 0;
    let high = peak * 3;
    for (let i = 0; i < 19; i++) {
      const factor = (low + high) / 2;
      sPeak = samples.reduce((max, sample) => sample.t < arrivals.s
        ? max : Math.max(max, Math.abs(sample.base + factor * sample.s)), 0);
      if (sPeak < peak) low = factor;
      else high = factor;
    }
    const gain = (low + high) / 2;
    let maximum = { t: arrivals.s, amplitude: 0 };
    const values = samples.map(sample => {
      const y = sample.base + gain * sample.s;
      if (sample.t >= arrivals.s && Math.abs(y) > Math.abs(maximum.amplitude)) {
        maximum = { t: sample.t, amplitude: y };
      }
      return y;
    });
    return { ...arrivals, end, distance: km, values, maximum, peak: Math.abs(maximum.amplitude) };
  }

  function eventTraces(index) {
    const event = CASES[index];
    return STATIONS.map((station, i) => {
      const km = distance(event, station);
      return trace(km, amplitudeAt(km, event.magnitude), 4 + i * 3 + index * 7);
    });
  }

  function circleCrossings(a, aRadius, b, bRadius) {
    const d = distance(a, b);
    if (!d || d > aRadius + bRadius || d < Math.abs(aRadius - bRadius)) return [];
    const along = (aRadius ** 2 - bRadius ** 2 + d ** 2) / (2 * d);
    const height = Math.sqrt(Math.max(0, aRadius ** 2 - along ** 2));
    const x = (b.x - a.x) / d;
    const y = (b.y - a.y) / d;
    const center = { x: a.x + along * x, y: a.y + along * y };
    return height < 0.00001 ? [center] : [
      { x: center.x - height * y, y: center.y + height * x },
      { x: center.x + height * y, y: center.y - height * x },
    ];
  }

  globalThis.SeismicModel = {
    MAP_SIZE, P_SPEED, S_SPEED, LAG_PER_KM, RECORD_ORIGIN, START_STATION, STATIONS,
    CASES, PRACTICE, CALIBRATION, NORM_AMPLITUDES, STEP, clamp, distance, correction,
    estimateMagnitude, amplitudeAt, arrivalTimes, trace, eventTraces, circleCrossings,
  };
})();
