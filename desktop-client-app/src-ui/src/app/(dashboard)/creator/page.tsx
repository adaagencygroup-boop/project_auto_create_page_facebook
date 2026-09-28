"use client";

import React, { useState, useEffect, useRef } from "react";
import { localApi, Account, CreatePageItem } from "@/lib/api_client";
import { useLocalSSE } from "@/hooks/useLocalSSE";
import RealtimeTerminal from "@/components/RealtimeTerminal";
import {
  Play,
  Users,
  Sparkles,
  Sliders,
  FileText,
  Upload,
  X,
  Eye,
  CheckCircle2,
  Clock,
  RotateCw,
  Square,
  Globe,
} from "lucide-react";

interface ParsedPageData {
  page_name: string;
  phone?: string;
  email?: string;
  address?: string;
}

function cleanFieldPrefix(val: string, type: "phone" | "email" | "address"): string {
  let cleaned = val.trim();
  if (type === "phone") {
    cleaned = cleaned.replace(/^(SĐT|SDT|Phone|Tel|Mobile|Điện thoại)\s*:\s*/i, "").trim();
  } else if (type === "email") {
    cleaned = cleaned.replace(/^(Gmail|Email|Mail)\s*:\s*/i, "").trim();
  } else if (type === "address") {
    cleaned = cleaned.replace(/^(Địa chỉ|Dia chi|Address|Add)\s*:\s*/i, "").trim();
  }
  return cleaned;
}

function parsePageLines(rawText: string, sep: string): ParsedPageData[] {
  const lines = rawText.split("\n").map((l) => l.trim()).filter(Boolean);
  const items: ParsedPageData[] = [];

  for (const line of lines) {
    let parts: string[] = [];
    if (sep === "\\t" || sep === "\t") {
      parts = line.split("\t");
    } else {
      parts = line.split(sep);
    }
    parts = parts.map((p) => p.trim());

    if (parts.length === 0 || !parts[0]) continue;

    const page_name = parts[0];
    const phone = parts[1] ? cleanFieldPrefix(parts[1], "phone") : undefined;
    const email = parts[2] ? cleanFieldPrefix(parts[2], "email") : undefined;
    const address = parts[3] ? cleanFieldPrefix(parts[3], "address") : undefined;

    items.push({
      page_name,
      ...(phone ? { phone } : {}),
      ...(email ? { email } : {}),
      ...(address ? { address } : {}),
    });
  }

  return items;
}

