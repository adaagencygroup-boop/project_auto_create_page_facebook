"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Choice = "overwrite" | "skip" | "cancel";

export function useDuplicateConfirmation() {
  const [uids, setUids] = useState<string[]>([]);
  const resolver = useRef<((choice: Choice) => void) | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const finish = (choice: Choice) => {
    resolver.current?.(choice);
    resolver.current = null;
    setUids([]);
  };
  useEffect(() => () => { resolver.current?.("cancel"); }, []);
  useEffect(() => {
    if (!uids.length) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopImmediatePropagation();
        finish("cancel");
      }
    };
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [uids]);
  const confirm = (duplicates: string[]) => new Promise<Choice>((resolve) => {
    resolver.current = resolve;
    setUids([...new Set(duplicates)]);
  });
  const dialog = uids.length ? createPortal(
    <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/80 p-4"
      onClick={(event) => { if (event.target === event.currentTarget) finish("cancel"); }}>
      <div ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby="duplicate-account-title"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>("button");
          if (!buttons?.length) return;
          const first = buttons[0], last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }}
        className="w-full max-w-lg rounded-2xl border border-slate-600 bg-[#101725] p-6 text-slate-200">
        <h3 id="duplicate-account-title" className="text-lg font-semibold">Tài khoản đã tồn tại</h3>
        <p className="mt-3">Có {uids.length} UID đã tồn tại. Bạn muốn ghi đè hay bỏ qua?</p>
        <p className="mt-2 max-h-40 overflow-y-auto break-all text-sm text-amber-300">{uids.join(", ")}</p>
        <p className="mt-3 text-sm text-slate-400">Ghi đè chỉ cập nhật trường có dữ liệu mới; trường trống giữ giá trị cũ.</p>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button type="button" autoFocus onClick={() => finish("cancel")} className="rounded-lg border border-slate-600 px-4 py-2">Hủy</button>
          <button type="button" onClick={() => finish("skip")} className="rounded-lg border border-slate-600 px-4 py-2">Bỏ qua{uids.length > 1 ? " tất cả" : ""}</button>
          <button type="button" onClick={() => finish("overwrite")} className="rounded-lg bg-blue-600 px-4 py-2">Ghi đè{uids.length > 1 ? " tất cả" : ""}</button>
        </div>
      </div>
    </div>, document.body,
  ) : null;
  return { confirm, dialog };
}
