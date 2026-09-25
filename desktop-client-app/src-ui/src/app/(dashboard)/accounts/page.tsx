"use client";

import React, { useState, useEffect } from "react";
import { localApi, Account } from "@/lib/api_client";
import AccountTable from "@/components/AccountTable";
import DynamicImportModal from "@/components/DynamicImportModal";
import SingleAccountModal from "@/components/SingleAccountModal";
import { Plus, RefreshCw, Trash2, Upload, UserPlus } from "lucide-react";

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isDynamicImportOpen, setIsDynamicImportOpen] = useState(false);
  const [isSingleModalOpen, setIsSingleModalOpen] = useState(false);
  const [editUid, setEditUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAccounts = async () => {
    setLoading(true);
    try {
      const data = await localApi.getAccounts();
      setAccounts(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, []);

  const handleImportBulk = async (newAccounts: Account[]) => {
    try {
      await localApi.importAccounts(newAccounts);
      fetchAccounts();
    } catch (e) {
      console.error(e);
      alert("Lỗi khi lưu danh sách tài khoản vào Local DB");
    }
  };

  const handleOpenAddSingle = () => {
    setEditUid(null);
    setIsSingleModalOpen(true);
  };

  const handleOpenEdit = (uid: string) => {
    setEditUid(uid);
    setIsSingleModalOpen(true);
  };

  const handleDeleteSingle = async (uid: string) => {
    if (!confirm(`Bạn có chắc chắn muốn XÓA tài khoản ${uid}?`)) return;
    try {
      await localApi.deleteAccount(uid);
      setSelectedUids((prev) => prev.filter((id) => id !== uid));
      fetchAccounts();
    } catch (e: any) {
      alert("Lỗi khi xóa nick: " + e.message);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedUids.length === 0) return;
    if (!confirm(`Xác nhận XÓA VĨNH VIỄN ${selectedUids.length} tài khoản đã chọn?`)) return;
    try {
      await localApi.bulkDeleteAccounts(selectedUids);
      setSelectedUids([]);
      fetchAccounts();
    } catch (e: any) {
      alert("Lỗi khi xóa danh sách nick: " + e.message);
    }
  };

  const handleOpenBrowser = async (uid: string) => {
    try {
      await localApi.openLiveBrowser(uid);
    } catch (e: any) {
      alert("Không thể mở trình duyệt cho nick " + uid + ": " + e.message);
    }
  };

  const handleToggleSelect = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSelectAll = () => {
    if (selectedUids.length === accounts.length) {
      setSelectedUids([]);
    } else {
      setSelectedUids(accounts.map((a) => a.uid));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-white tracking-tight">Quản Lý Danh Sách Account Facebook</h2>
          <p className="text-xs text-gray-400 mt-0.5">
            Thêm, sửa, xóa, tìm kiếm nick và Auto-login mở trình duyệt Chrome
          </p>
        </div>

        <div className="flex items-center gap-2">
          {selectedUids.length > 0 && (
            <button
              onClick={handleBulkDelete}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/40 text-red-400 text-xs font-semibold border border-red-500/30 transition-all"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa Đã Chọn ({selectedUids.length})</span>
            </button>
          )}

          <button
            onClick={handleOpenAddSingle}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-200 text-xs font-semibold border border-gray-700 transition-colors"
          >
            <UserPlus className="w-4 h-4 text-emerald-400" />
            <span>Thêm 1 Nick</span>
          </button>

          <button
            onClick={() => setIsDynamicImportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-lg shadow-blue-600/20 transition-all"
          >
            <Upload className="w-4 h-4" />
            <span>Import Hàng Loạt (CSV/TXT)</span>
          </button>

          <button
            onClick={fetchAccounts}
            className="p-2 rounded-xl bg-[#161b22] hover:bg-gray-800 text-gray-300 border border-[#21262d] transition-colors"
            title="Làm mới danh sách"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Account Table Component */}
      <AccountTable
        accounts={accounts}
        selectedUids={selectedUids}
        onToggleSelect={handleToggleSelect}
        onSelectAll={handleSelectAll}
        onEditAccount={handleOpenEdit}
        onDeleteAccount={handleDeleteSingle}
        onOpenBrowser={handleOpenBrowser}
      />

      <DynamicImportModal
        isOpen={isDynamicImportOpen}
        onClose={() => setIsDynamicImportOpen(false)}
        onImport={handleImportBulk}
      />

      <SingleAccountModal
        isOpen={isSingleModalOpen}
        editUid={editUid}
        onClose={() => setIsSingleModalOpen(false)}
        onSuccess={fetchAccounts}
      />
    </div>
  );
}