export default function PageCreatorRunnerPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [pageNamesText, setPageNamesText] = useState<string>("");
  const [delimiter, setDelimiter] = useState<string>("|");
  const [targetAdminUid, setTargetAdminUid] = useState<string>("");
  const [maxThreads, setMaxThreads] = useState<number>(2);
  const [delayMin, setDelayMin] = useState<number>(5);
  const [delayMax, setDelayMax] = useState<number>(15);
  const [repeatCount, setRepeatCount] = useState<number>(1);
  const [countryCode, setCountryCode] = useState<string>("+84");
  const [geminiApiKey, setGeminiApiKey] = useState<string>("");
  const [geminiModel, setGeminiModel] = useState<string>("gemini-2.5-flash");
  const [running, setRunning] = useState<boolean>(false);
  const [showPreview, setShowPreview] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { logs, connected, clearLogs } = useLocalSSE(true);

  useEffect(() => {
    localApi.getAccounts().then(setAccounts).catch(console.error);
  }, []);

  const parsedItems = parsePageLines(pageNamesText, delimiter);

  // Build pages[] with round-robin assignment mapping UIDs to parsed items
  const buildPages = (): CreatePageItem[] => {
    if (parsedItems.length === 0 || selectedUids.length === 0) return [];
    return parsedItems.map((item, idx) => ({
      uid: selectedUids[idx % selectedUids.length],
      page_name: item.page_name,
      phone: item.phone,
      email: item.email,
      address: item.address,
    }));
  };

  const previewPages = buildPages();

  // Handle CSV/TXT/TSV file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      if (!text) return;
      setPageNamesText(text);
    };
    reader.readAsText(file, "utf-8");

    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleStartTask = async () => {
    if (selectedUids.length === 0) {
      alert("Vui lòng chọn ít nhất 1 nick Facebook để chạy tạo Page!");
      return;
    }
    if (parsedItems.length === 0) {
      alert("Vui lòng nhập ít nhất 1 dòng dữ liệu Page!");
      return;
    }
    const adminUid = targetAdminUid.trim();
    if (!adminUid) {
      alert("Vui lòng nhập UID Admin sẽ nhận quyền Page!");
      return;
    }

    const pages = buildPages();

    setRunning(true);
    try {
      if (geminiApiKey.trim()) {
        await localApi.saveSetting("gemini_api_key", geminiApiKey.trim());
      }
      await localApi.saveSetting("gemini_model", geminiModel);

      await localApi.startPageCreation({
        pages,
        target_admin_uid: adminUid,
        threads: maxThreads,
        delay_min: delayMin,
        delay_max: delayMax,
        repeat_count: repeatCount,
        country_code: countryCode,
      });
    } catch (e: any) {
      alert("Lỗi khởi chạy tiến trình: " + (e.message || "Engine offline"));
      setRunning(false);
    }
  };

  const handleStopTask = async () => {
    try {
      await localApi.stopPageCreation();
      setRunning(false);
    } catch (e: any) {
      alert("Lỗi dừng tiến trình: " + (e.message || "Engine offline"));
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100vh-6.5rem)]">
      {/* Left Control Panel */}
      <div className="lg:col-span-5 bg-[#161b22] border border-[#21262d] rounded-2xl p-5 space-y-5 overflow-y-auto">
        <div>
          <h2 className="text-lg font-extrabold text-white tracking-tight">Cấu Hình Tiến Trình Tạo Page</h2>
          <p className="text-xs text-gray-400 mt-0.5">Thiết lập luồng chạy, nick Facebook, dữ liệu Page và Target Admin</p>
        </div>

        {/* Selected Accounts */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
            <span>1. Chọn Nick Chạy ({selectedUids.length}/{accounts.length})</span>
            <button
              onClick={() =>
                setSelectedUids(
                  selectedUids.length === accounts.length ? [] : accounts.map((a) => a.uid)
                )
              }
              className="text-[11px] text-blue-400 hover:underline capitalize"
            >
              {selectedUids.length === accounts.length ? "Bỏ Chọn Tất Cả" : "Chọn Tất Cả"}
            </button>
          </label>
          <div className="max-h-36 overflow-y-auto border border-[#30363d] rounded-xl bg-[#0d1117] divide-y divide-[#21262d] p-1">
            {accounts.length === 0 ? (
              <div className="p-3 text-center text-gray-500 text-xs">Chưa có nick nào. Hãy import nick ở tab Quản Lý Nick trước.</div>
            ) : (
              accounts.map((acc) => (
                <label
                  key={acc.uid}
                  className="flex items-center gap-2 p-2 hover:bg-[#1f242c] rounded-lg cursor-pointer text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selectedUids.includes(acc.uid)}
                    onChange={() =>
                      setSelectedUids((prev) =>
                        prev.includes(acc.uid) ? prev.filter((i) => i !== acc.uid) : [...prev, acc.uid]
                      )
                    }
                    className="rounded border-gray-700 text-blue-600 focus:ring-0"
                  />
                  <span className="font-mono text-gray-200 font-bold">{acc.uid}</span>
                  {acc.profile_name && (
                    <span className="text-gray-500 text-[10px]">({acc.profile_name})</span>
                  )}
                </label>
              ))
            )}
          </div>
        </div>

        {/* Page Names & Multi-field Data Input */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-purple-400" /> 2. Danh Sách Page & Thông Tin
            </label>
            <div className="flex items-center gap-1.5 text-xs text-gray-400">
              <span className="text-[11px]">Dấu phân cách:</span>
              <select
                value={delimiter}
                onChange={(e) => setDelimiter(e.target.value)}
                className="bg-[#0d1117] border border-[#30363d] rounded-lg px-2 py-0.5 text-xs text-purple-300 font-mono font-bold focus:outline-none focus:border-purple-500"
              >
                <option value="|">| (Gạch đứng Pipe)</option>
                <option value=",">, (Dấu phẩy)</option>
                <option value="\t">Tab (Ký tự Tab)</option>
                <option value=";">; (Chấm phẩy)</option>
              </select>
            </div>
          </div>

          <div className="relative">
            <textarea
              rows={6}
              value={pageNamesText}
              onChange={(e) => setPageNamesText(e.target.value)}
              placeholder={`Dữ liệu dạng: Name Page | Phone | Email | Address\nVí dụ:\nGlobal Home Living 83 | SĐT: 0937656993 | Gmail: user@gmail.com | Địa chỉ: 78 Tran Hung Dao`}
              className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl p-3 pr-24 text-xs font-mono text-white focus:outline-none focus:border-purple-500 resize-none"
            />
            {/* File upload button overlay */}
            <div className="absolute top-2 right-2 flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 border border-purple-500/30 text-[10px] font-semibold transition-colors"
                title="Tải file CSV hoặc TXT chứa danh sách"
              >
                <Upload className="w-3 h-3" />
                <span>Tải File</span>
              </button>
              {pageNamesText && (
                <button
                  type="button"
                  onClick={() => setPageNamesText("")}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/40 text-red-300 border border-red-500/30 text-[10px] font-semibold transition-colors"
                >
                  <X className="w-3 h-3" />
                  <span>Xóa</span>
                </button>
              )}
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,.tsv"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>
          {parsedItems.length > 0 && (
            <div className="text-[11px] text-purple-300 bg-purple-950/20 border border-purple-800/30 rounded-lg px-3 py-1.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Đã bóc tách <strong>{parsedItems.length}</strong> dòng (Page | Phone | Email | Address)</span>
              </div>
            </div>
          )}
        </div>

        {/* Target Admin UID */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
            <Users className="w-3.5 h-3.5 text-blue-400" /> 3. UID Admin Nhận Quyền Page
          </label>
          <input
            type="text"
            value={targetAdminUid}
            onChange={(e) => setTargetAdminUid(e.target.value)}
            placeholder="Nhập UID nick sẽ được cấp quyền Admin tất cả Page tạo ra..."
            className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
          />
        </div>

        {/* Gemini API Key & Model Selection */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" /> 4. Cấu Hình Gemini AI
            </span>
            <span className="text-[10px] text-amber-400/80">Chọn Model Gemini</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-7">
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="Gemini API Key (AIzaSy...)"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
              />
            </div>
            <div className="sm:col-span-5">
              <select
                value={geminiModel}
                onChange={(e) => setGeminiModel(e.target.value)}
                className="w-full bg-[#0d1117] border border-[#30363d] rounded-xl px-2 py-2 text-xs text-amber-300 font-bold focus:outline-none focus:border-amber-500"
              >
                <option value="gemini-3.8-flash">🔥 gemini-3.8-flash (Mới nhất & Đỉnh cao sáng tạo)</option>
                <option value="gemini-3.5-flash">✨ gemini-3.5-flash (Thế hệ 3.5 cực nhanh)</option>
                <option value="gemini-2.5-flash">⚡ gemini-2.5-flash (Khuyên dùng - Nhanh & Ổn định)</option>
                <option value="gemini-2.5-flash-lite">🚀 gemini-2.5-flash-lite (Siêu tốc & Tiết kiệm)</option>
                <option value="gemini-2.5-pro">💎 gemini-2.5-pro (Nội dung chuyên sâu)</option>
                <option value="gemini-flash-latest">🤖 gemini-flash-latest (Bản Flash mới nhất)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Multi-thread count */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Sliders className="w-3.5 h-3.5 text-emerald-400" /> 5. Số Luồng Song Song
            </label>
            <span className="text-xs font-bold text-emerald-400 font-mono">{maxThreads} Luồng</span>
          </div>
          <input
            type="range"
            min={1}
            max={10}
            value={maxThreads}
            onChange={(e) => setMaxThreads(Number(e.target.value))}
            className="w-full accent-blue-600"
          />
        </div>

        {/* Random Delay, Loop Count & Country Code Settings */}
        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <div className="space-y-1.5 bg-[#0d1117] p-2 rounded-xl border border-[#30363d]">
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3 h-3 text-cyan-400" /> Delay (s)
            </label>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={300}
                value={delayMin}
                onChange={(e) => setDelayMin(Math.max(1, Number(e.target.value)))}
                className="w-full bg-[#161b22] border border-[#30363d] rounded-lg px-1.5 py-1 text-xs text-cyan-300 font-mono text-center focus:outline-none focus:border-cyan-500"
                placeholder="Min"
              />
              <span className="text-gray-500 text-xs">-</span>
              <input
                type="number"
                min={1}
                max={300}
                value={delayMax}
                onChange={(e) => setDelayMax(Math.max(1, Number(e.target.value)))}
                className="w-full bg-[#161b22] border border-[#30363d] rounded-lg px-1.5 py-1 text-xs text-cyan-300 font-mono text-center focus:outline-none focus:border-cyan-500"
                placeholder="Max"
              />
            </div>
          </div>

          <div className="space-y-1.5 bg-[#0d1117] p-2 rounded-xl border border-[#30363d]">
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <RotateCw className="w-3 h-3 text-amber-400" /> Số Lặp
            </label>
            <input
              type="number"
              min={1}
              max={100}
              value={repeatCount}
              onChange={(e) => setRepeatCount(Math.max(1, Number(e.target.value)))}
              className="w-full bg-[#161b22] border border-[#30363d] rounded-lg px-2 py-1 text-xs text-amber-300 font-mono text-center focus:outline-none focus:border-amber-500"
              placeholder="1"
            />
          </div>

          <div className="space-y-1.5 bg-[#0d1117] p-2 rounded-xl border border-[#30363d]">
            <label className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <Globe className="w-3 h-3 text-emerald-400" /> Mã Quốc Gia
            </label>
            <select
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className="w-full bg-[#161b22] border border-[#30363d] rounded-lg px-1 py-1 text-xs text-emerald-300 font-mono text-center font-bold focus:outline-none focus:border-emerald-500"
            >
              <option value="+84">🇻🇳 +84 (Việt Nam)</option>
              <option value="+1">🇺🇸 +1 (Mỹ/US)</option>
              <option value="+63">🇵🇭 +63 (Philippines)</option>
              <option value="+62">🇮🇩 +62 (Indonesia)</option>
              <option value="+66">🇹🇭 +66 (Thái Lan)</option>
              <option value="+81">🇯🇵 +81 (Nhật Bản)</option>
              <option value="+82">🇰🇷 +82 (Hàn Quốc)</option>
              <option value="+44">🇬🇧 +44 (Anh Quốc)</option>
            </select>
          </div>
        </div>

        {/* Preview Button */}
        {previewPages.length > 0 && (
          <button
            type="button"
            onClick={() => setShowPreview(!showPreview)}
            className="w-full py-2 rounded-xl bg-[#0d1117] hover:bg-[#1f242c] border border-[#30363d] text-xs text-gray-300 font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Eye className="w-3.5 h-3.5 text-purple-400" />
            <span>{showPreview ? "Ẩn" : "Xem"} Preview Chi Tiết Dữ Liệu ({previewPages.length} Page)</span>
          </button>
        )}

        {/* Preview Table */}
        {showPreview && previewPages.length > 0 && (
          <div className="border border-[#30363d] rounded-xl overflow-x-auto bg-[#0d1117] max-h-56">
            <table className="w-full text-[11px]">
              <thead className="bg-[#161b22] text-gray-400 border-b border-[#21262d] sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left">#</th>
                  <th className="px-3 py-2 text-left">Nick (UID)</th>
                  <th className="px-3 py-2 text-left">Tên Page</th>
                  <th className="px-3 py-2 text-left">SĐT</th>
                  <th className="px-3 py-2 text-left">Email</th>
                  <th className="px-3 py-2 text-left">Địa Chỉ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#21262d]">
                {previewPages.map((p, idx) => (
                  <tr key={idx} className="hover:bg-[#1f242c]">
                    <td className="px-3 py-1.5 text-gray-500 font-mono">{idx + 1}</td>
                    <td className="px-3 py-1.5 text-gray-200 font-mono font-bold">{p.uid}</td>
                    <td className="px-3 py-1.5 text-purple-300 font-semibold">{p.page_name}</td>
                    <td className="px-3 py-1.5 text-emerald-400 font-mono">{p.phone || "-"}</td>
                    <td className="px-3 py-1.5 text-blue-400">{p.email || "-"}</td>
                    <td className="px-3 py-1.5 text-amber-300 truncate max-w-[120px]" title={p.address}>{p.address || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Action Buttons: Start / Stop */}
        <div className="flex gap-3">
          <button
            onClick={handleStartTask}
            disabled={running}
            className="flex-1 py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-sm shadow-xl shadow-blue-600/30 transition-all disabled:opacity-40 flex items-center justify-center gap-2"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{running ? "ĐANG CHẠY..." : "BẮT ĐẦU TẠO PAGE"}</span>
          </button>

          {running && (
            <button
              onClick={handleStopTask}
              className="py-3.5 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-sm shadow-xl shadow-red-600/40 transition-all flex items-center justify-center gap-2 animate-pulse"
              title="Dừng khẩn cấp toàn bộ tiến trình"
            >
              <Square className="w-4 h-4 fill-white" />
              <span>DỪNG (STOP)</span>
            </button>
          )}
        </div>
      </div>

      {/* Right Terminal Window */}
      <div className="lg:col-span-7 h-full">
        <RealtimeTerminal logs={logs} connected={connected} onClear={clearLogs} />
      </div>
    </div>
  );
}
