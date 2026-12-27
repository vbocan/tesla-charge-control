// The dashboard: takes each update from the server (SSE), writes the numbers into
// the page and hands the same numbers to the 3D scene (scene.js) if it is there.
// tr(), trIn(), setTr(), num() and I18N come from i18n.js.

const LOAD_MAX = (typeof CONFIG !== 'undefined' && CONFIG.maxOutputW) || 6000;

let connected = false;
let lastUpdateTime = 0;

// --- Helpers ---

const $ = id => document.getElementById(id);

function setText(id, text) {
  const el = $(id);
  if (el && el.textContent !== text) el.textContent = text;
}

function setWidth(id, pct) {
  const el = $(id);
  if (el) el.style.width = Math.min(100, Math.max(0, pct)) + '%';
}

function fmtKW(w) {
  return num(Math.abs(w) / 1000, 2) + ' kW';
}

function fmtHM(hours) {
  if (hours < 0) return '--';
  let h = Math.floor(hours);
  let m = Math.round((hours - h) * 60);
  if (m === 60) { h++; m = 0; }
  return fmtMinutes(h * 60 + m, true);
}

// 8.24 -> "8:14"
function fmtClock(hours) {
  const mins = Math.round(hours * 60);
  return Math.floor(mins / 60) + ':' + String(mins % 60).padStart(2, '0');
}

// Fills a bar from its centre: left for negative values, right for positive ones.
function setTwoWay(id, value, negMax, posMax) {
  const el = $(id);
  if (!el) return;
  const share = Math.min(1, Math.abs(value) / ((value < 0 ? negMax : posMax) || 1)) * 50;
  el.style.width = share + '%';
  el.style.left = (value < 0 ? 50 - share : 50) + '%';
}

// --- Connection status ---

const STALE_THRESHOLD_S = 30; // data older than this = offline

function updateStatus() {
  const el = document.getElementById('timestamp');
  const dot = document.getElementById('statusDot');
  if (!el || !dot) return;

  if (!lastUpdateTime) {
    el.textContent = tr('Connecting…');
    el.title = tr('Waiting for first data from the inverter.');
    dot.classList.remove('connected');
    dot.classList.remove('offline');
    return;
  }

  const ago = Math.round((Date.now() - lastUpdateTime) / 1000);
  const stale = ago > STALE_THRESHOLD_S || !connected;
  // Show the "X ago" suffix only once the gap clearly exceeds a single poll
  // cycle, so a stray late packet doesn't briefly show "(7s ago)".
  const showAge = ago > 10;

  if (stale) {
    el.textContent = tr('Offline ({0} ago)', fmtAgo(ago));
    el.title = tr('Last update {0} ago.', fmtAgo(ago));
    dot.classList.remove('connected');
    dot.classList.add('offline');
  } else if (showAge) {
    el.textContent = tr('Connected ({0} ago)', fmtAgo(ago));
    el.title = tr('Last fresh data {0} ago — inverter may be struggling.', fmtAgo(ago));
    dot.classList.add('connected');
    dot.classList.remove('offline');
  } else {
    el.textContent = tr('Connected');
    el.title = tr('Live data every {0}s.', CONFIG.pollIntervalS);
    dot.classList.add('connected');
    dot.classList.remove('offline');
  }
}

function fmtAgo(seconds) {
  if (seconds < 2) return tr('a moment');
  if (seconds < 60) return tr('{0}s', seconds);
  if (seconds < 3600) return tr('{0}m {1}s', Math.floor(seconds / 60), seconds % 60);
  return tr('{0}h {1}m', Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60));
}

// --- Data Update ---

let lastPayload = null;

function updateDashboard(payload) {
  lastPayload = payload;

  // Use the server's timestamp of the last successful inverter read so the age
  // is accurate across browser refreshes (the cached SSE payload still carries
  // the original read time, not the resend time).
  lastUpdateTime = payload.inverter_ok_unix_ms || Date.now();
  render(payload);
}

function render(payload) {
  const d = payload.data;
  const t = CONFIG.teslaEnabled && payload.tesla && payload.tesla.enabled ? payload.tesla : null;
  updateStatus();

  applySky(payload.sun);
  updateFlows(d, t);
  updateDevices(d, payload.projection, payload.sun, (t && t.twc) || {});
  if (t) updateTesla(t);
  feedScene();
}

// --- Live flows: the headline, the tags on the model and the "Right now" bars ---

// What the car draws, and whether that counts as charging. The wall connector's
// own reading is the car's real draw; fall back to the commanded power while it
// is offline. The contactor is what actually feeds the car: with it open, the few
// dozen watts the connector still reports are its own idle draw, not a charge.
function carDraw(t) {
  if (!t) return {watts: 0, charging: false, measured: false};
  const twc = t.twc;
  if (twc && twc.online) {
    const w = twc.actual_power_w || 0;
    return {watts: w, charging: twc.contactor_closed && w >= 100, measured: true};
  }
  const w = t.power_w || 0;
  return {watts: w, charging: w >= 100, measured: false};
}

// The inverter measures the house and the car together. Take the car out only
// when the wall connector has really measured it.
function splitLoad(d, car) {
  const carW = car.measured && car.charging ? Math.min(car.watts, Math.max(0, d.load_power)) : 0;
  return {car: carW, home: Math.max(0, d.load_power - carW)};
}

