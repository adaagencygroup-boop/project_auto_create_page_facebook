import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function load(path, imports = {}, globals = {}) {
  const code = ts.transpileModule(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { console, ...globals })(name => {
    if (!(name in imports)) throw new Error(`Unexpected import: ${name}`);
    return imports[name];
  }, module, module.exports);
  return module.exports;
}
const logic = load('_lib/dashboard.ts', { '@/lib/date-utils': load('../../../lib/date-utils.ts') });
const hwid = 'a'.repeat(64), now = Date.parse('2026-10-06T00:00:00Z');
const profile = { username: 'tester', status: 'approved', hwid, expired_at: '2026-11-06T00:00:00Z' };
test('account classification, unknown states and zero-safe percentages', () => {
  const accounts = [...Array.from({ length: 70 }, () => ({ status: 'live', login_status: 'logged_in' })), ...Array.from({ length: 20 }, () => ({ status: 'die', login_status: 'failed' })), ...Array.from({ length: 10 }, () => ({ status: null }))];
  const s = logic.dashboardStats(accounts, []);
  assert.equal(s.accounts, 100); assert.equal(s.live, 70); assert.equal(s.failed, 20); assert.equal(s.availability, 70);
  assert.equal(logic.dashboardStats([], []).availability, 0); assert.equal(logic.percentage(150, 100), 100);
});
test('page outcomes count partial results independently', () => {
  const s = logic.dashboardStats([], [{ status: 'SUCCESS' }, { status: 'FAILED' }, { status: 'PARTIAL' }]);
  assert.equal(s.pages, 3); assert.equal(s.success, 1); assert.equal(s.pageFailed, 1);
});
test('license thresholds, exact expiry, timezone, invalid dates and HWID mismatch', () => {
  const state = (expired_at, device = hwid) => logic.licenseState({ ...profile, expired_at }, device, now);
  assert.equal(state('2026-10-13T00:00:00Z').soon, true);
  assert.equal(state('2026-10-13T00:00:01Z').soon, false);
  assert.equal(state('2026-10-06T00:00:01Z').days, 1);
  assert.equal(state('2026-10-06T00:00:00Z').expired, true);
  assert.equal(state('2026-10-06T07:00:00+07:00').expired, true);
  assert.equal(state('2026-11-06 00:00:00').allowed, true);
  assert.equal(state('invalid').allowed, false); assert.equal(state(null).allowed, true);
  assert.equal(state(profile.expired_at, 'b'.repeat(64)).allowed, false);
  assert.equal(state(profile.expired_at, '').allowed, false);
  for (const status of ['expired', 'pending', 'banned', 'rejected']) assert.equal(logic.licenseState({ ...profile, status }, hwid, now).allowed, false);
});
function mount() {
  const slots = [], timers = new Map(), storage = new Map();
  let cursor = 0, dirty = true, effects = [], state, requests = 0, time = now, timerId = 0;
  let local = async () => ({ accounts: [{ status: 'live', login_status: 'logged_in' }], pages: [{ status: 'SUCCESS' }], hwid });
  let server = async () => profile;
  const window = new EventTarget(); window.location = { replace() {} };
  class CustomEvent extends Event { constructor(type, options) { super(type); this.detail = options.detail; } }
  const react = {
    useState(initial) { const i = cursor++; if (!slots[i]) slots[i] = { value: typeof initial === 'function' ? initial() : initial }; return [slots[i].value, next => { const value = typeof next === 'function' ? next(slots[i].value) : next; if (!Object.is(value, slots[i].value)) { slots[i].value = value; dirty = true; } }]; },
    useRef(initial) { const i = cursor++; return slots[i] ?? (slots[i] = { current: initial }); },
    useEffect(callback, deps) { const i = cursor++, prev = slots[i]; if (!prev || deps.some((v, j) => !Object.is(v, prev.deps[j]))) effects.push(() => { prev?.cleanup?.(); slots[i] = { deps, cleanup: callback() }; }); },
  };
  class FakeDate extends Date { constructor(...args) { super(...(args.length ? args : [time])); } static now() { return time; } }
  const hook = load('_components/useDashboard.ts', {
    react, '../_lib/dashboard': logic, '@/lib/auth': { clearAuthSession() {} }, '@/hooks/useLocalSSE': { useLocalSSE() {} },
    '../_lib/api': { dashboardApi: { getData(signal) { requests++; return local(signal); }, getProfile: () => server() } },
    '@/lib/api_client': { vpsApi: { getSupportInfo: async () => ({}), getNotifications: async () => [] } },
  }, { window, CustomEvent, AbortController, Date: FakeDate,
    localStorage: { getItem: k => storage.get(k) ?? null, setItem: (k, v) => storage.set(k, v), removeItem: k => storage.delete(k) },
    setTimeout: (callback, delay) => { const id = ++timerId; timers.set(id, { callback, due: time + delay }); return id; }, clearTimeout: id => timers.delete(id), setInterval: () => ++timerId, clearInterval() {},
  }).useDashboard;
  async function flush() { for (let i = 0; i < 20; i++) { await Promise.resolve(); if (dirty) { dirty = false; cursor = 0; effects = []; state = hook(); effects.forEach(f => f()); } } }
  async function advance(ms) { time += ms; for (const [id, t] of [...timers]) if (t.due <= time) { timers.delete(id); t.callback(); } await flush(); }
  return { flush, advance, get state() { return state; }, get requests() { return requests; }, local: fn => { local = fn; }, server: fn => { server = fn; }, emit: (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail })), unmount: () => slots.forEach(s => s.cleanup?.()) };
}
test('refresh cooldown, snapshot retention on outage and recovery', async () => {
  const app = mount(); await app.flush(); assert.equal(app.state.stats.accounts, 1);
  app.state.refresh(); await app.flush(); assert.equal(app.requests, 1);
  await app.advance(999); assert.equal(app.state.busy, true); await app.advance(1); assert.equal(app.state.busy, false);
  app.local(async () => { throw new Error('offline'); }); app.state.refresh(); await app.flush();
  assert.equal(app.state.offline, true); assert.equal(app.state.stats.accounts, 1);
  await app.advance(1000); app.local(async () => ({ accounts: [], pages: [], hwid })); app.state.refresh(); await app.flush();
  assert.equal(app.state.offline, false); assert.equal(app.state.stats.accounts, 0); app.unmount();
});
test('license expiry still applies when engine fails', async () => {
  const app = mount(); await app.flush(); await app.advance(1000);
  app.server(async () => ({ ...profile, status: 'expired' })); app.local(async () => { throw new Error('offline'); }); app.state.refresh(); await app.flush();
  assert.equal(app.state.license.expired, true); assert.equal(app.state.license.allowed, false); assert.equal(app.state.stats.pages, 1); app.unmount();
});
test('SSE bursts coalesce and in-flight events trigger follow-up refresh', async () => {
  const app = mount(); await app.flush(); await app.advance(1000);
  let resolve; app.local(() => new Promise(r => { resolve = r; })); app.state.refresh(); await app.flush();
  for (let i = 0; i < 5; i++) app.emit('local_engine_event', {});
  await app.advance(500); assert.equal(app.requests, 2);
  resolve({ accounts: [], pages: [], hwid }); await app.flush();
  app.local(async () => ({ accounts: [{ status: 'die' }], pages: [], hwid })); await app.advance(500);
  assert.equal(app.requests, 3); assert.equal(app.state.stats.failed, 1); app.unmount();
});
test('five-second timeout aborts requests and permits retry', async () => {
  const app = mount(); await app.flush(); await app.advance(1000);
  app.local(signal => new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('timeout')))));
  app.state.refresh(); await app.flush(); await app.advance(5000); await app.advance(0);
  assert.equal(app.state.offline, true); assert.equal(app.state.busy, false); assert.equal(app.state.stats.accounts, 1); app.unmount();
});
