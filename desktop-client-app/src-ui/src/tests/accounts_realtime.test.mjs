import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const pagePath = "src/app/(dashboard)/accounts/page.tsx";

// Run the actual page and SSE hook with controlled hook scheduling and HTTP
// responses. Events can arrive in a batch without rendering between messages.
function mountAccounts({ savedLogs = [] } = {}) {
  const slots = [];
  let cursor = 0;
  let dirty = true;
  let effects = [];
  let table;
  let source;
  let database = Array.from({ length: 4 }, (_, i) => ({ uid: String(i + 1), status: null }));
  let request = () => Promise.resolve(database.map((account) => ({ ...account })));
  let requests = 0;
  const window = new EventTarget();
  const storage = new Map([["pageforge_terminal_logs", JSON.stringify(savedLogs)]]);
  const sessionStorage = {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  };
  class CustomEvent extends Event {
    constructor(type, options) { super(type); this.detail = options.detail; }
  }
  class EventSource {
    static CLOSED = 2;
    readyState = 1;
    constructor() { source = this; }
  }
  const react = {
    createElement(type, props, ...children) {
      if (type === "AccountTable") table = props;
      return { type, props: { ...props, children } };
    },
    useState(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = { value: typeof initial === "function" ? initial() : initial };
      return [slots[index].value, (next) => {
        const value = typeof next === "function" ? next(slots[index].value) : next;
        if (!Object.is(value, slots[index].value)) { slots[index].value = value; dirty = true; }
      }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!slots[index]) slots[index] = { current: initial };
      return slots[index];
    },
    useEffect(callback, deps) {
      const index = cursor++;
      const previous = slots[index];
      if (!previous || deps.some((value, i) => !Object.is(value, previous.deps[i]))) {
        effects.push(() => {
          previous?.cleanup?.();
          slots[index] = { deps, cleanup: callback() };
        });
      }
    },
  };
  const api = { getAccounts() { requests++; return request(); } };
  const cache = new Map();
  const context = vm.createContext({
    window, localStorage: { getItem: () => null }, sessionStorage,
    CustomEvent, EventSource, console, setTimeout,
  });
  function load(path) {
    if (cache.has(path)) return cache.get(path);
    const code = path === pagePath && process.env.ACCOUNTS_TEST_BASELINE
      ? execFileSync("git", ["show", `HEAD:desktop-client-app/src-ui/${pagePath}`], { encoding: "utf8" })
      : readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    const compiled = ts.transpileModule(code, {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
    }).outputText;
    const module = { exports: {} };
    const mockRequire = (name) => {
      if (name === "react") return react;
      if (name === "next/navigation") return { useRouter: () => ({}) };
      if (name === "@/lib/api_client") return { localApi: api };
      if (name === "@/lib/date-utils") return { formatVietnamTime: () => "10:00:59" };
      if (name === "@/hooks/useLocalSSE") return load("src/hooks/useLocalSSE.ts");
      if (name === "@/components/common/Alert") return { useToast: () => ({}) };
      if (name.startsWith("@/components/")) return name.split("/").at(-1);
      if (name === "lucide-react") return new Proxy({}, { get: (_, key) => String(key) });
      return require(name);
    };
    vm.runInContext(`(function(require, module, exports) { ${compiled}\n})`, context)(mockRequire, module, module.exports);
    cache.set(path, module.exports);
    return module.exports;
  }
  const Page = load(pagePath).default;
  async function flush() {
    for (let i = 0; i < 12; i++) {
      await Promise.resolve();
      if (dirty) {
        dirty = false;
        cursor = 0;
        effects = [];
        Page();
        effects.forEach((effect) => effect());
      }
    }
  }
  return {
    flush,
    emit: (data) => source.onmessage({ data: JSON.stringify(data) }),
    markChecked: () => { database = database.map((account) => ({ ...account, status: "die" })); },
    setRequest: (handler) => { request = handler; },
    get accounts() { return table.accounts; },
    get requests() { return requests; },
  };
}

function emitImportLogs(app) {
  app.emit({ level: "success", message: "✅ Đã import 4 tài khoản đầy đủ trường vào database" });
  app.emit({ level: "info", message: "Đang kiểm tra Live/Die sau import cho 4 UID" });
  app.markChecked();
  app.emit({ level: "info", message: "Đã kiểm tra Live/Die sau import: 4/4 UID" });
  app.emit({ level: "success", message: "Hoàn tất kiểm tra sau import: 0 Live, 4 Die, 0 chưa xác định" });
}

test("four imported accounts update without F5 when progress and completion logs are batched", async () => {
  const app = mountAccounts();
  await app.flush();
  assert.deepEqual(Array.from(app.accounts, (account) => account.status), [null, null, null, null]);
  emitImportLogs(app);
  await app.flush();
  assert.deepEqual(Array.from(app.accounts, (account) => account.status), ["die", "die", "die", "die"]);
});

test("status updates still work when the terminal buffer stays at 600 logs", async () => {
  const app = mountAccounts({ savedLogs: Array.from({ length: 600 }, () => ({ message: "old log", type: "info" })) });
  await app.flush();
  emitImportLogs(app);
  await app.flush();
  assert.ok(app.accounts.every((account) => account.status === "die"));
});

test("a late pre-check HTTP response cannot replace completed statuses", async () => {
  const app = mountAccounts();
  let resolveOld;
  app.setRequest(() => new Promise((resolve) => { resolveOld = resolve; }));
  await app.flush();
  app.setRequest(() => Promise.resolve([{ uid: "1", status: "die" }]));
  app.emit({ level: "success", message: "Hoàn tất kiểm tra sau import: 0 Live, 1 Die, 0 chưa xác định" });
  await app.flush();
  resolveOld([{ uid: "1", status: null }]);
  await app.flush();
  assert.equal(app.accounts[0].status, "die");
});

test("structured results update table props before reconciliation HTTP finishes", async () => {
  const app = mountAccounts();
  await app.flush();
  app.setRequest(() => new Promise(() => {}));
  app.emit({ event: "account_statuses_updated", statuses: { "1": "live", "2": "die" }, message: "checked" });
  await app.flush();
  assert.deepEqual(Array.from(app.accounts, (account) => account.status), ["live", "die", null, null]);
});

test("reconnecting after missed events refreshes stored account statuses", async () => {
  const app = mountAccounts();
  await app.flush();
  app.markChecked();
  app.emit({ type: "connected", message: "SSE stream connected" });
  await app.flush();
  assert.ok(app.accounts.every((account) => account.status === "die"));
});