// The inverter numbers its two strings; the config says which one faces east.
function roofSides(d) {
  const string = n => ({w: d['pv' + n + '_w'], v: d['pv' + n + '_v'], a: d['pv' + n + '_a']});
  const east = CONFIG.pvEastString === 2 ? 2 : 1;
  return {east: string(east), west: string(3 - east)};
}

function updateFlows(d, t) {
  const car = carDraw(t);
  const load = splitLoad(d, car);

  setText('pfSolar', fmtKW(d.total_pv));
  for (const [side, s] of Object.entries(roofSides(d))) {
    const id = side === 'east' ? 'pfEast' : 'pfWest';
    setText(id, fmtKW(s.w));
    setText(id + 'Sub', s.w > 10 ? tr('producing') : tr('no sun'));
  }
  setText('pfBatt', d.batt_soc + '%');
  setText('pfBattSub',
    d.batt_power < -10 ? tr('charging, {0}', fmtKW(d.batt_power)) : d.batt_power > 10 ? tr('supplying {0}', fmtKW(d.batt_power)) : tr('idle'));
  setText('pfGrid', fmtKW(d.grid_power));
  setText('pfGridSub', gridDown(t) ? tr('outage') : d.grid_power < -10 ? tr('exporting') : d.grid_power > 10 ? tr('importing') : tr('balanced'));
  setText('pfHouse', fmtKW(load.home));
  setText('pfHouseSub', car.charging && !car.measured ? tr('with the car') : trIn('home', 'in use'));

  const node = $('pfCarNode');
  if (node) node.style.display = t ? '' : 'none';
  setText('pfCar', car.charging ? fmtKW(car.watts) : carBattery(t));
  setText('pfCarSub', car.charging ? tr('charging') : twcSeesCar(t && t.twc) ? tr('plugged in') : tr('not plugged in'));

  // Everything in use, against the most the inverter can deliver.
  const frac = Math.min(Math.max(d.load_power, 0), LOAD_MAX) / LOAD_MAX;
  const level = frac >= 0.9 ? 'high' : frac >= 0.7 ? 'warn' : 'ok';
  setText('loadNow', fmtKW(d.load_power));
  setText('loadMax', num(LOAD_MAX / 1000, 1) + ' kW');
  setText('limitNote', level === 'high' ? tr(', near the limit') : '');
  setWidth('limitFill', frac * 100);
  const meter = $('limitMeter');
  if (meter) meter.setAttribute('data-level', level);

  setText('flowNote', headline(d, car, t));

  const kw = w => w / 1000;
  drawBalance('balNow', 'kW', 2,
    [['solar', tr('Solar'), kw(d.total_pv)], ['batt', tr('Battery'), kw(Math.max(0, d.batt_power))], ['grid', tr('Grid'), kw(Math.max(0, d.grid_power))]],
    [['home', car.charging && !car.measured ? tr('Home and car') : tr('Home'), kw(load.home)], ['car', tr('Car'), kw(load.car)],
      ['batt', tr('Battery'), kw(Math.max(0, -d.batt_power))], ['grid', tr('Grid'), kw(Math.max(0, -d.grid_power))],
      ['self', tr('Inverter'), kw(Math.max(0, d.self_consumption))]]);
  drawBalance('balToday', 'kWh', 1,
    [['solar', tr('Solar'), d.daily_production], ['batt', tr('Battery'), d.daily_batt_discharge], ['grid', tr('Bought from the grid'), d.daily_bought]],
    [['home', t ? tr('Home and car') : tr('Home'), d.daily_consumption], ['batt', tr('Battery'), d.daily_batt_charge], ['grid', tr('Sold to the grid'), d.daily_sold]]);
}

function gridDown(t) { return !!t && t.paused === 'outage'; }

function carBattery(t) {
  return t && t.vehicle && t.vehicle.available ? t.vehicle.battery_level + '%' : '--';
}

const listWords = (a, and = ' and ') => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + and + a[a.length - 1];

// One sentence that says who is feeding whom, e.g. "Solar is running the house
// and charging the battery and the car." Flows under 50 W don't count.
function headline(d, car, t) {
  if (gridDown(t)) return d.total_pv > 50 ? tr('The grid is down. The house runs on solar and battery.') : tr('The grid is down. The house runs on its battery.');
  const from = [];
  if (d.total_pv > 50) from.push('solar');
  if (d.batt_power > 50) from.push('battery');
  if (d.grid_power > 50) from.push('grid');
  if (!from.length) return tr('Almost nothing is flowing right now.');
  if (I18N.lang === 'ro') return headlineRo(from, d, car);
  const fill = [];
  if (d.batt_power < -50) fill.push('the battery');
  if (car.charging) fill.push('the car');
  const does = ['running the house'];
  if (fill.length) does.push('charging ' + listWords(fill));
  if (d.grid_power < -50) does.push('feeding the grid');
  const who = listWords(from.map((n, i) => n === 'solar' ? (i ? 'solar' : 'Solar') : (i ? 'the ' : 'The ') + n));
  return who + (from.length > 1 ? ' are ' : ' is ') + listWords(does) + '.';
}

// The same sentence in Romanian, where the verb must agree with who does it.
function headlineRo(from, d, car) {
  const names = {solar: 'panourile', battery: 'bateria', grid: 'rețeaua'};
  const who = listWords(from.map(n => names[n]), ' și ');
  const does = ['alimentează casa'], fill = [];
  if (d.batt_power < -50) fill.push('bateria');
  if (car.charging) fill.push('mașina');
  if (fill.length) does.push('încarcă ' + listWords(fill, ' și '));
  const several = from.length > 1 || from[0] === 'solar';
  if (d.grid_power < -50) does.push((several ? 'trimit' : 'trimite') + ' energie în rețea');
  return who[0].toUpperCase() + who.slice(1) + ' ' + listWords(does, ' și ') + '.';
}

