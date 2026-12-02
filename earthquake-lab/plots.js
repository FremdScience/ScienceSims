(() => {
  'use strict';

  const { MAP_SIZE, STEP, P_SPEED, S_SPEED, LAG_PER_KM, CALIBRATION, NORM_AMPLITUDES, correction, clamp } = SeismicModel;
  const DARK = '#102729';
  const GRID = '#355254';
  const AXIS = '#c1d2d1';
  const P = '#64e8d6';
  const S = '#ffd181';
  const SIGNAL = '#e0f8f0';
  const INK = '#234842';
  const TEAL = '#087267';
  const GREEN_GRID = '#d8e3d9';
  const FONT = 'system-ui, sans-serif';

  function surface(canvas) {
    const width = canvas.clientWidth || canvas.width;
    const height = canvas.clientHeight || canvas.height;
    const ratio = canvas.isConnected ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return { ctx, width, height };
  }

  function label(ctx, text, x, y, { color = AXIS, align = 'left', size = 12, weight = 500 } = {}) {
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    ctx.fillText(text, x, y);
  }

  function line(ctx, x0, y0, x1, y1, color, width = 1, dash = []) {
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function frame(ctx, x, y, width, height) {
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    ctx.clip();
  }

  function rangeStep(size) {
    const power = 10 ** Math.floor(Math.log10(size));
    return ([1, 2, 2.5, 5, 10].find(option => option * power >= size) || 10) * power;
  }

  function drawTrace(canvas, trace, options) {
    const { ctx, width, height } = surface(canvas);
    ctx.fillStyle = DARK;
    ctx.fillRect(0, 0, width, height);
    const { view, time, station, probes, showAmplitude, maxAmplitude, reveal, practice } = options;
    const left = showAmplitude ? 57 : 47;
    const right = width - 25;
    const top = 29;
    const bottom = height - 28;
    const zero = (top + bottom) / 2;
    const half = (bottom - top) / 2;
    const span = view.end - view.start;
    const tx = t => left + (t - view.start) / span * (right - left);
    const ay = amp => zero - amp / maxAmplitude * half;

    label(ctx, station, 13, 18, { color: '#e8faf4', weight: 680 });
    label(ctx, showAmplitude ? 'Trace amplitude (mm)' : 'Signal', right, 18, { align: 'right' });
    const tick = practice && span === 550 ? 50 : rangeStep(span / Math.max(3, Math.floor((right - left) / 53)));
    for (let t = Math.ceil(view.start / tick) * tick; t <= view.end + 0.001; t += tick) {
      const x = tx(t);
      line(ctx, x, top, x, bottom, GRID);
      label(ctx, Number(t.toFixed(1)), x, bottom + 15, { align: 'center', size: 11 });
    }
    if (showAmplitude) {
      const tickAmp = rangeStep(maxAmplitude / 3);
      for (let a = -Math.floor(maxAmplitude / tickAmp) * tickAmp; a <= maxAmplitude; a += tickAmp) {
        const y = ay(a);
        line(ctx, left, y, right, y, a ? GRID : '#6f9190');
        label(ctx, Number(a.toFixed(1)), left - 7, y + 4, { align: 'right', size: 11 });
      }
    } else {
      for (const offset of [-1, -.5, 0, .5, 1]) {
        const y = zero + half * offset;
        line(ctx, left, y, right, y, offset ? GRID : '#648282');
      }
    }
    line(ctx, left, top, left, bottom, '#759392');
    label(ctx, 's', right + 13, bottom + 15, { size: 11 });

    ctx.save();
    frame(ctx, left, top, right - left, bottom - top);
    const last = Math.floor(Math.min(view.end, time) / STEP + 0.000001);
    if (last >= view.start / STEP) {
      ctx.beginPath();
      ctx.strokeStyle = SIGNAL;
      ctx.lineWidth = showAmplitude ? 1.35 : 1.2;
      for (let i = Math.floor(view.start / STEP); i <= last; i++) {
        const x = tx(i * STEP);
        const y = ay(trace.values[i] ?? 0);
        if (i === Math.floor(view.start / STEP)) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    if (time > 0 && time < view.end && time >= view.start && time < trace.end) {
      line(ctx, tx(time), top, tx(time), bottom, '#86a9a5', 1);
    }

    function paintProbe(t, color, name, dash) {
      const x = tx(t);
      if (t < view.start || t > view.end) return;
      line(ctx, x, top, x, bottom, color, 1.8, dash);
      ctx.fillStyle = color;
      ctx.fillRect(clamp(x - 8, left, right - 16), top, 16, 16);
      label(ctx, name, clamp(x, left + 8, right - 8), top + 12, { color: DARK, align: 'center', weight: 800, size: 10 });
    }
    function amplitudeRuler(t, amplitude, color) {
      const x = tx(t);
      const y = ay(amplitude);
      line(ctx, x, zero, x, y, color, 2.5);
      line(ctx, x - 4, zero, x + 4, zero, color, 2);
      ctx.beginPath();
      ctx.fillStyle = color;
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (probes) {
      if (probes.p !== null) paintProbe(probes.p, P, 'P', []);
      if (probes.s !== null) paintProbe(probes.s, S, 'S', [5, 3]);
      if (showAmplitude && probes.amp !== null) {
        for (const amp of probes.amp === 0 ? [0] : [probes.amp, -probes.amp]) {
          line(ctx, left, ay(amp), right, ay(amp), '#f0b6f9', 1.5, [2, 4]);
        }
        const point = probes.ampPoint;
        if (point && point.time <= time && probes.amp <= maxAmplitude) {
          amplitudeRuler(point.time, point.sign * probes.amp, '#f0b6f9');
        }
      }
    }
    if (reveal) {
      line(ctx, tx(trace.p), top, tx(trace.p), bottom, P, 2, [2, 3]);
      line(ctx, tx(trace.s), top, tx(trace.s), bottom, S, 2, [2, 3]);
      if (showAmplitude) {
        amplitudeRuler(trace.maximum.t, trace.maximum.amplitude, '#bcebbc');
      }
    }
    ctx.restore();
    return {
      hit(x, y) {
        if (x < left - 4 || x > right + 4 || y < top - 3 || y > bottom + 3) return null;
        return { t: clamp(view.start + (x - left) / (right - left) * span, view.start, view.end), amplitude: (zero - y) / half * maxAmplitude };
      },
    };
  }

  function terrainTexture() {
    const canvas = document.createElement('canvas');
    const n = 330;
    canvas.width = n;
    canvas.height = n;
    const ctx = canvas.getContext('2d');
    const data = ctx.createImageData(n, n);
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n; col++) {
        const x = col / n;
        const y = row / n;
        const coast = .065 + Math.sin(y * 11 + .3) * .035 + Math.sin(y * 29 + 1.3) * .013 + y * y * .11;
        const depth = x - coast;
        const relief = .46 + .22 * Math.sin(10 * x + 9 * y + 1.1 * Math.cos(y * 7))
          + .14 * Math.cos(22 * x - 18 * y + Math.sin(y * 15))
          + .07 * Math.sin(43 * x + 29 * y) + .045 * Math.cos(91 * x - 36 * y);
        const texture = ((row * 739 + col * 919) % 37) / 37;
        const terrace = (((relief * 23) % 1) > .90 ? 9 : 0) + texture * 3;
        const lighting = 46 * relief + terrace;
        const waterLine = ((-depth * 170) % 1) > .94 ? 3 : 0;
        const colors = depth > .002
          ? [25 + lighting * .67, 63 + lighting, 49 + lighting * .86]
          : depth > -.004 ? [92, 129, 115] : [22 + waterLine, 54 + waterLine, 67 + waterLine];
        const at = (row * n + col) * 4;
        data.data.set([...colors, 255], at);
      }
    }
    ctx.putImageData(data, 0, 0);
    return canvas;
  }

  let terrain;
  function map(canvas, options) {
    const { ctx, width, height } = surface(canvas);
    const footer = options.caption ? 68 : 0;
    const h = height - footer;
    const len = Math.min(width, h) * .92;
    const x0 = (width - len) / 2;
    const y0 = (h - len) / 2;
    const ratio = len / MAP_SIZE;
    const xy = point => [x0 + point.x * ratio, y0 + (MAP_SIZE - point.y) * ratio];
    terrain ||= terrainTexture();
    ctx.fillStyle = '#153440';
    ctx.fillRect(0, 0, width, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrain, 0, 0, width, h);
    const shade = ctx.createLinearGradient(0, 0, width, h);
    shade.addColorStop(0, '#102a2e00');
    shade.addColorStop(1, '#0a222942');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, h);
    const river = [[310,1100],[314,1020],[327,948],[296,885],[305,810],[263,760],[249,696],[198,675],[151,625],[116,600],[-100,547]];
    ctx.beginPath();
    ctx.strokeStyle = '#97cac4a0';
    ctx.lineWidth = 1.55;
    river.forEach((point, i) => {
      const screen = xy({x:point[0],y:point[1]});
      if (i === 0) ctx.moveTo(...screen);
      else ctx.lineTo(...screen);
    });
    ctx.stroke();
    if (options.grid) {
      for (let value = 0; value <= MAP_SIZE; value += 100) {
        const [gx, gy] = xy({ x: value, y: value });
        line(ctx, gx, y0, gx, y0 + len, '#c8ead52b');
        line(ctx, x0, gy, x0 + len, gy, '#c8ead52b');
      }
      for (let value = 200; value < MAP_SIZE; value += 200) {
        const [gx, gy] = xy({ x: value, y: value });
        label(ctx, value, gx, Math.min(y0 + len + 12, h - 4), { align: 'center', size: 9, color: '#daecdf' });
        label(ctx, value, x0 - 3, gy + 3, { align: 'right', size: 9, color: '#daecdf' });
      }
    }
    const [startX,startY] = xy({x:650,y:1010});
    label(ctx, 'N O R T H  R I D G E', startX, startY, { color: '#c3decd', size: 9, align: 'center', weight: 700 });
    label(ctx, 'N', width - 17, 26, { align: 'center', color: '#e2f6e8', size: 10, weight: 800 });
    line(ctx, width - 17, 48, width - 17, 31, '#e2f6e8', 2);
    line(ctx, width - 17, 31, width - 21, 36, '#e2f6e8', 1.5);
    line(ctx, width - 17, 31, width - 13, 36, '#e2f6e8', 1.5);
    const sy = h - 18;
    const sx = width - 14 - 200 * ratio;
    line(ctx, sx, sy, width - 14, sy, '#e2f6e8', 2);
    line(ctx, sx, sy - 3, sx, sy + 3, '#e2f6e8');
    line(ctx, width - 14, sy - 3, width - 14, sy + 3, '#e2f6e8');
    label(ctx, '200 km', (sx + width - 14) / 2, sy - 5, { align: 'center', color: '#e2f6e8', size: 10 });

    ctx.save();
    frame(ctx, x0, y0, len, len);
    function ring(point, km, color, width, dash = []) {
      if (km <= 0) return;
      const [x, y] = xy(point);
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.setLineDash(dash);
      ctx.arc(x, y, km * ratio, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (options.origin && options.waves && options.time > 0) {
      ring(options.origin, options.time * P_SPEED, P, 2);
      ring(options.origin, options.time * S_SPEED, S, 2, [7, 5]);
    }
    for (const circle of options.circles || []) {
      ring(circle.station, circle.km, '#102729', 4);
      ring(circle.station, circle.km, circle.station.color, 2, circle.dash);
    }
    ctx.restore();

    function cross(point, color, radius) {
      const [x, y] = xy(point);
      ctx.beginPath();
      ctx.strokeStyle = '#11282c';
      ctx.lineWidth = 5;
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.stroke();
      line(ctx, x - radius - 5, y, x + radius + 5, y, color, 1.5);
      line(ctx, x, y - radius - 5, x, y + radius + 5, color, 1.5);
    }
    if (options.guess) cross(options.guess, '#fff7e3', 6);
    if (options.origin) cross(options.origin, '#ff9f7c', 9);

    for (const station of options.stations) {
      const [x, y] = xy(station);
      ctx.beginPath();
      ctx.moveTo(x, y - 14);
      ctx.lineTo(x + 12, y + 9);
      ctx.lineTo(x - 12, y + 9);
      ctx.closePath();
      ctx.fillStyle = station.color || P;
      ctx.strokeStyle = '#102729';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
      label(ctx, station.name, x, y + 6, { color: DARK, align: 'center', weight: 800, size: 10 });
    }
    if (options.caption) {
      ctx.fillStyle = '#f4f5ef';
      ctx.fillRect(0, h, width, footer);
      label(ctx, options.caption.title, 19, h + 26, { color: INK, size: 18, weight: 750 });
      label(ctx, options.caption.detail, 19, h + 49, { color: INK, size: 13 });
    }
    return {
      hit(x, y) {
        return { x: Math.round(clamp((x - x0) / ratio, 0, MAP_SIZE)),
          y: Math.round(clamp(MAP_SIZE - (y - y0) / ratio, 0, MAP_SIZE)) };
      },
    };
  }

  function graph(canvas, { type, points, guide, closeUp }) {
    const { ctx, width, height } = surface(canvas);
    ctx.clearRect(0, 0, width, height);
    const left = 63;
    const right = width - 20;
    const top = 20;
    const bottom = height - 49;
    const xMin = closeUp ? 300 : 0;
    const expanded = type === 'student' && points.some(point => point.km > 1100 || point.lag > 120);
    const xMax = closeUp ? 750 : expanded ? 1300 : 1100;
    const yMin = closeUp ? 30 : 0;
    const yMax = closeUp ? 80 : type === 'travel' ? 270 : expanded ? 140 : 120;
    const xp = x => left + (x - xMin) / (xMax - xMin) * (right - left);
    const yp = y => bottom - (y - yMin) / (yMax - yMin) * (bottom - top);
    const dx = closeUp ? 100 : width < 400 ? 250 : 200;
    const dy = closeUp ? 10 : type === 'travel' ? 50 : 20;
    for (let x = Math.ceil(xMin / dx) * dx; x <= xMax; x += dx) {
      line(ctx, xp(x), top, xp(x), bottom, GREEN_GRID);
      label(ctx, x, xp(x), bottom + 18, { color: INK, align: 'center', size: 11 });
    }
    for (let y = Math.ceil(yMin / dy) * dy; y <= yMax; y += dy) {
      line(ctx, left, yp(y), right, yp(y), GREEN_GRID);
      label(ctx, y, left - 7, yp(y) + 4, { color: INK, align: 'right', size: 11 });
    }
    line(ctx, left, bottom, right, bottom, INK, 1.3);
    line(ctx, left, top, left, bottom, INK, 1.3);
    label(ctx, 'Distance (km)', (right + left) / 2, height - 11, { color: INK, align: 'center', weight: 650 });
    ctx.save();
    ctx.translate(17, (top + bottom) / 2);
    ctx.rotate(-Math.PI / 2);
    label(ctx, type === 'travel' ? 'Travel time (s)' : 'S–P lag (s)', 0, 0, { color: INK, align: 'center', weight: 650 });
    ctx.restore();
    ctx.save();
    frame(ctx, left - 1, top - 1, right - left + 2, bottom - top + 2);
    if (type === 'travel') {
      line(ctx, xp(0), yp(0), xp(xMax), yp(xMax / P_SPEED), TEAL, 2.5);
      line(ctx, xp(0), yp(0), xp(xMax), yp(xMax / S_SPEED), '#935112', 2.5, [8, 4]);
    } else if (type === 'reference') {
      line(ctx, xp(xMin), yp(xMin * LAG_PER_KM), xp(xMax), yp(xMax * LAG_PER_KM), TEAL, 2.5);
    } else {
      const sorted = points.slice().sort((a, b) => a.km - b.km);
      sorted.forEach((pt, i) => {
        if (i) line(ctx, xp(sorted[i - 1].km), yp(sorted[i - 1].lag), xp(pt.km), yp(pt.lag), TEAL, 2.15);
      });
      sorted.forEach(pt => {
        ctx.fillStyle = TEAL;
        ctx.beginPath();
        ctx.arc(xp(pt.km), yp(pt.lag), 4.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    if (Number.isFinite(guide) && guide >= yMin && guide <= yMax && type !== 'travel') {
      let match = type === 'reference' ? guide / LAG_PER_KM : null;
      if (type === 'student' && points.length > 1) {
        const sorted = points.slice().sort((a, b) => a.km - b.km);
        const index = sorted.findIndex((pt, i) => i && (pt.lag - guide) * (sorted[i - 1].lag - guide) <= 0);
        if (index > 0) {
          const a = sorted[index - 1], b = sorted[index];
          match = a.lag === b.lag ? a.km : a.km + (guide - a.lag) / (b.lag - a.lag) * (b.km - a.km);
        }
      }
      const end = match !== null ? xp(match) : right;
      line(ctx, left, yp(guide), end, yp(guide), '#935112', 1.7, [5, 4]);
      if (match !== null) line(ctx, end, yp(guide), end, bottom, '#935112', 1.7, [5, 4]);
    }
    ctx.restore();
    return {
      hit(x,y) {
        if (x < left - 4 || x > right + 4 || y < top - 4 || y > bottom + 4) return null;
        return clamp(yMin + (bottom - y) / (bottom - top) * (yMax - yMin), yMin, yMax);
      },
    };
  }

  function nomogram(canvas, { km, mm, showReference, revealed }) {
    const { ctx, width, height } = surface(canvas);
    ctx.clearRect(0, 0, width, height);
    const x0 = 49, x2 = width - 48, x1 = (x0 + x2) / 2;
    const bottom = height - 58;
    const top = 35;
    const scale = (bottom - top) / 8.5;
    const centerY = m => bottom - (m - 0.55) * scale;
    const dY = d => centerY(3 + correction(d) * 2);
    const aY = a => centerY(3 + Math.log10(a) * 2);
    const axes = [
      { x: x0, ticks: CALIBRATION.map(([d]) => d), y: dY, align: 'right', dx: -9 },
      { x: x1, ticks: [1,2,3,4,5,6,7,8], y: centerY, align: 'right', dx: -8 },
      { x: x2, ticks: NORM_AMPLITUDES, y: aY, align: 'left', dx: 9 },
    ];
    for (const { x, ticks, y, align, dx } of axes) {
      line(ctx, x, top, x, bottom + 17, '#46665e', 1.2);
      ticks.forEach((value, i) => {
        const py = y(value);
        line(ctx, x, py, x + Math.sign(dx) * 5, py, '#46665e');
        label(ctx, value, x + dx, py + 4, { color: INK, align, size: width < 330 ? 10 : 11, weight: 640 });
        if (i) {
          for (let j = 1; j < 5; j++) {
            const minor = py + (y(ticks[i - 1]) - py) * j / 5;
            line(ctx, x, minor, x + Math.sign(dx) * 3, minor, '#79938b');
          }
        }
      });
    }
    label(ctx, 'Distance', x0, height - 25, { color: INK, align: 'center', size: 11, weight: 700 });
    label(ctx, '(km)', x0, height - 11, { color: INK, align: 'center', size: 10 });
    label(ctx, 'Magnitude', x1, height - 25, { color: INK, align: 'center', size: 11, weight: 700 });
    label(ctx, 'Amplitude', x2, height - 25, { color: INK, align: 'center', size: 11, weight: 700 });
    label(ctx, '(mm)', x2, height - 11, { color: INK, align: 'center', size: 10 });
    if (showReference) line(ctx, x0, dY(100), x2, aY(1), '#526962', 1.4, [3, 5]);
    if (Number.isFinite(km) && Number.isFinite(mm)) {
      const y0 = dY(km), y2 = aY(mm);
      const mid = (y0 + y2) / 2;
      line(ctx, x0, y0, x2, y2, '#9d4d16', 2.5);
      for (const [x,y] of [[x0,y0],[x1,mid],[x2,y2]]) {
        ctx.beginPath();
        ctx.arc(x, y, 3.7, 0, Math.PI * 2);
        ctx.fillStyle = '#9d4d16';
        ctx.fill();
      }
      if (revealed !== null) {
        label(ctx, revealed.toFixed(1), x1 + 8, mid - 8, { color: '#833b10', weight: 750 });
      }
    }
  }

  globalThis.SeismicPlots = { drawTrace, map, graph, nomogram, rangeStep, P, S };
})();
