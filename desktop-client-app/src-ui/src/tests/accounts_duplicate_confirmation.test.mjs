import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

class AccountConflictError extends Error {
  constructor(duplicateUids) { super("duplicate"); this.duplicateUids = duplicateUids; }
}

function mount(filename, props, api = {}) {
  const slots = [];
  let cursor = 0;
  let effects = [];
  let tree;
  let resolveChoice;
  const confirmations = [];
  const notices = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    useState(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = typeof initial === "function" ? initial() : initial;
      return [slots[index], (value) => { slots[index] = typeof value === "function" ? value(slots[index]) : value; }];
    },
    useRef(initial) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = { current: initial };
      return slots[index];
    },
    useMemo: (fn) => fn(),
    useEffect(fn, deps) {
      const index = cursor++;
      if (!slots[index] || deps?.some((value, i) => value !== slots[index][i])) effects.push(fn);
      slots[index] = deps;
    },
  };
  const source = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module, exports: module.exports,
    document: { body: { style: {} } },
    window: { addEventListener() {}, removeEventListener() {} },
    require(name) {
      if (name === "react") return react;
      if (name === "react-dom") return { createPortal: (node) => node };
      if (name.includes("api_client")) return { localApi: api, AccountConflictError };
      if (name.includes("DuplicateAccountDialog")) return { useDuplicateConfirmation: () => ({
        dialog: null,
        confirm: (uids) => { confirmations.push(Array.from(uids)); return new Promise((resolve) => { resolveChoice = resolve; }); },
      }) };
      if (name.includes("Alert")) return { useToast: () => new Proxy({}, { get: (_, kind) => (...args) => notices.push([kind, ...args]) }) };
      if (name === "lucide-react") return {};
      throw new Error(name);
    },
  });
  const render = () => {
    cursor = 0;
    tree = module.exports.default ? module.exports.default(props) : module.exports.useDuplicateConfirmation();
    const pending = effects;
    effects = [];
    pending.forEach((fn) => fn());
  };
  render(); render();
  function nodes(node = tree) {
    if (!node) return [];
    if (Array.isArray(node)) return node.flatMap((child) => nodes(child));
    if (typeof node !== "object") return [];
    return [node, ...nodes(node.props?.children)];
  }
  const text = (node) => {
    if (!node) return "";
    if (Array.isArray(node)) return node.map(text).join("");
    if (typeof node !== "object") return String(node);
    return text(node.props?.children);
  };
  return {
    confirmations, notices, render,
    choose: (choice) => resolveChoice(choice),
    inputs: () => nodes().filter((node) => node.type === "input"),
    textarea: () => nodes().find((node) => node.type === "textarea"),
    submit: () => nodes().find((node) => node.type === "form").props.onSubmit({ preventDefault() {} }),
    import: () => nodes().find((node) => node.type === "button" && text(node).startsWith("Import ")).props.onClick(),
    content: () => text(tree),
    hook: () => tree,
    clickDialog: (label) => nodes(tree.dialog).find((node) => node.type === "button" && text(node) === label).props.onClick(),
  };
}

function single(api, existing = [{ uid: "12345" }]) {
  let closed = 0, saved = 0;
  const app = mount("src/components/SingleAccountModal.tsx", {
    isOpen: true, editUid: null, existingAccounts: existing,
    onClose: () => closed++, onSuccess: () => saved++,
  }, api);
  app.inputs()[0].props.onChange({ target: { value: "12345" } });
  app.inputs()[1].props.onChange({ target: { value: "secret123" } });
  app.render();
  return { app, counts: () => ({ closed, saved }) };
}

test("single add waits for consent and sends explicit overwrite authorization", async () => {
  const calls = [];
  const { app, counts } = single({ addOrUpdateSingleAccount: async (...args) => calls.push(args) });
  const pending = app.submit();
  assert.equal(calls.length, 0);
  assert.deepEqual(app.confirmations, [["12345"]]);
  app.choose("overwrite");
  await pending;
  assert.equal(calls[0][1].overwrite_confirmed, true);
  assert.equal(calls[0][1].mode, "create");
  assert.deepEqual(counts(), { closed: 1, saved: 1 });
});

for (const choice of ["skip", "cancel"]) {
  test(`single ${choice} preserves the form without saving`, async () => {
    let calls = 0;
    const { app, counts } = single({ addOrUpdateSingleAccount: async () => calls++ });
    const pending = app.submit();
    app.choose(choice);
    await pending;
    app.render();
    assert.equal(calls, 0);
    assert.equal(app.inputs()[0].props.value, "12345");
    assert.deepEqual(counts(), { closed: 0, saved: 0 });
  });
}