// --- Balance bars: what comes in above, where it goes below, on one scale ---

function drawBalance(id, unit, digits, from, to) {
  const root = $(id);
  if (!root) return;
  if (!root.sides) {
    root.sides = [from, to].map(parts => {
      const el = document.createElement('div');
      el.className = 'side';
      el.innerHTML = '<div class="side-head"><span></span><b></b></div><div class="bar" aria-hidden="true"></div><ul class="legend"></ul>';
      const bar = el.querySelector('.bar'), legend = el.querySelector('.legend');
      const rows = parts.map(([key]) => {
        const seg = document.createElement('div'), li = document.createElement('li');
        const name = document.createElement('span'), val = document.createElement('b');
        seg.className = 'seg key-' + key;
        li.className = 'key-' + key;
        li.append(name, val);
        // Pointing at a segment or at its name lights up both.
        for (const n of [seg, li]) {
          n.addEventListener('pointerenter', () => { seg.classList.add('hot'); li.classList.add('hot'); });
          n.addEventListener('pointerleave', () => { seg.classList.remove('hot'); li.classList.remove('hot'); });
        }
        return {seg, li, name, val};
      });
      root.appendChild(el);
      return {bar, legend, rows, title: el.querySelector('span'), total: el.querySelector('.side-head b')};
    });
  }
  root.sides[0].title.textContent = tr('Comes from');
  root.sides[1].title.textContent = tr('Goes to');
  const sum = parts => parts.reduce((a, p) => a + Math.max(0, p[2]), 0);
  const scale = Math.max(sum(from), sum(to)) || 1;
  [from, to].forEach((parts, i) => {
    const side = root.sides[i];
    side.total.textContent = num(sum(parts), digits) + ' ' + unit;
    let any = false;
    parts.forEach(([, name, value], k) => {
      const r = side.rows[k], text = num(value, digits) + ' ' + unit;
      const show = Number(value.toFixed(digits)) > 0;
      any = any || show;
      if (show && !r.seg.parentNode) {
        const next = side.rows.slice(k + 1).find(n => n.seg.parentNode);
        side.bar.insertBefore(r.seg, next ? next.seg : null);
        side.legend.insertBefore(r.li, next ? next.li : null);
      } else if (!show && r.seg.parentNode) { r.seg.remove(); r.li.remove(); }
      r.name.textContent = name;
      r.val.textContent = text;
      r.seg.title = name + ' ' + text;
      r.seg.style.flexBasis = (value / scale * 100).toFixed(2) + '%';
    });
    side.bar.classList.toggle('empty', !any);
  });
}

// --- Readings by device ---

function updateDevices(d, proj, sun, car) {
  const deg = v => num(v, 1) + ' °C';

  setText('solarGaugeVal', d.total_pv + ' W');
  const sides = roofSides(d), e = sides.east.w, w = sides.west.w;
  setText('solarGaugeLabel', d.total_pv <= 10 ? tr('no production')
    : e > 3 * w ? tr('mostly from the east') : w > 3 * e ? tr('mostly from the west') : tr('from both sides'));
  for (const [side, s] of Object.entries(sides)) {
    setWidth(side + 'Bar', s.w / CONFIG.pvPerStringW * 100);
    setText(side + 'Watt', s.w + ' W');
    setText(side + 'Volt', num(s.v, 1) + ' V');
    setText(side + 'Amp', num(s.a, 1) + ' A');
  }
  if (sun) setText('sunTimes', fmtClock(sun.sunrise_h) + ', ' + fmtClock(sun.sunset_h));

  setText('battGaugeVal', Math.abs(d.batt_power) + ' W');
  setText('battGaugeLabel', d.batt_power < -10 ? tr('charging') : d.batt_power > 10 ? tr('discharging') : tr('idle'));
  setTwoWay('battBar', -d.batt_power, CONFIG.battMaxDischargeW, CONFIG.battMaxChargeW);
  setWidth('socBar', d.batt_soc);
  setText('socBarLabel', d.batt_soc + '%');
  setText('battVolt', num(d.batt_voltage, 1) + ' V');
  setText('battTempVal', deg(d.batt_temp));
  setText('battCurr', num(d.batt_current, 1) + ' A');
  let outlook = '--';
  if (proj.state === 'collecting') outlook = tr('Measuring…');
  else if (proj.state === 'charging') outlook = proj.hours > 0 ? tr('Full in {0}', fmtHM(proj.hours)) : tr('Full');
  else if (proj.state === 'discharging') outlook = proj.hours > 0 ? tr('Empty in {0}', fmtHM(proj.hours)) : tr('At reserve');
  else if (proj.state === 'idle') outlook = proj.remaining_kwh > 0 ? tr('{0} kWh left', num(proj.remaining_kwh, 1)) : trIn('battery', 'Idle');
  setText('battProj', outlook);

  setText('gridGaugeVal', Math.abs(d.grid_power) + ' W');
  setText('gridGaugeLabel', d.grid_power < 0 ? tr('exporting') : d.grid_power > 0 ? tr('importing') : tr('balanced'));
  setTwoWay('gridBar', -d.grid_power, LOAD_MAX, LOAD_MAX);
  setText('gridVolt', num(d.grid_voltage, 1) + ' V');
  setText('gridFreq', num(d.grid_freq, 2) + ' Hz');
  setText('ctL1', d.ct_l1 + ' W');
  setText('extCtL1', d.ext_ct_l1 + ' W');

  setText('invGaugeVal', d.inv_total + ' W');
  setWidth('invBar', d.inv_total / LOAD_MAX * 100);
  setText('invMax', num(LOAD_MAX / 1000, 1) + ' kW');
  setText('invVolt', num(d.inv_voltage, 1) + ' V');
  setText('invFreq', num(d.inv_freq, 2) + ' Hz');
  setText('invCurr', num(d.inv_current, 2) + ' A');
  setText('invSelf', d.self_consumption + ' W');
  setText('tempDC', deg(d.dc_temp));
  setText('tempAC', deg(d.ac_temp));

  const at = lastUpdateTime;
  pushTrend('trInv', at, d.inv_total, () => tr('output'));
  if (car.online) pushTrend('trCar', at, car.actual_power_w, () => tr('delivered'));
  pushTrend('trSolar', at, d.total_pv, () => tr('producing'));
  pushTrend('trBatt', at, -d.batt_power, v => v < 0 ? tr('discharging') : tr('charging'));
  pushTrend('trGrid', at, -d.grid_power, v => v < 0 ? tr('importing') : tr('exporting'));
}

