"use client";

import React, { useState, useEffect } from "react";
import { localApi } from "@/lib/api_client";
import { History, Download, ExternalLink, RefreshCw, FileSpreadsheet } from "lucide-react";

export default function HistoryPage() {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchHistory = async () => {
    setLoading(true);
    try {
      const data = await localApi.getHistory();
      setHistory(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleExportCsv = () => {
    if (history.length === 0) return;

    const headers = ["ID", "Page ID", "Page Name", "Category", "Creator UID", "Shared Admin UIDs", "Created At"];
    const rows = history.map((h) => [
      h.id,
      h.page_id,
      `"${h.page_name.replace(/"/g, '""')}"`,
      `"${h.category || ""}"`,
      h.creator_uid,
      `"${h.shared_admin_uids || ""}"`,
      h.created_at,
    ]);

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `created_pages_history_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Lịch Sử Fanpage Đã Tạo</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Danh sách tất cả các Page đã được tạo thành công và nhượng quyền Admin
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={history.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Xuất CSV Báo Cáo</span>
          </button>
          <button
            onClick={fetchHistory}
            className="p-2 rounded-xl bg-[#161b22] hover:bg-gray-800 text-gray-300 border border-[#21262d] transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="bg-[#161b22] border border-[#21262d] rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0d1117] text-gray-400 border-b border-[#21262d] uppercase tracking-wider font-semibold">
              <tr>
                <th className="px-4 py-3.5">Page ID / Link</th>
                <th className="px-4 py-3.5">Tên Fanpage</th>
                <th className="px-4 py-3.5">Danh Mục</th>
                <th className="px-4 py-3.5">Nick Tạo (Creator)</th>
                <th className="px-4 py-3.5">Admin Đã Share</th>
                <th className="px-4 py-3.5">Thời Gian Tạo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#21262d]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    Đang tải lịch sử...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-gray-500">
                    Chưa có Page nào được tạo.
                  </td>
                </tr>
              ) : (
                history.map((h) => (
                  <tr key={h.id} className="hover:bg-[#1f242c] transition-colors">
                    <td className="px-4 py-3.5">
                      <a
                        href={`https://facebook.com/${h.page_id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="font-mono text-blue-400 font-bold flex items-center gap-1 hover:underline"
                      >
                        <span>{h.page_id || "N/A"}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </td>
                    <td className="px-4 py-3.5 font-bold text-gray-200">{h.page_name}</td>
                    <td className="px-4 py-3.5 text-gray-400">{h.category || "-"}</td>
                    <td className="px-4 py-3.5 font-mono text-gray-300">{h.creator_uid}</td>
                    <td className="px-4 py-3.5 font-mono text-emerald-400">{h.shared_admin_uids || "-"}</td>
                    <td className="px-4 py-3.5 text-gray-400 font-mono">
                      {new Date(h.created_at).toLocaleString("vi-VN")}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