test("single stale list confirms backend conflict and surfaces HTTP failure", async () => {
  let calls = 0;
  const { app, counts } = single({ addOrUpdateSingleAccount: async () => {
    if (++calls === 1) throw new AccountConflictError(["12345"]);
    throw new Error("server failure");
  } }, []);
  const pending = app.submit();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(app.confirmations, [["12345"]]);
  app.choose("overwrite");
  await pending;
  app.render();
  assert.match(app.content(), /server failure/);
  assert.deepEqual(counts(), { closed: 0, saved: 0 });
});

for (const choice of ["overwrite", "skip", "cancel"]) {
  test(`bulk ${choice} requires consent before submitting the mixed list`, async () => {
    const calls = [];
    let closed = 0;
    const app = mount("src/components/DynamicImportModal.tsx", {
      isOpen: true, existingAccounts: [{ uid: "12345" }], onClose: () => closed++,
      onImport: async (...args) => { calls.push(args); return true; },
    });
    app.textarea().props.onChange({ target: { value: "12345|secret123\n67890|secret456" } });
    app.render();
    const pending = app.import();
    assert.equal(calls.length, 0);
    assert.deepEqual(app.confirmations, [["12345"]]);
    app.choose(choice);
    await pending;
    app.render();
    if (choice === "cancel") {
      assert.equal(calls.length, 0);
      assert.equal(closed, 0);
      assert.match(app.textarea().props.value, /12345/);
    } else {
      assert.equal(calls[0][0].length, 2);
      if (choice === "overwrite") assert.deepEqual(Array.from(calls[0][2].overwrite_uids), ["12345"]);
      else assert.equal(calls[0][2].duplicate_policy, "skip");
      assert.equal(closed, 1);
    }
  });
}

test("bulk stale conflict adds only confirmed UIDs to retry", async () => {
  const calls = [];
  const app = mount("src/components/DynamicImportModal.tsx", {
    isOpen: true, existingAccounts: [], onClose() {},
    onImport: async (...args) => {
      calls.push(args);
      if (calls.length === 1) throw new AccountConflictError(["12345"]);
      return true;
    },
  });
  app.textarea().props.onChange({ target: { value: "12345|secret123" } });
  app.render();
  const pending = app.import();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(app.confirmations, [["12345"]]);
  app.choose("overwrite");
  await pending;
  assert.deepEqual(Array.from(calls[1][2].overwrite_uids), ["12345"]);
});

function apiClient(fetch) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(readFileSync("src/lib/api_client.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017 },
  }).outputText, {
    module, exports: module.exports, fetch, process: { env: {} },
    require: () => ({ getAuthUser: () => "alice", getAuthToken: () => "token" }),
  });
  return module.exports;
}

test("API client throws typed conflicts and rejects unsuccessful single saves", async () => {
  let response = { ok: false, status: 409, json: async () => ({ detail: {
    code: "account_exists", duplicate_uids: ["12345"],
  } }) };
  const client = apiClient(async () => response);
  await assert.rejects(client.localApi.addOrUpdateSingleAccount({ uid: "12345" }),
    (error) => error instanceof client.AccountConflictError && error.duplicateUids[0] === "12345");
  await assert.rejects(client.localApi.importAccounts([{ uid: "12345" }]),
    (error) => error instanceof client.AccountConflictError);
  response = { ok: false, status: 500, json: async () => ({ detail: "save failed" }) };
  await assert.rejects(client.localApi.addOrUpdateSingleAccount({ uid: "12345" }), /save failed/);
});

test("API client serializes create, edit and UID-specific overwrite choices", async () => {
  const bodies = [];
  const client = apiClient(async (_, request) => {
    bodies.push(JSON.parse(request.body));
    return { ok: true, json: async () => ({ success: true }) };
  });
  await client.localApi.addOrUpdateSingleAccount({ uid: "12345" }, { mode: "update" });
  await client.localApi.addOrUpdateSingleAccount({ uid: "12345" }, { mode: "create", overwrite_confirmed: true });
  await client.localApi.importAccounts([{ uid: "12345" }], false, { overwrite_uids: ["12345"] });
  assert.equal(bodies[0].mode, "update");
  assert.equal(bodies[1].overwrite_confirmed, true);
  assert.deepEqual(bodies[2].overwrite_uids, ["12345"]);
  assert.equal(bodies[2].owner_username, "alice");
});

for (const [label, choice] of [["Hủy", "cancel"], ["Bỏ qua", "skip"], ["Ghi đè", "overwrite"]]) {
  test(`actual confirmation dialog resolves ${choice} and clears itself`, async () => {
    const app = mount("src/components/DuplicateAccountDialog.tsx", {});
    const pending = app.hook().confirm(["12345", "12345"]);
    app.render();
    assert.ok(app.hook().dialog);
    app.clickDialog(label);
    assert.equal(await pending, choice);
    app.render();
    assert.equal(app.hook().dialog, null);
  });
}