// --- Trends: the last few minutes, kept in this browser tab only ---

const TREND_MS = 10 * 60 * 1000;
const trends = {};

function pushTrend(id, time, value, word) {
  const root = $(id);
  if (!root) return;
  let t = trends[id];
  if (!t) {
    root.innerHTML = '<svg viewBox="0 0 100 56" preserveAspectRatio="none" aria-hidden="true"><path class="area"/><path class="zero"/><path class="line"/></svg><div class="cross" hidden></div><div class="dot" hidden></div><p></p>';
    t = trends[id] = {root, word, points: [], hover: null, q: s => root.querySelector(s)};
    const svg = t.q('svg');
    svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(); t.hover = (e.clientX - r.left) / r.width; drawTrend(t); });
    svg.addEventListener('pointerleave', () => { t.hover = null; drawTrend(t); });
  }
  const last = t.points[t.points.length - 1];
  if (last && last[0] === time) return;      // the cached update, sent again on reconnect
  t.points.push([time, value]);
  while (t.points[0][0] < time - TREND_MS) t.points.shift();
  drawTrend(t);
}

function drawTrend(t) {
  const pts = t.points, end = pts[pts.length - 1][0];
  const span = Math.max(60000, end - pts[0][0]);
  const hi = Math.max(100, ...pts.map(p => p[1])), lo = Math.min(0, ...pts.map(p => p[1]));
  const X = p => 100 - (end - p[0]) / span * 100, Y = v => 4 + (hi - v) / (hi - lo) * 48;
  const line = pts.map((p, i) => (i ? 'L' : 'M') + X(p).toFixed(2) + ' ' + Y(p[1]).toFixed(1)).join('');
  t.q('.line').setAttribute('d', line);
  t.q('.area').setAttribute('d', line + 'L100 ' + Y(0) + 'L' + X(pts[0]) + ' ' + Y(0) + 'Z');
  t.q('.zero').setAttribute('d', 'M0 ' + Y(0) + 'H100');

  let p = pts[pts.length - 1];
  if (t.hover !== null) p = pts.reduce((a, b) => Math.abs(X(b) - t.hover * 100) < Math.abs(X(a) - t.hover * 100) ? b : a);
  const cross = t.q('.cross'), dot = t.q('.dot'), note = t.q('p');
  cross.hidden = t.hover === null;
  dot.hidden = false;
  cross.style.left = dot.style.left = X(p) + '%';
  dot.style.top = Y(p[1]) + 'px';
  note.textContent = '';
  if (t.hover === null) {
    const mins = Math.round((end - pts[0][0]) / 60000);
    note.textContent = mins < 1 ? tr('Since you opened the page') : mins === 1 ? tr('Last minute') : tr('Last {0} minutes', mins);
  } else {
    const b = document.createElement('b');
    b.textContent = Math.abs(p[1]) + ' W';
    const at = new Date(p[0]).toLocaleTimeString(I18N.locale, {hour: '2-digit', minute: '2-digit', second: '2-digit'});
    note.append(b, ' ' + (p[1] ? tr('{0} at {1}', t.word(p[1]), at) : tr('at {0}', at)));
  }
}

// --- Sky: the light in the scene and the page's theme ---

// "auto" follows the sun at the house, "day" and "night" hold it still. The
// resulting theme is stored too, because the log and link-health pages use it.
let skyMode = 'auto';

function sunClock(sun) {
  if (skyMode === 'day') return {h: 10.2, rise: 6, set: 20};
  if (skyMode === 'night') return {h: 0.5, rise: 6, set: 20};
  if (!sun) return {h: 12, rise: 6, set: 20};
  return {h: sun.now_h, rise: sun.sunrise_h, set: sun.sunset_h, az: sun.azimuth, el: sun.elevation};
}

