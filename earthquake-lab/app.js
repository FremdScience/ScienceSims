(() => {
  'use strict';

  const M = SeismicModel;
  const P = SeismicPlots;
  const byId = id => document.getElementById(id);
  const workspace = byId('workspace');
  const storageKey = 'earthquake-lab-work-v1';
  const descriptions = {
    recording: ['Recording Station', 'Watch P and S waves reach a seismograph. Measure the time between their arrivals and see how it changes with distance.'],
    epicenter: ['Find the Epicenter', 'Measure S–P lag at three stations. Use your distance estimates to draw three circles and mark the earthquake’s location.'],
    magnitude: ['Determine Magnitude', 'Measure the largest S-wave excursion at each station. Combine amplitude and distance on a Richter nomogram.'],
  };
  const round = (value, digits = 1) => Number(value.toFixed(digits));
  const valid = value => typeof value === 'number' && Number.isFinite(value);
  const show = (value, digits = 1) => valid(value) ? value.toFixed(digits) : '—';
  const lag = record => valid(record.p) && valid(record.s) ? round(record.s - record.p) : null;
  const emptyRecord = () => ({ p: null, s: null, dist: null, magDist: null, amp: null, mag: null, radius: null, circle: false });
  const emptyCase = () => ({ stations: M.STATIONS.map(emptyRecord), x: null, y: null });
  const defaults = () => ({
    position: { ...M.START_STATION }, recording: emptyRecord(), practice: M.PRACTICE.map(emptyRecord),
    points: [], selected: 0, cases: M.CASES.map(emptyCase),
  });

  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved?.cases?.length === M.CASES.length && saved?.practice?.length === M.PRACTICE.length) return saved;
    } catch {
      // The lab still works in memory when storage is blocked.
    }
    return defaults();
  }

  let data = restore();
  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
    } catch {
      // Browser storage is optional.
    }
  }

  const states = M.CASES.map(() => ({
    time: 0, station: 0, epicenter: {}, magnitude: [{}, {}, {}],
  }));
  const recordingStatus = [{}, {}, {}, {}];
  const paper = { km: null, mm: null, estimate: null, reveal: false };
  let mode = '';
  let recordIndex = -1;
  let magPaper = false;
  let activeProbe = 'p';
  let showProbes = true;
  let grid = true;
  let showWaves = true;
  let showReference = false;
  let graphType = 'reference';
  let closeUp = false;
  let guide = null;
  let recordingTime = 0;
  let playing = false;
  let playbackSpeed = 15;
  let raf = 0;
  let lastFrame = 0;
  let paintFrame = 0;
  let zoom = 1;
  let midpoint = 0;
  let sampleCenter = 0;
  let sampleStep = 1;
  let amplitudeScale = 0;
  let recordingTrace = null;
  let recordingTraceKey = '';
  const tracesForCases = new Map();
  const practiceTraces = [];
  let pointer = null;
  let activeCanvas = new Map();

  function recordTrace() {
    if (recordIndex >= 0) {
      const example = M.PRACTICE[recordIndex];
      practiceTraces[recordIndex] ||= M.trace(example.distance, example.peak, example.seed, example.origin);
      return practiceTraces[recordIndex];
    }
    const km = Math.max(0.5, M.distance(data.position, M.RECORD_ORIGIN));
    const key = km.toFixed(5);
    if (recordingTraceKey !== key) {
      recordingTraceKey = key;
      recordingTrace = M.trace(km, 15 + 35 * Math.exp(-km / 440), 8);
    }
    return recordingTrace;
  }

  function caseTraces() {
    if (!tracesForCases.has(data.selected)) tracesForCases.set(data.selected, M.eventTraces(data.selected));
    return tracesForCases.get(data.selected);
  }

  function currentCase() { return data.cases[data.selected]; }
  function currentState() { return states[data.selected]; }
  function stationIndex() { return currentState().station; }
  function fields(index = stationIndex()) {
    if (mode === 'recording') return recordIndex < 0 ? data.recording : data.practice[recordIndex];
    return currentCase().stations[index];
  }
  function traceNow(index = stationIndex()) { return mode === 'recording' ? recordTrace() : caseTraces()[index]; }
  function coverage() {
    if (mode === 'recording' && recordIndex >= 0) return 550;
    const end = mode === 'recording' ? recordTrace().end : Math.max(...caseTraces().map(tr => tr.end));
    return Math.ceil(end / 50) * 50;
  }
  function currentTime() { return mode === 'recording' ? recordingTime : currentState().time; }
  function setTime(t) {
    if (mode === 'recording') recordingTime = t;
    else currentState().time = t;
  }
  function activeCheck() {
    if (mode === 'recording') return recordingStatus[recordIndex + 1];
    if (mode === 'epicenter') return currentState().epicenter;
    return currentState().magnitude[stationIndex()];
  }
  function amplitudeRange() {
    if (amplitudeScale) return amplitudeScale;
    const peak = Math.max(...caseTraces().map(t => t.peak));
    return P.rangeStep(peak / 2.55) * 3;
  }

  function switchMode() {
    // The main-content skip link can be used from any investigation.
    const hash = location.hash.slice(1);
    const next = descriptions[hash] ? hash : mode || 'recording';
    if (next === mode) return;
    stop();
    mode = next;
    activeProbe = 'p';
    zoom = 1;
    midpoint = coverage() / 2;
    sampleCenter = 0;
    amplitudeScale = 0;
    graphType = mode === 'epicenter' && data.points.length > 1 ? 'student' : 'reference';
    closeUp = false;
    guide = null;
    render();
  }

  function stop() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function resetViewport() {
    zoom = 1;
    midpoint = coverage() / 2;
    guide = null;
    sampleCenter = 0;
  }

  function playFrame(now) {
    if (!playing) return;
    const elapsed = Math.min((now - lastFrame) / 1000, .12);
    lastFrame = now;
    const priorTime = currentTime();
    setTime(Math.min(coverage(), priorTime + elapsed * playbackSpeed));
    if (currentTime() >= coverage()) stop();
    draw(true);
    transportState();
    if (Math.floor(priorTime) !== Math.floor(currentTime()) || !playing) updateSamples();
    if (playing) raf = requestAnimationFrame(playFrame);
  }

  const panel = (title, detail, body, extra = '', marker = '') => `
    <section class="panel ${extra}">
      <header class="panel-head"><div><h2>${title}</h2>${detail ? '<p>' + detail + '</p>' : ''}</div>${marker}</header>
      <div class="panel-body">${body}</div>
    </section>`;
  const canvas = (id, style, labelText, interactive) => `
    <canvas id="${id}" class="${style}" role="img" aria-label="${labelText}"${interactive ? ' data-interactive' : ''}>${labelText}</canvas>`;
  const btn = (action, content, extra = '') => `<button type="button" data-action="${action}" ${extra}>${content}</button>`;
  const toggle = (name, content, checked) => `<label class="toggle"><input type="checkbox" data-input="${name}" ${checked ? 'checked' : ''}><span>${content}</span></label>`;
  const number = (id, labelText, min, max, step, field, placeholder = '—') => `
    <label for="${id}"><span>${labelText}</span><input id="${id}" type="number" min="${min}" max="${max}" step="${step}" inputmode="decimal" placeholder="${placeholder}" data-input="${field}"></label>`;
  const feedback = id => `<div id="${id}" class="feedback" role="status" aria-live="polite"></div>`;
  const legend = (color, text, dashed = false) => `<span><i class="swatch ${dashed ? 'dash' : ''}" style="--swatch:${color}" aria-hidden="true"></i>${text}</span>`;
  const stationColor = ['#087267', '#99580c', '#6843a5'];
  const transport = byId('transportTemplate').innerHTML;
  const magnitudeStationMax = 800;
  const geometryLegend = () => `
    <span><b class="symbol" aria-hidden="true">△</b>Station</span>
    <span><b class="symbol" aria-hidden="true">⊕</b>${mode === 'recording' ? 'Epicenter' : 'Location marker'}</span>`;

  function traceControls() {
    return `
      <div class="chart-actions">
        ${toggle('probes', 'Show time probes', showProbes)}
        <div class="zoom" role="group" aria-label="Waveform zoom"><span>Zoom</span>
          ${btn('zoomOut', '−', 'aria-label="Zoom out" id="zoomOut"')}
          ${btn('zoomIn', '+', 'aria-label="Zoom in" id="zoomIn"')}
          ${btn('zoomReset', 'Fit', 'aria-label="Fit full time range" id="zoomReset"')}
        </div>
      </div>
      <label id="panWrap" class="scrub" hidden><span>Visible time window</span><input id="pan" type="range" data-input="pan" min="0" step="0.5"></label>
      <div id="probeControls" class="probe-controls"${showProbes ? '' : ' hidden'}>
        <div class="segmented" role="group" aria-label="Active probe">
          ${btn('probeP', 'P arrival', 'data-probe="p" aria-pressed="true"')}
          ${btn('probeS', 'S arrival', 'data-probe="s" aria-pressed="false"')}
          ${mode === 'magnitude' ? btn('probeAmp', 'Amplitude', 'data-probe="amp" aria-pressed="false"') : ''}
        </div>
        <p>Select a probe, then place it on the waveform. You can also enter a reading or use the sliders.</p>
        ${mode === 'magnitude' ? '<p>For amplitude, mark the largest S-wave peak or trough. The ruler measures from the zero line to your point.</p>' : ''}
        ${probeRow('p', 'P arrival (s)', .1)}
        ${probeRow('s', 'S arrival (s)', .1)}
        ${mode === 'magnitude' ? probeRow('amp', 'Amplitude (mm)', .1) : ''}
      </div>
      <details class="details">
        <summary>Waveform data table</summary>
        <p class="help">Read the sampled signal values for the selected station. Choose a start time and sampling interval.</p>
        <div class="fields">
          ${number('sampleCenter', 'Start time (s)', 0, coverage(), .1, 'sampleCenter', '0')}
          <label><span>Sampling interval</span><select id="sampleStep" data-input="sampleStep"><option value="1">1 second</option><option value="0.1">0.1 second</option><option value="5">5 seconds</option></select></label>
        </div>
        <div class="inline">${btn('samplesBack', 'Previous samples')}${btn('samplesNext', 'Next samples')}</div>
        <div class="result-table"><table><caption class="sr-only">Waveform samples</caption><thead><tr><th scope="col">Time (s)</th><th scope="col">${mode === 'magnitude' ? 'Trace (mm)' : 'Signal'}</th></tr></thead><tbody id="sampleRows"></tbody></table></div>
      </details>`;
  }

  function probeRow(key, labelText, step) {
    return `<div class="probe-row">
      <label for="slide-${key}"><span>${labelText}</span><input type="range" min="0" step="${step}" id="slide-${key}" data-input="probe-${key}" aria-label="${labelText} slider"></label>
      <input type="number" id="manual-${key}" data-input="probe-${key}" min="0" step="${step}" placeholder="—" aria-label="${labelText}">
    </div>`;
  }

  function recordingMarkup() {
    const demonstration = recordIndex < 0;
    return `<div class="lab-grid">
      <div>
        ${panel('Seismogram', demonstration ? 'Station A records ground motion as each wave arrives.' : 'Find the first P arrival and the first S arrival on the mystery trace.',
          `<label class="inline"><span>Recording</span><select id="recordSelect" data-input="recordSelect">
            <option value="-1">Station experiment</option>
            ${M.PRACTICE.map((_, i) => '<option value="' + i + '">Mystery trace ' + (i + 1) + '</option>').join('')}
          </select></label>
          <div class="section-gap">${canvas('trace-0', 'chart', 'Seismogram for the selected recording. Numeric waveform samples are below.', true)}</div>
          ${demonstration ? transport : '<p class="help">Each line on the full time grid is 50 seconds apart.</p>'}
          ${traceControls()}
          <div class="metrics"><div class="metric"><span>Measured S–P lag</span><strong id="recordLag">—</strong></div></div>
          ${demonstration ? `<div class="inline">${btn('logPoint', 'Add to my graph', 'id="logPoint" class="primary"')}${btn('prediction', 'Test my 500 km prediction')}</div>
            <p id="logStatus" class="help" role="status"></p>`
            : `<div class="fields">${number('recordDist','Estimated distance (km)',0,1100,1,'recordDist')}</div>`}
          <div class="answer-area inline">${btn('check', 'Check my work')}${btn('reveal', 'Show worked result', 'id="revealBtn" hidden')}</div>
          ${feedback('mainFeedback')}`)}
      </div>
      <div class="graph-column">
        ${demonstration ? panel('Wavefront map', 'Tap the map or drag Station A to change its distance.',
          `${canvas('map', 'map', 'Simulated region with an epicenter and movable Station A. Use the coordinate controls below to position Station A.', true)}
          <div class="legend">${geometryLegend()}${legend('#137e73', 'P wavefront')}${legend('#a75b12', 'S wavefront', true)}</div>
          <div class="inline map-tools">${toggle('grid', 'Show grid', grid)}${toggle('waves','Show P and S wavefronts',showWaves)}</div>
          <div class="metrics">
            <div class="metric"><span>Distance to epicenter</span><strong id="actualDistance">—</strong></div>
            <div class="metric"><span>Station A (x, y)</span><strong id="actualStation">—</strong></div>
            <div class="metric"><span>Epicenter (x, y)</span><strong>800, 100 km</strong></div>
          </div>
          <p class="help" id="nearSource" hidden>Move farther from the epicenter to measure two clearly separated arrivals.</p>
          <label class="inline"><span>Set distance</span><select id="preset" data-input="preset">
            <option value="">Choose a preset</option><option value="start">Original setup (860 km)</option>
            ${[100,200,300,400,500,600,800,1000].map(km => '<option value="' + km + '">' + km + ' km</option>').join('')}
          </select></label>
          <details class="details"><summary>Set station coordinates</summary><div class="fields">
            ${number('stationX','Station x (km)',0,M.MAP_SIZE,1,'stationX')}
            ${number('stationY','Station y (km)',0,M.MAP_SIZE,1,'stationY')}
          </div></details>`) : ''}
        ${panel('My S–P lag graph', 'The graph plots points you collect in the station experiment. You can also plot them on the handout.',
          `${canvas('studentGraph', 'tool-graph', 'Graph of your measured S–P lag against distance. The values are listed below.', true)}
          <div class="inline">${btn('guideMeasured', 'Trace my measured lag')}${btn('clearGuide','Clear guide','class="quiet"')}</div>
          <p class="help" id="studentGraphHint"></p>
          <div class="result-table" id="studentTable"></div>`)}
      </div>
    </div>`;
  }

  function epicenterMarkup() {
    return `<div class="lab-grid">
      <div>
        ${panel('Station seismograms', 'Compare all three traces on the same time scale, then select a station to measure.',
          `<div class="chart-stack">
            ${M.STATIONS.map((s, i) => canvas('trace-' + i, 'chart slim', 'Station ' + s.name + ' seismogram. Select Station ' + s.name + ' to read numeric waveform samples.', true)).join('')}
          </div>
          ${transport}
          ${stationButtons()}
          ${traceControls()}
          <div class="control-block"><div class="result-table"><table>
            <caption>Station measurements</caption><thead><tr><th scope="col">Station</th><th scope="col">S–P lag (s)</th><th scope="col">Estimated distance (km)</th></tr></thead>
            <tbody>${M.STATIONS.map((s, i) => `<tr><th scope="row">${s.name}</th><td id="epilag${i}">—</td>
              <td><input type="number" min="0" max="1100" step="1" inputmode="decimal" data-input="est-${i}" id="est-${i}" placeholder="—" aria-label="Station ${s.name} estimated distance in kilometers"></td></tr>`).join('')}</tbody>
          </table></div></div>`)}
      </div>
      <div>
        ${panel('Epicenter map', 'Set each radius in kilometers, then turn on the circles one at a time.',
          `${canvas('map','map','Epicenter map with Stations A, B, and C. Station coordinates, circle controls, and location fields are below.',true)}
          <div class="inline map-tools"><div class="legend">${geometryLegend()}</div>${toggle('grid','Show grid',grid)}</div>
          ${M.STATIONS.map((s,i) => `<div class="radius-line">
            <label class="toggle"><input id="circle-${i}" type="checkbox" data-input="circle-${i}"><span>${legend(stationColor[i], 'Show station ' + s.name, i > 0)}</span></label>
            <input id="radius-${i}" type="number" min="0" max="1100" step="1" inputmode="decimal" data-input="radius-${i}" placeholder="Radius" aria-label="Station ${s.name} circle radius in kilometers">
          </div>`).join('')}
          <div class="inline">${btn('useDistances','Copy estimates to radii','class="quiet"')}</div>
          <p class="help" id="circleHint"></p>
          <div class="fields">
            ${number('guessX','My epicenter x (km)',0,M.MAP_SIZE,1,'guessX')}
            ${number('guessY','My epicenter y (km)',0,M.MAP_SIZE,1,'guessY')}
          </div>
          <details class="details"><summary>Station coordinates</summary>
            <div class="result-table"><table><thead><tr><th scope="col">Station</th><th scope="col">x (km)</th><th scope="col">y (km)</th></tr></thead>
            <tbody>${M.STATIONS.map(s => '<tr><th scope="row">' + s.name + '</th><td>' + s.x + '</td><td>' + s.y + '</td></tr>').join('')}</tbody></table></div>
          </details>
          <div class="inline answer-area">${btn('check','Check my work','class="primary"')}${btn('reveal','Show worked result','id="revealBtn" hidden')}</div>
          ${feedback('mainFeedback')}
          <div class="inline control-block">${btn('copyMap','Copy map image')}${btn('saveMap','Save map image')}</div>
          <p id="exportStatus" class="help" role="status"></p>`)}
        ${graphPanel(true)}
      </div>
    </div>`;
  }

  function stationButtons() {
    return `<div class="station-tabs segmented" role="group" aria-label="Station to measure">
      ${M.STATIONS.map((s,i) => btn('station-' + i, 'Station ' + s.name, 'data-station="' + i + '" aria-pressed="false"')).join('')}
    </div>`;
  }

  function graphPanel(hasStudentGraph) {
    return panel('Travel-time graphs', 'On the lag graph, find your S–P time on the vertical axis and read across to the curve.',
      `<label class="inline"><span>Graph</span><select id="graphType" data-input="graphType">
        ${hasStudentGraph ? '<option value="student">My S–P lag graph</option>' : ''}
        <option value="reference">Reference S–P lag graph</option><option value="travel">P and S travel-time curves</option>
      </select></label>
      ${canvas('travelGraph','tool-graph','Graph of travel time or S–P lag against distance, with a selectable guide.',true)}
      <div id="travelLegend" class="legend" hidden>${legend('#087267','P travel time')}${legend('#935112','S travel time',true)}</div>
      <div id="lagTools">
        <div class="inline">${mode === 'magnitude' && magPaper ? '' : btn('guideMeasured','Trace my measured lag')}${btn('clearGuide','Clear guide','class="quiet"')}
          ${toggle('closeUp','Zoom to 300–750 km',closeUp)}
        </div>
        <div class="fields">${number('guideValue','Lag guide (s)',0,140,.1,'guideValue')}</div>
      </div>
      <p id="travelGraphHint" class="help"></p>`, 'graph-column');
  }

  function magnitudeMarkup() {
    return `<div class="inline mode-switch segmented" role="group" aria-label="Magnitude activity">
      ${btn('caseMagnitude','Case measurements','aria-pressed="' + !magPaper + '"')}
      ${btn('paperMagnitude','Paper handout tools','aria-pressed="' + magPaper + '"')}
    </div>
    <div class="lab-grid section-gap">
      <div>
        ${magPaper ? graphPanel(false) : panel('Measure the station record', 'Mark both onsets. Measure the largest absolute S-wave excursion from the zero line.',
          `${stationButtons()}
          ${canvas('trace-active','chart magnitude-chart','Station seismogram with amplitude measured in millimeters. Numeric waveform samples are below.',true)}
          ${transport}
          <label class="inline"><span>Amplitude scale</span><select id="amplitudeScale" data-input="amplitudeScale">
            <option value="0">Shared station scale</option>
            ${[2,5,10,25,50,100,250,500].map(mm => '<option value="' + mm + '">±' + mm + ' mm</option>').join('')}
          </select></label>
          <p class="help">Choose a smaller range to enlarge a small trace. Increase the range if a peak is cut off.</p>
          ${traceControls()}
          <div class="metrics">
            <div class="metric"><span>Measured S–P lag</span><strong id="magLag">—</strong></div>
            <div class="metric"><span>My S amplitude</span><strong id="magAmplitude">—</strong></div>
          </div>
          <div class="fields">${number('magDist','Distance read from graph (km)',20,magnitudeStationMax,1,'magDist')}</div>
          <div class="inline">${btn('useEpicDist','Use my distance from Epicenter','id="useEpicDist"')}</div>
          <p id="distanceHint" class="help"></p>`)}
        ${!magPaper ? graphPanel(false) : ''}
      </div>
      <div>
        ${panel('Richter nomogram', magPaper ?
          'Enter a distance and amplitude from your handout. Read the magnitude where the straightedge crosses the middle scale.' :
          'Connect your station distance and S-wave amplitude. Read the magnitude where the straightedge crosses the middle scale.',
          `
          ${magPaper ? `<div class="fields">
              ${number('paperKm','Distance (km)',20,800,1,'paperKm')}
              ${number('paperMm','Amplitude (mm)',.1,500,.1,'paperMm')}
            </div>` : `<div class="metrics">
              <div class="metric"><span>My distance</span><strong id="lineDistance">—</strong></div>
              <div class="metric"><span>My amplitude</span><strong id="lineAmplitude">—</strong></div>
            </div>`}
          ${canvas('nomogram','tool-graph nomogram','Richter nomogram with distance, magnitude, and amplitude scales. The straightedge connects the two entered measurements.',false)}
          <div class="inline">${toggle('reference','Show 100 km / 1 mm reference line',showReference)}</div>
          <p id="lineHint" class="help"></p>
          <details class="details"><summary>Read the scale with numbers</summary>
            <p class="help">Find the distance correction in the table and estimate between rows when needed. Compute 3 + log₁₀(amplitude in mm) + distance correction.</p>
            <div class="result-table"><table><caption class="sr-only">Distance corrections</caption>
              <thead><tr><th scope="col">Distance (km)</th><th scope="col">Correction</th></tr></thead>
              <tbody>${M.CALIBRATION.map(([km, correction]) => '<tr><td>' + km + '</td><td>' + correction.toFixed(2) + '</td></tr>').join('')}</tbody>
            </table></div>
          </details>
          <div class="inline-form">${number('magRead','My magnitude reading',0,9,.1,'magRead')}${btn('check','Check my work','class="primary"')}</div>
          ${btn('reveal','Show worked result','id="revealBtn" hidden')}
          ${feedback('mainFeedback')}`)}
        ${!magPaper ? panel('Compare the three stations', 'Do your magnitude readings agree within the precision of the graph?',
          `<div class="result-table"><table>
            <caption class="sr-only">My readings by station</caption>
            <thead><tr><th scope="col">Station</th><th scope="col">Lag (s)</th><th scope="col">Distance (km)</th><th scope="col">Amp. (mm)</th><th scope="col">Magnitude</th></tr></thead>
            <tbody id="magRows"></tbody>
          </table></div><p class="help" id="magAgreement"></p>`) : ''}
        <p class="help single-note section-gap">This lab estimates local (Richter) magnitude with a classroom calibration. The USGS uses moment magnitude for large earthquakes.</p>
      </div>
    </div>`;
  }

  function render() {
    document.title = descriptions[mode][0] + ' · Earthquake Lab';
    byId('title').textContent = descriptions[mode][0];
    byId('description').textContent = descriptions[mode][1];
    byId('caseField').hidden = mode === 'recording' || (mode === 'magnitude' && magPaper);
    byId('caseSelect').value = data.selected;
    document.querySelectorAll('nav [data-mode]').forEach(link => {
      if (link.dataset.mode === mode) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    workspace.innerHTML = mode === 'recording' ? recordingMarkup() : mode === 'epicenter' ? epicenterMarkup() : magnitudeMarkup();
    activeCanvas = new Map();
    pointer = null;
    if (mode === 'magnitude' && !magPaper) {
      for (const record of currentCase().stations) {
        if (!valid(record.magDist) && record.dist >= 20 && record.dist <= magnitudeStationMax) record.magDist = record.dist;
      }
      save();
    }
    refresh();
  }

  function setValue(id, value, force = false) {
    const element = byId(id);
    if (!element || (!force && document.activeElement === element && element.type !== 'range' && element.tagName !== 'SELECT')) return;
    const formatted = value ?? '';
    if (element.value !== String(formatted)) element.value = formatted;
  }

  function setText(id, value) {
    const element = byId(id);
    if (element && element.textContent !== value) element.textContent = value;
  }

  function transportState() {
    const value = currentTime();
    workspace.querySelectorAll('.time-readout').forEach(output => {
      const text = value.toFixed(1) + ' s';
      if (output.textContent !== text) output.textContent = text;
    });
    workspace.querySelectorAll('.playhead').forEach(range => {
      range.max = coverage();
      range.value = value;
      range.setAttribute('aria-valuetext', value.toFixed(1) + ' seconds');
    });
    workspace.querySelectorAll('.play-btn').forEach(button => {
      const text = playing ? 'Pause' : (value >= coverage() ? 'Replay' : 'Play');
      if (button.textContent !== text) button.textContent = text;
    });
  }

  function refresh(force = false) {
    const paperView = mode === 'magnitude' && magPaper;
    const record = fields();
    const readingLag = lag(record);
    if (!paperView) {
      byId('probeControls').hidden = !showProbes;
      workspace.querySelectorAll('[data-probe]').forEach(button => button.setAttribute('aria-pressed', button.dataset.probe === activeProbe));
      const probes = mode === 'magnitude' ? ['p','s','amp'] : ['p','s'];
      for (const key of probes) {
        const maximum = key === 'amp' ? amplitudeRange() : coverage();
        byId('slide-' + key).max = key === 'amp' ? Math.max(maximum, record[key] || 0) : maximum;
        byId('manual-' + key).max = key === 'amp' ? 500 : maximum;
        setValue('slide-' + key, record[key] ?? 0, true);
        byId('slide-' + key).setAttribute('aria-valuetext', valid(record[key]) ? show(record[key]) + (key === 'amp' ? ' mm' : ' seconds') : 'Probe not placed');
        setValue('manual-' + key, record[key], force);
      }
      workspace.querySelectorAll('[data-station]').forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.station) === stationIndex()));
      byId('panWrap').hidden = zoom === 1;
      byId('pan').max = coverage();
      byId('pan').value = midpoint;
      byId('zoomIn').disabled = zoom >= 8;
      byId('zoomOut').disabled = zoom <= 1;
      byId('zoomReset').disabled = zoom <= 1;
      const speedControl = workspace.querySelector('.speed-control');
      if (speedControl) speedControl.value = String(playbackSpeed);
      setValue('sampleCenter', sampleCenter, force);
      setValue('sampleStep', sampleStep);
      transportState();
      updateSamples();
    }

    if (mode === 'recording') {
      setValue('recordSelect', recordIndex);
      setText('recordLag', valid(readingLag) ? show(readingLag) + ' s' : '—');
      setValue('recordDist', record.dist, force);
      if (recordIndex < 0) {
        const knownDistance = M.distance(data.position, M.RECORD_ORIGIN);
        setText('actualDistance', Math.round(knownDistance) + ' km');
        byId('nearSource').hidden = knownDistance > 35;
        setText('actualStation', data.position.x + ', ' + data.position.y + ' km');
        setValue('stationX', data.position.x, force);
        setValue('stationY', data.position.y, force);
        byId('logPoint').disabled = !valid(readingLag) || readingLag <= 0;
      }
      setText('studentGraphHint', data.points.length < 2 ? 'Collect at least two measurements to connect your points.' :
        (valid(guide) ? 'Guide at ' + show(guide) + ' s. Read the distance below the intersection.' : 'Select the graph or trace a measured lag to add a reading guide.'));
      updatePointTable();
    } else if (mode === 'epicenter') {
      for (const [i, row] of currentCase().stations.entries()) {
        setText('epilag' + i, show(lag(row)));
        setValue('est-' + i, row.dist, force);
        setValue('radius-' + i, row.radius, force);
        byId('circle-' + i).checked = row.circle;
      }
      setValue('guessX', currentCase().x, force);
      setValue('guessY', currentCase().y, force);
      setText('circleHint', circleMessage());
    } else if (mode === 'magnitude') {
      setValue('amplitudeScale', amplitudeScale);
      if (magPaper) {
        setValue('paperKm', paper.km, force);
        setValue('paperMm', paper.mm, force);
        setValue('magRead', paper.estimate, force);
      } else {
        setText('magLag', valid(readingLag) ? show(readingLag) + ' s' : '—');
        setText('magAmplitude', valid(record.amp) ? show(record.amp) + ' mm' : '—');
        setText('lineDistance', valid(record.magDist) ? show(record.magDist, 0) + ' km' : '—');
        setText('lineAmplitude', valid(record.amp) ? show(record.amp) + ' mm' : '—');
        setValue('magDist', record.magDist, force);
        setValue('magRead', record.mag, force);
        byId('useEpicDist').disabled = !(record.dist >= 20 && record.dist <= magnitudeStationMax);
        setText('distanceHint', valid(record.dist) ? 'Your estimate for this station in Epicenter is ' + show(record.dist, 0) + ' km.' :
          'Use the lag graph to estimate distance, or carry in your estimate from Epicenter.');
        const rows = currentCase().stations;
        byId('magRows').innerHTML = rows.map((r,i) => `<tr><th scope="row">${M.STATIONS[i].name}</th><td>${show(lag(r))}</td><td>${show(r.magDist,0)}</td><td>${show(r.amp)}</td><td>${show(r.mag)}</td></tr>`).join('');
        const estimates = rows.map(r => r.mag);
        setText('magAgreement', estimates.every(valid) ?
          'Spread of your readings: ' + show(Math.max(...estimates) - Math.min(...estimates)) + ' magnitude units.' :
          'Enter a reading for each station to compare them.');
      }
      const lineValues = nomogramValues();
      setText('lineHint', lineValues ? 'Read the point where the line crosses the center scale.' :
        'Enter a distance from 20 to 800 km and an amplitude from 0.1 to 500 mm to place a straightedge.');
    }

    if (byId('travelGraph')) {
      setValue('graphType', graphType);
      setValue('guideValue', guide, force);
      byId('travelLegend').hidden = graphType !== 'travel';
      byId('lagTools').hidden = graphType === 'travel';
      setText('travelGraphHint', graphHelp());
    }
    presentCheck();
    queueDraw();
  }

  let tableCache = '';
  function updatePointTable() {
    const target = byId('studentTable');
    const key = JSON.stringify(data.points);
    if (target.dataset.points === key) return;
    target.dataset.points = key;
    if (!data.points.length) {
      target.innerHTML = '<p class="help">No measurements recorded yet.</p>';
      return;
    }
    target.innerHTML = `<table><caption class="sr-only">My lag measurements</caption>
      <thead><tr><th scope="col">Distance (km)</th><th scope="col">S–P lag (s)</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>${data.points.map(pt => `<tr><td>${pt.km}</td><td>${show(pt.lag)}</td>
        <td>${btn('remove-' + pt.km,'Remove','aria-label="Remove ' + pt.km + ' kilometer measurement"')}</td></tr>`).join('')}</tbody></table>`;
  }

  function updateSamples() {
    const target = byId('sampleRows');
    if (!target || !target.closest('details').open) return;
    const trace = traceNow();
    const key = [mode, recordIndex, data.selected, stationIndex(), trace.distance, currentTime(), sampleCenter, sampleStep].join('/');
    if (tableCache === key && target.childElementCount) return;
    tableCache = key;
    const rows = [];
    for (let i = 0; i < 16; i++) {
      const t = round(sampleCenter + i * sampleStep);
      if (t > coverage()) break;
      const tIndex = Math.round(t / M.STEP);
      const hasRecord = (mode === 'recording' && recordIndex >= 0) || t <= currentTime();
      const value = hasRecord ? show(trace.values[tIndex] ?? 0, 2) : '—';
      rows.push('<tr><td>' + show(t) + '</td><td>' + value + '</td></tr>');
    }
    target.innerHTML = rows.join('');
  }

  function circleMessage() {
    const rows = currentCase().stations;
    const circles = rows.filter(record => record.circle && record.radius > 0);
    if (circles.length === 0) return 'Set a radius and turn on a station circle.';
    if (circles.length === 1) return 'Any point on the first circle is a possible location.';
    if (circles.length === 2) {
      const indices = rows.flatMap((r,i) => r.circle && r.radius > 0 ? [i] : []);
      const [a,b] = indices;
      const count = M.circleCrossings(M.STATIONS[a],rows[a].radius,M.STATIONS[b],rows[b].radius).length;
      if (count === 0) return 'These circles miss each other. Recheck the lag or distance estimates.';
      return count === 1 ? 'These two circles touch once. Compare that location with the third circle.' :
        'These two circles cross twice. Use the third circle to choose between them.';
    }
    return 'Mark the point where the three circles meet or come closest together.';
  }

  function graphHelp() {
    if (graphType === 'travel') return 'At a fixed distance, the vertical separation of the P and S curves is the S–P lag.';
    if (graphType === 'student' && data.points.length < 2) return 'Add points in Recording Station to build your graph, or use the reference graph.';
    if (!valid(guide)) return 'Select the graph or enter your measured lag to place a guide.';
    if (closeUp && (guide < 30 || guide > 750 * M.LAG_PER_KM)) return 'Turn off the zoom to see this guide.';
    if (graphType === 'student') {
      const measurements = data.points.map(pt => pt.lag);
      if (guide < Math.min(...measurements) || guide > Math.max(...measurements)) return 'This lag falls outside the values you measured. Try the reference graph.';
    }
    return 'Guide at ' + show(guide) + ' s. Follow it to the distance axis.';
  }

  function nomogramValues() {
    const record = fields();
    const km = magPaper ? paper.km : record.magDist;
    const mm = magPaper ? paper.mm : record.amp;
    return valid(km) && valid(mm) && km >= 20 && km <= 800 && mm >= .1 && mm <= 500 ? { km, mm } : null;
  }

  function queueDraw() {
    if (!paintFrame) paintFrame = requestAnimationFrame(() => {
      paintFrame = 0;
      draw();
    });
  }

  function draw(live = false) {
    if (!mode) return;
    const time = currentTime();
    if (mode === 'recording') {
      const trace = recordTrace();
      drawTrace('trace-0', trace, fields(), recordIndex < 0 ? 'Station A' : 'Mystery trace ' + (recordIndex + 1), recordIndex < 0 ? time : coverage(), true);
    } else if (mode === 'epicenter') {
      caseTraces().forEach((trace,i) => {
        const id = 'trace-' + i;
        byId(id).classList.toggle('active-chart', i === stationIndex());
        drawTrace(id, trace, fields(i), 'Station ' + M.STATIONS[i].name, time, i === stationIndex());
      });
    } else if (!magPaper) {
      drawTrace('trace-active', traceNow(), fields(), 'Station ' + M.STATIONS[stationIndex()].name, time, true);
    }
    if (byId('map') && (!live || mode === 'recording')) activeCanvas.set('map', P.map(byId('map'), mapOptions()));
    if (live) return;
    if (byId('studentGraph')) activeCanvas.set('studentGraph', P.graph(byId('studentGraph'), { type: 'student', points: data.points, guide }));
    if (byId('travelGraph')) activeCanvas.set('travelGraph', P.graph(byId('travelGraph'), {
      type: graphType, points: data.points, guide, closeUp: closeUp && graphType !== 'travel',
    }));
    if (byId('nomogram')) {
      const endpoints = nomogramValues();
      const result = magPaper ? paper.reveal : activeCheck().reveal;
      P.nomogram(byId('nomogram'), {
        ...endpoints, showReference,
        revealed: result && endpoints ? M.estimateMagnitude(endpoints.km, endpoints.mm) : null,
      });
    }
  }

  function drawTrace(id, trace, record, station, time, active) {
    const span = coverage() / zoom;
    const start = M.clamp(midpoint - span / 2, 0, coverage() - span);
    const isMagnitude = mode === 'magnitude';
    const maxAmplitude = isMagnitude ? amplitudeRange() : mode === 'recording' ? 62 : Math.max(...caseTraces().map(item => item.peak)) * 1.12;
    activeCanvas.set(id, P.drawTrace(byId(id), trace, {
      station, time, view: { start, end: start + span }, maxAmplitude, showAmplitude: isMagnitude,
      probes: showProbes && active ? record : null,
      practice: mode === 'recording' && recordIndex >= 0,
      reveal: isMagnitude || mode === 'recording' ? !!activeCheck().reveal : false,
    }));
  }

  function mapOptions() {
    if (mode === 'recording') return {
      grid, origin: M.RECORD_ORIGIN, stations: [{ ...data.position, name: 'A' }], waves: showWaves, time: currentTime(),
    };
    const item = currentCase();
    return {
      grid, stations: M.STATIONS, origin: activeCheck().reveal ? M.CASES[data.selected] : null,
      guess: valid(item.x) && valid(item.y) ? { x:item.x, y:item.y } : null,
      circles: item.stations.flatMap((r,i) => r.circle && r.radius > 0 ? [{
        station: M.STATIONS[i], km:r.radius, dash:[[], [9,5], [2,5]][i],
      }] : []),
    };
  }

  function presentCheck() {
    const view = mode === 'magnitude' && magPaper ? paper : activeCheck();
    const revealButton = byId('revealBtn');
    if (revealButton) {
      revealButton.hidden = !view.ready;
      revealButton.textContent = view.reveal ? 'Hide worked result' : 'Show worked result';
    }
    const note = byId('mainFeedback');
    if (!note) return;
    note.dataset.tone = view.tone || '';
    const content = (view.feedback || '') + (view.reveal ? workedResult() : '');
    if (note.innerHTML !== content) note.innerHTML = content;
  }

  const list = items => '<ul>' + items.map(item => '<li>' + item + '</li>').join('') + '</ul>';
  function probeHints(record, trace) {
    const hints = [];
    if (!valid(record.p) || !valid(record.s)) return ['Place both arrival probes.'];
    if (record.p >= record.s) return ['Place the P probe before the S probe.'];
    if (Math.abs(record.p - trace.p) > 2) hints.push('Revisit the P onset. Look for the first sustained motion.');
    if (Math.abs(record.s - trace.s) > 2) hints.push('Revisit the S onset. Look for the next distinct change in the trace.');
    return hints;
  }

  function check() {
    const record = fields();
    let result;
    let ready = false;

    if (mode === 'recording') {
      result = probeHints(record, recordTrace());
      ready = valid(lag(record)) && lag(record) > 0 && (recordIndex < 0 || valid(record.dist));
      if (recordIndex >= 0) {
        if (!valid(record.dist)) result.push('Enter a distance you read from the graph.');
        else if (Math.abs(record.dist - recordTrace().distance) > 35) result.push('Recheck the conversion from measured lag to distance.');
      }
    } else if (mode === 'epicenter') {
      const set = currentCase();
      const event = M.CASES[data.selected];
      result = [];
      ready = set.stations.every(r => valid(lag(r)) && lag(r) > 0 && r.dist > 0 && r.radius > 0 && r.circle)
        && valid(set.x) && valid(set.y);
      set.stations.forEach((r,i) => {
        const prefix = 'Station ' + M.STATIONS[i].name + '. ';
        const trace = caseTraces()[i];
        result.push(...probeHints(r, trace).map(hint => prefix + hint));
        if (!(r.dist > 0)) result.push(prefix + 'Enter your distance estimate.');
        else if (Math.abs(r.dist - trace.distance) > 30) result.push(prefix + 'Recheck the distance you read from the graph.');
        if (!r.circle || !(r.radius > 0)) result.push(prefix + 'Set a radius and show its circle.');
        else if (r.dist > 0 && Math.abs(r.radius - r.dist) > 15) result.push(prefix + 'Compare the circle radius with your estimated distance.');
      });
      if (!valid(set.x) || !valid(set.y)) result.push('Mark your best epicenter on the map or enter its coordinates.');
      else if (M.distance(set, event) > 36) result.push('Revisit where the three circles meet or come closest.');
    } else if (magPaper) {
      const endpoints = nomogramValues();
      result = [];
      ready = !!endpoints && valid(paper.estimate);
      if (!endpoints) result.push('Enter a valid distance and amplitude.');
      if (!valid(paper.estimate)) result.push('Enter the magnitude you read at the middle scale.');
      else if (endpoints && Math.abs(paper.estimate - M.estimateMagnitude(endpoints.km, endpoints.mm)) > .16) {
        result.push('Follow the straightedge to the center scale and check the tick marks.');
      }
    } else {
      const trace = traceNow();
      result = probeHints(record, trace);
      ready = valid(lag(record)) && lag(record) > 0 && !!nomogramValues() && valid(record.mag);
      if (!valid(record.magDist)) result.push('Enter the distance you read from the lag graph.');
      else if (Math.abs(record.magDist - trace.distance) > 30) result.push('Recheck the distance you read from the graph.');
      if (!(record.amp > 0)) result.push('Measure the largest S-wave excursion from zero.');
      else if (Math.abs(record.amp - trace.peak) > Math.max(.6, trace.peak * .12)) {
        result.push('Revisit the largest absolute S-wave excursion. Check peaks both above and below zero.');
      }
      if (!valid(record.mag)) result.push('Enter the magnitude you read at the middle scale.');
      const endpoints = nomogramValues();
      if (valid(record.mag) && endpoints && Math.abs(record.mag - M.estimateMagnitude(endpoints.km, endpoints.mm)) > .16) {
        result.push('Follow the straightedge to the center scale and recheck your reading.');
      }
    }

    const status = mode === 'magnitude' && magPaper ? paper : activeCheck();
    const success = mode === 'recording' ? 'Your readings agree with this record.' :
      mode === 'epicenter' ? 'Your location and station measurements agree with this event.' :
        'Your reading agrees with the nomogram within the graph’s precision.';
    status.feedback = result.length ? '<strong>Take another look</strong>' + list(result) : '<strong>' + success + '</strong>';
    status.tone = result.length ? 'hint' : 'success';
    status.ready = ready;
    refresh();
  }

  function clearCheck(status = mode === 'magnitude' && magPaper ? paper : activeCheck()) {
    status.feedback = '';
    status.ready = false;
    status.reveal = false;
    status.tone = '';
  }

  function workedResult() {
    if (mode === 'epicenter') {
      const event = M.CASES[data.selected];
      return '<p><strong>Modeled epicenter</strong> (' + event.x + ', ' + event.y + ') km.</p>' +
        list(caseTraces().map((trace,i) => 'Station ' + M.STATIONS[i].name + ' · S–P ' + show(trace.s - trace.p) + ' s · ' + show(trace.distance,0) + ' km.'));
    }
    if (mode === 'magnitude' && magPaper) {
      return '<p><strong>Nomogram result</strong> ' + show(M.estimateMagnitude(paper.km, paper.mm)) + '.</p>';
    }
    const trace = traceNow();
    const timing = 'P at ' + show(trace.p) + ' s, S at ' + show(trace.s) + ' s, lag ' + show(trace.s - trace.p) + ' s, distance ' + show(trace.distance,0) + ' km.';
    if (mode !== 'magnitude') return '<p>' + timing + '</p>';
    return '<p>' + timing + ' Peak S amplitude ' + show(trace.peak) + ' mm. Modeled local magnitude ' + show(M.CASES[data.selected].magnitude) + '.</p>';
  }

  function selectStation(index) {
    currentState().station = index;
    amplitudeScale = 0;
    activeProbe = 'p';
    guide = null;
    sampleCenter = 0;
  }

  function changePosition(point, preset = null) {
    if (point.x === data.position.x && point.y === data.position.y) return;
    data.position = point;
    data.recording = emptyRecord();
    const presetInput = byId('preset');
    if (presetInput) presetInput.value = preset ?? '';
    stop();
    recordingTime = 0;
    activeProbe = 'p';
    clearCheck();
    resetViewport();
    save();
  }

  function chooseDistance(km) {
    if (km === 'start') return changePosition({ ...M.START_STATION }, km);
    changePosition({ x: M.RECORD_ORIGIN.x - Number(km) * .8, y: M.RECORD_ORIGIN.y + Number(km) * .6 }, km);
  }

  function setProbe(key, value, point = null) {
    const record = fields();
    if (key === 'amp') {
      const previous = record.ampPoint;
      if (record.amp === value && previous?.time === point?.time && previous?.sign === point?.sign) return;
      record.ampPoint = point;
    } else if (record[key] === value) return;
    record[key] = value;
    clearCheck();
    if (mode === 'epicenter' || mode === 'magnitude') {
      clearCheck(currentState().epicenter);
      clearCheck(currentState().magnitude[stationIndex()]);
    }
    save();
  }

  function setCase(index) {
    if (!M.CASES[index] || index === data.selected) return;
    stop();
    data.selected = index;
    amplitudeScale = 0;
    activeProbe = 'p';
    resetViewport();
    save();
    render();
  }

  function addPoint() {
    const measured = lag(fields());
    if (!(measured > 0)) return;
    const km = Math.round(M.distance(data.position, M.RECORD_ORIGIN));
    const existing = data.points.find(point => point.km === km);
    if (existing) existing.lag = measured;
    else data.points.push({ km, lag: measured });
    data.points.sort((a,b) => a.km - b.km);
    setText('logStatus', (existing ? 'Updated' : 'Added') + ' the ' + km + ' km measurement.');
    save();
  }

  function traceMeasured() {
    const measured = lag(fields());
    if (measured > 0) guide = measured;
    else if (mode === 'recording') setText('logStatus', 'Place both arrival probes to use your measured lag.');
    else {
      byId('guideValue').focus();
      byId('travelGraphHint').textContent = 'Place both probes or enter a lag from your handout.';
    }
  }

  async function exportMap(copy) {
    const options = mapOptions();
    const canvas = document.createElement('canvas');
    canvas.width = 850;
    canvas.height = 710;
    const visible = options.circles.map(({ station, km }) => station.name + ' ' + km + ' km');
    options.caption = {
      title: 'Earthquake Lab · ' + M.CASES[data.selected].name,
      detail: (visible.length ? 'Radii: ' + visible.join('  /  ') : 'No station circles shown') +
        (options.guess ? '   •   Estimate (' + options.guess.x + ', ' + options.guess.y + ') km' : ''),
    };
    P.map(canvas, options);
    const url = canvas.toDataURL('image/png');
    if (copy && navigator.clipboard?.write && typeof ClipboardItem === 'function') {
      try {
        const blob = new Promise((resolve, reject) => {
          canvas.toBlob(result => result ? resolve(result) : reject(new Error('PNG encoding failed')), 'image/png');
        });
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        setText('exportStatus', 'Map copied. Paste it into your document.');
        return;
      } catch {
        // Save a PNG when the browser disallows clipboard images.
      }
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = 'earthquake-' + M.CASES[data.selected].name.toLowerCase().replaceAll(' ', '-') + '.png';
    document.body.append(link);
    link.click();
    link.remove();
    setText('exportStatus', copy ? 'The map image was saved as a PNG. Insert it into your document.' : 'Map saved as a PNG.');
  }

  workspace.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const action = button.dataset.action;
    let messageAfterRefresh = '';
    if (action.startsWith('station-')) {
      selectStation(Number(action.slice(-1)));
    } else if (action.startsWith('remove-')) {
      const distance = Number(action.slice(7));
      data.points = data.points.filter(point => point.km !== distance);
      save();
    } else {
      switch (action) {
        case 'play':
          if (playing) stop();
          else {
            if (currentTime() >= coverage()) setTime(0);
            playing = true;
            lastFrame = performance.now();
            raf = requestAnimationFrame(playFrame);
          }
          break;
        case 'rewind':
          stop();
          setTime(0);
          resetViewport();
          break;
        case 'full':
          stop();
          setTime(coverage());
          break;
        case 'zoomIn':
          if (zoom === 1) {
            const reading = fields()[activeProbe];
            if (activeProbe !== 'amp' && valid(reading)) midpoint = reading;
          }
          zoom = Math.min(8, zoom * 2);
          break;
        case 'zoomOut': zoom = Math.max(1, zoom / 2); break;
        case 'zoomReset': resetViewport(); break;
        case 'probeP': activeProbe = 'p'; break;
        case 'probeS': activeProbe = 's'; break;
        case 'probeAmp': activeProbe = 'amp'; break;
        case 'logPoint': addPoint(); break;
        case 'prediction':
          chooseDistance('500');
          setText('logStatus', 'Station set to 500 km. Record your prediction, then run the experiment.');
          break;
        case 'guideMeasured':
          traceMeasured();
          if (byId('travelGraph') && !(mode === 'magnitude' && magPaper) && !(lag(fields()) > 0)) {
            messageAfterRefresh = 'Place both probes or enter a lag from your handout.';
          }
          break;
        case 'clearGuide': guide = null; break;
        case 'useDistances': {
          let changed = false;
          currentCase().stations.forEach(row => {
            if (row.dist > 0) {
              row.radius = row.dist;
              changed = true;
            }
          });
          if (changed) {
            clearCheck();
            save();
          }
          break;
        }
        case 'check': check(); return;
        case 'reveal': {
          const status = mode === 'magnitude' && magPaper ? paper : activeCheck();
          if (!status.ready) return;
          status.reveal = !status.reveal;
          break;
        }
        case 'saveMap': void exportMap(false); return;
        case 'copyMap': void exportMap(true); return;
        case 'useEpicDist':
          fields().magDist = fields().dist;
          clearCheck();
          save();
          break;
        case 'caseMagnitude':
        case 'paperMagnitude': {
          const next = action === 'paperMagnitude';
          if (next === magPaper) return;
          stop();
          magPaper = next;
          graphType = 'reference';
          resetViewport();
          render();
          workspace.querySelector('[data-action="' + action + '"]').focus();
          return;
        }
        case 'samplesBack': sampleCenter = round(Math.max(0, sampleCenter - 16 * sampleStep)); break;
        case 'samplesNext': sampleCenter = round(Math.min(coverage(), sampleCenter + 16 * sampleStep)); break;
        default: return;
      }
    }
    refresh();
    if (messageAfterRefresh) setText('travelGraphHint', messageAfterRefresh);
  });

  function inputValue(input) {
    const value = input.valueAsNumber;
    if (!Number.isFinite(value) || (input.min !== '' && value < Number(input.min)) ||
      (input.max !== '' && value > Number(input.max))) return null;
    return value;
  }

  workspace.addEventListener('input', event => {
    const input = event.target;
    const type = input.dataset.input;
    if (!type) return;
    const v = inputValue(input);
    if (type.startsWith('probe-')) {
      const key = type.slice(6);
      activeProbe = key;
      setProbe(key, v);
    } else if (type.startsWith('est-') || type.startsWith('radius-') || type.startsWith('circle-')) {
      const [kind, index] = type.split('-');
      const record = fields(Number(index));
      if (kind === 'est') record.dist = v;
      else if (kind === 'radius') record.radius = v;
      else record.circle = input.checked;
      clearCheck();
      save();
    } else {
      switch (type) {
        case 'recordSelect':
          stop();
          recordIndex = Number(input.value);
          activeProbe = 'p';
          resetViewport();
          render();
          byId('recordSelect').focus();
          return;
        case 'preset':
          if (input.value) chooseDistance(input.value);
          break;
        case 'stationX':
        case 'stationY':
          if (v !== null) {
            const prop = type === 'stationX' ? 'x' : 'y';
            changePosition({ ...data.position, [prop]: Math.round(v) });
          }
          break;
        case 'probes': showProbes = input.checked; break;
        case 'grid': grid = input.checked; break;
        case 'waves': showWaves = input.checked; break;
        case 'reference': showReference = input.checked; break;
        case 'speed': playbackSpeed = Number(input.value); break;
        case 'playhead':
          stop();
          if (v !== null) setTime(v);
          break;
        case 'pan':
          if (v !== null) midpoint = v;
          break;
        case 'sampleCenter':
          if (v !== null) sampleCenter = v;
          break;
        case 'amplitudeScale': amplitudeScale = Number(input.value); break;
        case 'sampleStep': sampleStep = Number(input.value); break;
        case 'graphType': graphType = input.value; break;
        case 'closeUp': closeUp = input.checked; break;
        case 'guideValue': guide = v; break;
        case 'recordDist':
          fields().dist = v;
          clearCheck();
          save();
          break;
        case 'guessX':
        case 'guessY':
          currentCase()[type === 'guessX' ? 'x' : 'y'] = v;
          clearCheck();
          save();
          break;
        case 'magDist':
          fields().magDist = v;
          clearCheck();
          save();
          break;
        case 'magRead':
          if (magPaper) paper.estimate = v;
          else {
            fields().mag = v;
            save();
          }
          clearCheck();
          break;
        case 'paperKm':
        case 'paperMm':
          paper[type === 'paperKm' ? 'km' : 'mm'] = v;
          clearCheck();
          break;
        default: return;
      }
    }
    refresh();
  });

  workspace.addEventListener('focusout', event => {
    if (event.target.matches('input[type="number"][data-input]')) refresh(true);
  });

  function updatePointer(event, target) {
    const box = target.getBoundingClientRect();
    const hit = activeCanvas.get(target.id)?.hit(event.clientX - box.left, event.clientY - box.top);
    if (hit === undefined || hit === null) return;
    if (target.id === 'map') {
      if (mode === 'recording') changePosition(hit);
      else {
        currentCase().x = hit.x;
        currentCase().y = hit.y;
        clearCheck();
        save();
      }
    } else if (target.id === 'studentGraph' || target.id === 'travelGraph') {
      if (target.id === 'travelGraph' && graphType === 'travel') return;
      guide = round(hit);
    } else if (target.id.startsWith('trace-')) {
      if (!showProbes) return;
      if (mode === 'epicenter' && Number(target.id.slice(-1)) !== stationIndex()) selectStation(Number(target.id.slice(-1)));
      const availableTime = mode === 'recording' && recordIndex >= 0 ? coverage() : currentTime();
      if (hit.t > availableTime + .05) return;
      if (activeProbe === 'amp') {
        const value = M.clamp(Math.abs(hit.amplitude), 0, amplitudeRange());
        setProbe('amp', round(value), { time: hit.t, sign: Math.sign(hit.amplitude) });
      } else {
        setProbe(activeProbe, round(hit.t));
      }
    }
    refresh(true);
  }

  workspace.addEventListener('pointerdown', event => {
    const target = event.target.closest('canvas[data-interactive]');
    if (!target || !event.isPrimary || event.button !== 0) return;
    pointer = { id: event.pointerId, target };
    target.setPointerCapture(event.pointerId);
    updatePointer(event, target);
  });
  workspace.addEventListener('pointermove', event => {
    if (pointer?.id === event.pointerId) updatePointer(event, pointer.target);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    workspace.addEventListener(type, event => {
      if (pointer?.id === event.pointerId) pointer = null;
    });
  }

  byId('caseSelect').innerHTML = M.CASES.map((item,i) => '<option value="' + i + '">' + item.name + '</option>').join('');
  byId('caseSelect').addEventListener('change', event => setCase(Number(event.target.value)));
  workspace.addEventListener('toggle', updateSamples, true);
  window.addEventListener('hashchange', switchMode);
  if (typeof ResizeObserver === 'function') new ResizeObserver(queueDraw).observe(workspace);
  else window.addEventListener('resize', queueDraw);
  switchMode();
})();
