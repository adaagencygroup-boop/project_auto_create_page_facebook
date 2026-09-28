"use client";

import React, { useState } from "react";
import { Account } from "@/lib/api_client";
import { Upload, X, FileText, Sparkles } from "lucide-react";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImport: (accounts: Account[]) => void;
}

const FIELD_OPTIONS = [
  { value: "ignore", label: "-- Bỏ qua --" },
  { value: "uid", label: "1. UID (Tài khoản)" },
  { value: "password", label: "2. Mật khẩu" },
  { value: "two_fa", label: "3. Mã 2FA Secret" },
  { value: "cookie", label: "4. Cookie String" },
  { value: "token", label: "5. Token Facebook" },
  { value: "email", label: "6. Email" },
  { value: "pass_mail", label: "7. Mật khẩu Mail" },
  { value: "mail_recovery", label: "8. Mail Khôi Phục" },
  { value: "token_hotmail", label: "9. Token Hotmail" },
  { value: "client_id", label: "10. Client ID" },
  { value: "proxy", label: "11. Proxy (ip:port...)" },
];

const PRESET_VIA_7 = [
  "uid",
  "password",
  "two_fa",
  "email",
  "pass_mail",
  "cookie",
  "token",
];

const PRESET_10_FIELDS = [
  "uid",
  "password",
  "two_fa",
  "cookie",
  "token",
  "email",
  "pass_mail",
  "mail_recovery",
  "token_hotmail",
  "client_id",
];

export default function DynamicImportModal({ isOpen, onClose, onImport }: Props) {
  const [rawText, setRawText] = useState("");
  const [delimiter, setDelimiter] = useState("|");
  const [columnMap, setColumnMap] = useState<string[]>(PRESET_VIA_7);
  const [previewAccounts, setPreviewAccounts] = useState<Account[]>([]);

  if (!isOpen) return null;

  const handleParse = () => {
    const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
    const parsed: Account[] = [];

    lines.forEach((line) => {
      const parts = line.split(delimiter).map((p) => p.trim());
      const acc: Account = { uid: "" };

      parts.forEach((val, colIdx) => {
        const fieldName = columnMap[colIdx];
        if (fieldName && fieldName !== "ignore") {
          (acc as any)[fieldName] = val;
        }
      });

      if (acc.uid) parsed.push(acc);
    });

    setPreviewAccounts(parsed);
  };

  const handleApplyPresetVia7 = () => {
    setDelimiter("|");
    setColumnMap(PRESET_VIA_7);
  };

  const handleApplyPreset10 = () => {
    setDelimiter("|");
    setColumnMap(PRESET_10_FIELDS);
  };

  const handleSave = () => {
    onImport(previewAccounts);
    onClose();
  };

  // Determine how many column mapping selects to display (max of columnMap length or 10)
  const maxColumns = Math.max(10, columnMap.length);

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#161b22] border border-[#30363d] rounded-2xl p-6 w-full max-w-4xl shadow-2xl relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-white">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-blue-600/10 text-blue-400 border border-blue-500/20">
            <Upload className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-bold text-lg text-white">Import Nick Facebook Hàng Loạt</h3>
            <p className="text-xs text-gray-400">
              Hỗ trợ tùy biến thứ tự các cột: UID, Pass, 2FA, Email, PassMail, Cookie, Token...
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0d1117] p-3 rounded-xl border border-[#21262d]">
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-gray-400 uppercase">Phân cách:</label>
              <div className="flex gap-1.5">
                {["|", ":", ",", "TAB"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDelimiter(d === "TAB" ? "\t" : d)}
                    className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                      (delimiter === "\t" && d === "TAB") || delimiter === d
                        ? "bg-blue-600 text-white border-blue-500 font-bold"
                        : "bg-[#161b22] text-gray-400 border-[#30363d] hover:bg-gray-800"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleApplyPresetVia7}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/40 text-blue-400 border border-blue-500/30 text-xs font-semibold transition-colors shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Preset Via (UID|Pass|2FA|Mail|PassMail|Cookie|Token)</span>
              </button>

              <button
                type="button"
                onClick={handleApplyPreset10}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 border border-emerald-500/30 text-xs font-semibold transition-colors shrink-0"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Preset 10 Trường (UID|Pass|2FA|Cookie|Token...)</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-2">
              Mapping Thứ Tự Cột ({maxColumns} Cột)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 md:grid-cols-5 gap-2 bg-[#0d1117] p-3 rounded-xl border border-[#21262d]">
              {Array.from({ length: maxColumns }).map((_, colIdx) => (
                <div key={colIdx} className="space-y-1">
                  <span className="text-[10px] font-mono text-gray-400 block">Cột {colIdx + 1}</span>
                  <select
                    value={columnMap[colIdx] || "ignore"}
                    onChange={(e) => {
                      const newMap = [...columnMap];
                      newMap[colIdx] = e.target.value;
                      setColumnMap(newMap);
                    }}
                    className="w-full bg-[#161b22] border border-[#30363d] rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-blue-500 truncate"
                  >
                    {FIELD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-400 uppercase mb-2">Dán Dữ Liệu Raw</label>
            <textarea
              rows={6}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Dán danh sách nick vào đây. Ví dụ:&#10;100089123456789|Pass123|JBSWY3DPEHPK3PXP|sb=...; c_user=...|EAAG...|user@gmail.com|PassMail123|rec@gmail.com|token_hotmail_xyz|client_id_123"
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl p-3 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
            />
          </div>

          {previewAccounts.length > 0 && (
            <div className="p-3 bg-emerald-950/20 border border-emerald-800/40 rounded-xl flex items-center justify-between text-xs text-emerald-300">
              <span className="flex items-center gap-1.5">
                <FileText className="w-4 h-4" /> Đã phân tích (parse) thành công <strong>{previewAccounts.length}</strong> tài khoản hợp lệ với đầy đủ các trường!
              </span>
            </div>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3 pt-2">
          <button
            onClick={handleParse}
            className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-xs text-gray-200 font-semibold"
          >
            Phân Tích Dữ Liệu (Parse)
          </button>
          <button
            onClick={handleSave}
            disabled={previewAccounts.length === 0}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 disabled:opacity-50"
          >
            Lưu {previewAccounts.length > 0 ? `${previewAccounts.length} Nick` : ""} Vào Hệ Thống
          </button>
        </div>
      </div>
    </div>
  );
}