function applySky(sun) {
  if (skyMode === 'auto' && !sun) return;
  const c = sunClock(sun);
  const theme = c.h >= c.rise && c.h <= c.set ? 'light' : 'dark';
  if (document.documentElement.getAttribute('data-theme') !== theme) document.documentElement.setAttribute('data-theme', theme);
  try { localStorage.setItem('theme', theme); } catch (e) { /* storage may be blocked */ }
}

function initSky() {
  const root = $('skySwitch');
  if (!root) return;
  try { skyMode = localStorage.getItem('sky') || 'auto'; } catch (e) { /* storage may be blocked */ }
  if (!['auto', 'day', 'night'].includes(skyMode)) skyMode = 'auto';
  root.querySelectorAll('input').forEach(input => {
    input.checked = input.value === skyMode;
    input.addEventListener('change', () => {
      skyMode = input.value;
      try { localStorage.setItem('sky', skyMode); } catch (e) { /* storage may be blocked */ }
      applySky(lastPayload && lastPayload.sun);
      feedScene();
    });
  });
  applySky(null);
}

// --- 3D scene ---

// What both roofs would make under a clear sky with the sun where it is now, in
// watts: the direct beam, weakened by the air it crosses, on each roof's slope,
// plus some light from the sky itself. Even the best summer day stays a little below
// the inverter's maximum output, so a share of that is the ceiling. azimuth and elevation are in degrees.
const BEST_DAY = 0.92;
function clearSkyWatts(azimuth, elevation) {
  const rad = Math.PI / 180, pitch = 28 * rad, el = Math.max(0, elevation);
  const up = Math.sin(el * rad), east = Math.sin(azimuth * rad) * Math.cos(el * rad);
  const airMass = 1 / (up + 0.50572 * Math.pow(el + 6.07995, -1.6364));
  const beam = 1353 * Math.pow(0.7, Math.pow(airMass, 0.678));       // W/m2
  const side = s => beam * (Math.max(0, up * Math.cos(pitch) + s * east * Math.sin(pitch)) + 0.1);
  return Math.min(BEST_DAY * LOAD_MAX, CONFIG.pvPerStringW / 1000 * (side(1) + side(-1)));
}

// How sunny it is, 0 to 1: production against a clear sky. It holds its last value
// when production says nothing about the sky: at night, and in a grid outage, when
// the inverter throttles the panels.
let sunshine = 1;
function measureSunshine(d, sun, outage) {
  if (sun.is_daytime && !outage) sunshine = Math.min(1, d.total_pv / Math.max(150, clearSkyWatts(sun.azimuth, sun.elevation)));
  return sunshine;
}

function feedScene() {
  const scene = window.EnergyScene;
  if (!scene || !lastPayload) return;
  const d = lastPayload.data;
  const t = CONFIG.teslaEnabled && lastPayload.tesla && lastPayload.tesla.enabled ? lastPayload.tesla : null;
  const car = carDraw(t), load = splitLoad(d, car), clock = sunClock(lastPayload.sun), sides = roofSides(d);

  const measured = measureSunshine(d, lastPayload.sun, gridDown(t));
  scene.update({
    clock, cloud: skyMode === 'auto' ? measured : 1,
    east: sides.east.w, west: sides.west.w, pvMax: CONFIG.pvPerStringW, limit: LOAD_MAX,
    batt: d.batt_power, soc: d.batt_soc, grid: d.grid_power, gridDown: gridDown(t),
    home: load.home, car: car.charging ? car.watts : 0,
    tesla: !!t,
    // With the wall connector offline nobody knows; don't make the car vanish.
    plugged: !!t && (!(t.twc && t.twc.online) || t.twc.vehicle_connected),
  });
}

function initView() {
  window.addEventListener('energyscene', feedScene);
  const stage = $('stage');
  const tool = (id, fn) => $(id).addEventListener('click', () => window.EnergyScene && fn(window.EnergyScene));
  tool('viewReset', s => s.reset());
  tool('zoomIn', s => s.zoom(1.3));
  tool('zoomOut', s => s.zoom(1 / 1.3));
  tool('viewSpin', s => {
    const on = $('viewSpin').getAttribute('aria-pressed') !== 'true';
    $('viewSpin').setAttribute('aria-pressed', on);
    s.setSpin(on);
  });
  stage.addEventListener('viewchange', e => { $('viewReset').hidden = !e.detail.away; });
}

// --- Tesla charging ---

function updateTesla(t) {
  if (!t || !t.enabled) return;

  // Show what only makes sense with a car
  $('teslaSection').style.display = '';
  $('stage').classList.add('has-panel');
  $('twcCard').style.display = '';
  $('logLink').style.display = '';
  $('openPairModal').style.display = '';

  // Mode buttons: all off when the wall connector is offline; only Idle works without a car
  const twcOnline = t.twc && t.twc.online;
  const carConnected = twcOnline && t.twc.vehicle_connected;
  document.querySelectorAll('.tesla-mode-btn').forEach(btn => {
    markMode(btn, btn.dataset.mode === t.mode);
    btn.disabled = !twcOnline || (btn.dataset.mode !== 'idle' && !carConnected);
  });

  const st = t.mode === 'idle' ? 'idle' : (t.mode_state || 'idle');
  const labels = {idle: tr('Idle'), standby: tr('Standby'), starting: tr('Starting'), charging: tr('Charging'), grace: tr('Grace period'), cooldown: tr('Cooldown')};
  const banner = $('teslaModeStateBanner');
  banner.textContent = labels[st] || st;
  banner.setAttribute('data-state', st);

  const amps = t.current_amps || 0;
  const powerW = (t.power_w || 0).toLocaleString(I18N.locale);
  const chargingDesc =
    t.mode === 'max' ? tr('Charging at {0} A ({1} W) from solar, battery and grid.', amps, powerW) :
    t.mode === 'nobattery' ? tr('Charging at {0} A ({1} W). Solar goes to the car first and the grid covers any shortfall. The battery stays at its current level.', amps, powerW) :
    tr('Charging at {0} A ({1} W) from solar surplus. The battery charges first and the car gets the remainder.', amps, powerW);
  const hints = {
    standby: tr('Solar production is below 200 W. Watching only.'),
    starting: tr('There is enough surplus. Waking the car; charging starts shortly.'),
    grace: tr("Surplus dropped. Holding at the minimum; charging stops if it doesn't recover."),
    cooldown: tr('Resting to protect the contactor. Charging can restart shortly.'),
  };
  // While charging, our own mode-aware sentence beats the server's reason. In
  // other states the reason carries live detail (seconds left, home load, etc).
  setText('teslaModeStateDesc', st === 'charging' ? chargingDesc : (I18N.server(t.reason) || hints[st] || ''));

  updateAmps(t);
  if (t.twc) updateTWC(t.twc);
  updateVehicle(t.vehicle, t.twc);
  updatePauseBanner(t);
}

function markMode(btn, on) {
  btn.classList.toggle('active', on);
  btn.setAttribute('aria-pressed', on);
}

// One rail for both currents: the bar is what the car draws, the ring is what we asked for.
function updateAmps(t) {
  const max = t.max_amps || CONFIG.teslaMaxAmps || 16;
  const ticks = $('ampsTicks');
  if (ticks.childElementCount !== max + 1) {
    ticks.textContent = '';
    for (let a = 0; a <= max; a++) {
      const i = document.createElement('i');
      if (a % 5 === 0) i.className = 'five';
      ticks.appendChild(i);
    }
  }
  const online = t.twc && t.twc.online;
  const drawn = online && t.twc.contactor_closed ? t.twc.vehicle_current_a : 0;
  [...ticks.children].forEach((i, a) => i.classList.toggle('on', drawn >= 0.5 && a <= drawn + 0.05));
  setWidth('ampsFill', drawn / max * 100);
  const set = $('ampsSet');
  set.hidden = !(t.current_amps > 0);
  set.style.left = Math.min(100, (t.current_amps || 0) / max * 100) + '%';
  setText('twcGaugeVal', online ? num(drawn, 1) + ' A' : '-- A');
  setText('teslaGaugeVal', (t.current_amps || 0) + ' A');
  setText('teslaMaxLabel', tr('{0} A max', max));
}

function updateTWC(twc) {
  const banner = $('twcStatusBanner');
  const details = $('twcDetails');
  if (!twc.online) {
    banner.textContent = tr('Wall connector offline');
    banner.setAttribute('data-state', 'offline');
    setText('twcGaugePower', '-- W');
    setText('twcGaugeLabel', tr('offline'));
    setWidth('twcBar', 0);
    details.style.display = 'none';
    return;
  }
  const maxW = CONFIG.teslaMaxAmps * CONFIG.teslaGridVoltage;
  details.style.display = '';
  setText('twcGaugePower', twc.actual_power_w + ' W');
  setText('twcGaugeLabel', twc.contactor_closed ? tr('delivered') : tr('on standby'));
  setWidth('twcBar', maxW ? twc.actual_power_w / maxW * 100 : 0);
  setText('twcGaugeMaxLabel', num(maxW / 1000, 1) + ' kW');
  setText('twcGridV', num(twc.grid_v, 1) + ' V');
  setText('twcSessionWh', num(twc.session_energy_wh / 1000, 1) + ' kWh');
  setText('twcLifetimeWh', twc.lifetime_wh > 0 ? num(twc.lifetime_wh / 1000, 1) + ' kWh' : '-- kWh');
  setText('twcPCBATemp', num(twc.pcba_temp_c, 1) + ' °C');
  setText('twcHandleTemp', num(twc.handle_temp_c, 1) + ' °C');

  const st = twc.contactor_closed ? [tr('Charging'), 'charging'] : twc.vehicle_connected ? [tr('Plugged in'), 'connected'] : [tr('No car'), 'offline'];
  banner.textContent = st[0];
  banner.setAttribute('data-state', st[1]);
}

// Car charging can be paused on purpose: during a grid outage (to keep the battery
// reserve for the house), while the grid proves stable afterwards, or when the Pi
// has lost the inverter. The server says why in t.paused and explains in t.reason.
// It matters only while a car is connected: with none, the car panel
// already says "Waiting for car", and the server's reason has become "car not
// connected" anyway.
function updatePauseBanner(t) {
  const el = document.getElementById('teslaPauseBanner');
  if (!el) return;
  const carConnected = !!(t && t.twc && t.twc.online && t.twc.vehicle_connected);
  if (t && t.paused && carConnected) {
    el.style.display = '';
    el.textContent = I18N.server(t.reason);
    el.setAttribute('data-kind', t.paused);
  } else {
    el.style.display = 'none';
    el.textContent = '';
    el.removeAttribute('data-kind');
  }
}

// --- The car's own battery ---

// The SoC comes from the car over Bluetooth, but the wall connector reports the
// car independently. When the wall connector sees a car and we still have no
// reading, the car isn't missing: it is asleep (a sleeping car answers over
// Bluetooth slowly or not at all) or out of Bluetooth range.
function twcSeesCar(twc) {
  return !!(twc && twc.online && twc.vehicle_connected);
}

// The car answers, but turns the Pi away: every Bluetooth connection it allows
// is taken, usually by a phone or watch set up as a key that is within range.
const slotsFullNote = () => tr("The car's Bluetooth connections are all taken by other devices, likely a phone or watch key nearby. Turn Bluetooth off on one of them, then tap Refresh.");

// Short description of what the wall connector says the car is doing.
function twcCarActivity(twc) {
  const w = twc.actual_power_w || 0;
  return (twc.contactor_closed && w >= 100) ? tr('charging at {0} kW', num(w / 1000, 1)) : tr('plugged in');
}

function updateVehicle(v, twc) {
  const card = $('teslaSocCard');
  if (!card) return;

  const pill = $('socChargeState');
  const fill = $('evBattFill');
  const limit = $('evBattLimit');
  const note = $('socStale');
  const say = text => { note.style.display = text ? '' : 'none'; note.textContent = text; };
  const state = (text, key) => { pill.textContent = text; pill.setAttribute('data-state', key); };

  // No reading yet (first boot, car asleep, Bluetooth unreachable, or just
  // disconnected): dim and wait.
  if (!v || !v.available) {
    card.classList.add('waiting');
    card.classList.remove('is-stale');
    fill.style.width = '0%';
    fill.setAttribute('data-charging', 'false');
    fill.removeAttribute('data-low');
    limit.style.display = 'none';
    setText('evBattPct', '--%');
    setText('socLimit', '--%');
    setText('socEta', '--');
    setText('socAdded', '-- kWh');
    setText('socRange', '-- km');
    const unreachable = twcSeesCar(twc);
    state(unreachable ? tr('Not reachable') : tr('Waiting for car'), unreachable ? 'unreachable' : 'unknown');
    say(!unreachable ? '' : v && v.ble_slots_full
      ? slotsFullNote() + ' ' + tr('The wall connector shows it {0}.', twcCarActivity(twc))
      : tr('Car may be asleep or out of Bluetooth range. The wall connector shows it {0}. Checked only now and then while parked: woke it? Tap Refresh.', twcCarActivity(twc)));
    return;
  }

  card.classList.remove('waiting');

  // Freshness gating. The reading is a cached BLE snapshot; while the car is
  // asleep, reads fail and the snapshot freezes, so an hours-old "Charging"
  // must NOT be presented as live (no animation, no ETA, no "Charging" state).
  // A genuinely charging car is refreshed every ~3 min, so 5 min is a safe
  // "still live" cutoff; past 30 min we visibly de-emphasize the bar.
  const FRESH_S = 300;
  const VERY_STALE_S = 1800;
  const age = v.age_s || 0;
  const fresh = age <= FRESH_S;
  // The wall connector is read every few seconds, the car every few minutes, so
  // the connector decides whether a car plugged into it is charging right now.
  let chargeState = v.charging_state;
  if (twcSeesCar(twc)) {
    if (chargeState === 'Charging' && !twc.contactor_closed) chargeState = 'Stopped';
    else if (chargeState === 'Stopped' && twc.contactor_closed) chargeState = 'Charging';
  }
  const charging = fresh && chargeState === 'Charging';
  const pct = v.battery_level;

  card.classList.toggle('is-stale', age > VERY_STALE_S);
  setWidth('evBattFill', pct);
  setText('evBattPct', pct + '%');
  fill.setAttribute('data-charging', charging ? 'true' : 'false');
  if (pct <= 15) fill.setAttribute('data-low', 'true');
  else fill.removeAttribute('data-low');

  limit.style.display = v.charge_limit_soc > 0 ? '' : 'none';
  limit.style.left = Math.min(100, Math.max(0, v.charge_limit_soc)) + '%';

  // Only assert the live charging state when the reading is fresh. Other states
  // (Charged/Stopped/Idle) don't imply live activity, so they may stay.
  if (!fresh && chargeState === 'Charging') state(tr('Last known'), 'unknown');
  else state(prettyChargeState(chargeState), (chargeState || 'unknown').toLowerCase());

  setText('socLimit', v.charge_limit_soc + '%');
  setText('socEta', (charging && v.minutes_to_full > 0) ? fmtMinutes(v.minutes_to_full) : '--');
  setText('socAdded', num(v.charge_energy_added_kwh || 0, 1) + ' kWh');
  setText('socRange', Math.round(v.battery_range_km || 0) + ' km');

  // Shown whenever the reading is no longer live, so its age is always visible.
  say(fresh ? '' : tr('Read {0} ago', fmtAgo(age)) + (v.ble_slots_full ? '. ' + slotsFullNote() : ''));
}

// Ask the server to read the car now. The read goes over Bluetooth and can take
// a while, so the button stays off for a short spell; the new reading arrives
// through the normal live updates.
function initSocRefresh() {
  const btn = document.getElementById('socRefresh');
  if (!btn) return;
  btn.addEventListener('click', () => {
    btn.disabled = true;
    setTr(btn, 'Reading…');
    fetch('/api/tesla/refresh', {method: 'POST'})
      .catch(err => console.error('Car refresh error:', err));
    setTimeout(() => { btn.disabled = false; setTr(btn, 'Refresh'); }, 20000);
  });
}

function prettyChargeState(s) {
  switch (s) {
    case 'Charging': return tr('Charging');
    case 'Complete': return tr('Charged');
    case 'Stopped': return tr('Stopped');
    case 'Starting': return trIn('car', 'Starting');
    case 'NoPower': return tr('No power');
    case 'Disconnected': return tr('Unplugged');
    case 'Calibrating': return tr('Calibrating');
    default: return trIn('car', 'Idle');
  }
}

function fmtMinutes(mins, zero) {
  if (mins <= 0 && !zero) return '--';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? tr('{0}h {1}m', h, m) : tr('{0}m', m);
}

function setTeslaMode(mode) {
  // Show the choice at once; the reply (or, on failure, the last known state) settles it.
  document.querySelectorAll('.tesla-mode-btn').forEach(btn => markMode(btn, btn.dataset.mode === mode));
  fetch('/api/tesla/mode', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({mode: mode}),
  })
  .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
  .then(status => {
    if (lastPayload) lastPayload.tesla = status;
    updateTesla(status);
  })
  .catch(err => {
    console.error('Tesla mode error:', err);
    if (lastPayload && lastPayload.tesla) updateTesla(lastPayload.tesla);
    setText('teslaModeStateDesc', tr('The mode was not changed: the controller did not answer. Try again.'));
  });
}

function initTesla() {
  if (!CONFIG.teslaEnabled) return;
  initSocRefresh();
  document.querySelectorAll('.tesla-mode-btn').forEach(btn => {
    btn.addEventListener('click', () => { if (!btn.disabled) setTeslaMode(btn.dataset.mode); });
  });
}

// --- SSE Connection ---

function connectSSE() {
  const es = new EventSource('/api/events');

  es.onopen = () => {
    connected = true;
    updateStatus();
  };

  es.onmessage = (e) => {
    try {
      const payload = JSON.parse(e.data);
      updateDashboard(payload);
    } catch (err) {
      console.error('Parse error:', err);
    }
  };

  es.onerror = () => {
    connected = false;
    updateStatus();
    es.close();
    setTimeout(connectSSE, 3000);
  };
}

// --- Init ---

document.addEventListener('DOMContentLoaded', () => {
  initSky();
  initView();
  initTesla();
  connectSSE();
  initPairDialog();
  I18N.onChange(() => {
    updateStatus();
    if (lastPayload) render(lastPayload);
    Object.values(trends).forEach(drawTrend);
  });
  setInterval(updateStatus, 1000);
});

// --- Pairing dialog ---

function initPairDialog() {
  const open = document.getElementById('openPairModal');
  const backdrop = document.getElementById('pairBackdrop');
  const closeBtn = document.getElementById('pairClose');
  const cancelBtn = document.getElementById('pairCancel');
  const startBtn = document.getElementById('pairStart');
  const logEl = document.getElementById('pairLog');
  if (!open || !backdrop) return;

  let activeEventSource = null;

  function show() {
    backdrop.style.display = 'flex';
    logEl.style.display = 'none';
    logEl.innerHTML = '';
    startBtn.disabled = false;
    setTr(startBtn, 'Start pairing');
    setTr(cancelBtn, 'Cancel');
  }

  function hide() {
    if (activeEventSource) {
      activeEventSource.close();
      activeEventSource = null;
    }
    backdrop.style.display = 'none';
  }

  function logLine(cls, msg) {
    logEl.style.display = 'block';
    const line = document.createElement('div');
    if (cls) line.className = cls;
    line.textContent = msg;
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
  }

  open.addEventListener('click', e => { e.preventDefault(); show(); });
  closeBtn.addEventListener('click', hide);
  cancelBtn.addEventListener('click', hide);
  backdrop.addEventListener('click', e => { if (e.target === backdrop) hide(); });

  startBtn.addEventListener('click', async () => {
    startBtn.disabled = true;
    setTr(startBtn, 'Pairing in progress…');
    setTr(cancelBtn, 'Close');
    logEl.innerHTML = '';
    logLine(null, tr('Starting…'));

    const params = new URLSearchParams();
    params.set('rotate', 'true'); // always rotate — a fresh key avoids the
                                  // "previously-removed public key" rejection.
    params.set('window', '120');

    // EventSource only supports GET. We POST first (server handler requires POST),
    // then use fetch with a streaming response parser.
    try {
      const resp = await fetch('/api/tesla/pair?' + params.toString(), { method: 'POST' });
      if (!resp.ok || !resp.body) {
        logLine('err', 'HTTP ' + resp.status + ': ' + (await resp.text()).slice(0, 200));
        startBtn.disabled = false;
        setTr(startBtn, 'Start pairing');
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let pendingEvent = 'message';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          let evType = 'message';
          let evData = '';
          chunk.split('\n').forEach(line => {
            if (line.startsWith('event:')) evType = line.slice(6).trim();
            else if (line.startsWith('data:')) evData += (evData ? ' ' : '') + line.slice(5).trim();
          });
          if (evType === 'progress') {
            logLine(null, I18N.server(evData));
          } else if (evType === 'done') {
            logLine('ok', '✓ ' + I18N.server(evData));
            setTr(startBtn, 'Done');
          } else if (evType === 'error') {
            logLine('err', '✗ ' + I18N.server(evData));
            startBtn.disabled = false;
            setTr(startBtn, 'Retry');
          }
        }
      }
    } catch (err) {
      logLine('err', tr('Network error: {0}', err.message));
      startBtn.disabled = false;
      setTr(startBtn, 'Retry');
    }
  });
}
