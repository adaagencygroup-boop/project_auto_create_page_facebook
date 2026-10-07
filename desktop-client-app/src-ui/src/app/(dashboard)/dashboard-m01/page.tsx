"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarDays, CheckCircle2, Copy, ExternalLink, Flag, Headphones, MessageSquare, RefreshCw, Send, ShieldCheck, ShieldX, Users, Wifi, WifiOff, XCircle, Zap } from "lucide-react";
import { useDashboard } from "./_components/useDashboard";
import { formatVietnamDateTime } from "@/lib/date-utils";
import { percentage } from "./_lib/dashboard";
import styles from "./dashboard.module.css";

const number = (n: number) => n.toLocaleString("vi-VN");
const percent = (n: number) => `${n.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

function Metric({ label, value, rate, failed = false }: { label: string; value: number; rate: number; failed?: boolean }) {
  return <div className={styles.metric}>
    <span className={styles.metricLabel}><i className={failed ? styles.redDot : styles.greenDot} />{label}</span>
    <strong>{number(value)}</strong>
    <div className={styles.track} role="meter" aria-label={label} aria-valuenow={rate} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${rate}%`, background: failed ? "#ff416c" : "#10bf90" }} /></div>
  </div>;
}

export default function DashboardM01Page() {
  const d = useDashboard();
  const router = useRouter();
  const supportRef = useRef<HTMLElement>(null);
  const [showSupport, setShowSupport] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const blocked = !d.license.allowed || d.offline;
  const renew = () => { setShowSupport(true); requestAnimationFrame(() => supportRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" })); };
  const copy = async () => {
    try { await navigator.clipboard.writeText(d.hwid); setCopyMessage("Đã sao chép mã thiết bị"); }
    catch { setCopyMessage("Không thể sao chép. Vui lòng chọn và sao chép mã thiết bị bên dưới."); }
  };
  const contactUrl = (value: string | undefined, kind: "zalo" | "telegram") => {
    if (!value) return null;
    if (/^https?:\/\//i.test(value)) return value;
    return kind === "zalo" ? `https://zalo.me/${value.replace(/\D/g, "")}` : `https://t.me/${value.replace(/^@/, "")}`;
  };
  const statusLabel = d.license.expired ? "Đã hết hạn" : d.license.allowed ? "Đang hoạt động" : d.profile ? "Chưa xác thực thiết bị" : "Chưa xác thực";
  return <div className={styles.dashboard}>
    <header className={styles.header}>
      <h1>Tổng quan FB Automation</h1>
      <button className={styles.refresh} onClick={d.refresh} disabled={d.busy} aria-label="Làm mới dữ liệu" title="Làm mới dữ liệu"><RefreshCw size={17} className={d.busy ? styles.spin : ""} /><span>Làm mới</span></button>
    </header>
    <section aria-label="Bản quyền và xác thực HWID" className={`${styles.license} ${d.license.expired ? styles.expired : d.license.soon ? styles.expiring : ""}`}>
      <div className={styles.licenseIdentity}>
        <span className={`${styles.shield} ${d.license.expired ? styles.dangerIcon : d.license.soon ? styles.warningIcon : ""}`}>{d.license.expired ? <ShieldX size={27} /> : <ShieldCheck size={27} />}</span>
        <div><h2>Bản quyền &amp; Xác thực HWID</h2><span className={`${styles.badge} ${d.license.expired ? styles.dangerBadge : d.license.soon ? styles.warningBadge : ""}`}>● {statusLabel}</span></div>
      </div>
      <div className={styles.licenseDetails}>
        <div className={styles.expiry}><CalendarDays size={20} /><div>{d.license.expired ? <strong>Đã hết hạn</strong> : d.license.days !== null ? <>Còn <strong>{d.license.days}</strong> ngày</> : <strong>{d.profile && !d.profile.expired_at ? "Không giới hạn" : "Chưa có thời hạn"}</strong>}<small>Hết hạn: {d.profile?.expired_at ? formatVietnamDateTime(d.profile.expired_at).date : "—"}</small></div></div>
        <div className={styles.hwid}><div><small>MÃ MÁY TRẠM</small><code title={d.hwid}>{d.hwid || "Chưa xác định"}</code></div><button onClick={copy} disabled={!d.hwid} aria-label="Sao chép mã thiết bị" title="Sao chép toàn bộ HWID"><Copy size={16} /></button></div>
      </div>
      {(d.license.soon || d.license.expired) && <button className={styles.renew} onClick={renew}><Zap size={17} />Gia hạn ngay</button>}
    </section>
    {copyMessage && <p role="status" className={styles.notice}>{copyMessage}</p>}
    {d.license.soon && <p role="status" className={styles.warning}>License của bạn sắp hết hạn (Còn {d.license.days} ngày).</p>}
    {d.license.expired && <p role="alert" className={styles.error}>License của bạn đã hết hạn. Vui lòng gia hạn để tiếp tục sử dụng.</p>}
    {d.profile && d.hwid && !d.license.validHwid && <p role="alert" className={styles.error}>Mã thiết bị không hợp lệ hoặc không khớp bản quyền. Các chức năng nghiệp vụ đã bị khóa. Vui lòng đăng nhập lại.</p>}
    {d.offline && <p role="alert" className={styles.error}>Không thể đồng bộ dữ liệu. Vui lòng kiểm tra kết nối mạng và thử lại. Ứng dụng đang ở chế độ ngoại tuyến; số liệu gần nhất được giữ nguyên.</p>}
    <section className={styles.section} aria-labelledby="accounts-heading">
      <h2 id="accounts-heading"><span>1</span>Tổng quan tài khoản Facebook</h2>
      <div className={styles.accountCard} aria-busy={d.busy}>
        <button className={styles.total} disabled={blocked} onClick={() => router.push("/accounts")}><span className={styles.accountIcon}><Users size={25} /></span><span><small>TỔNG SỐ ACCOUNT</small><strong>{number(d.stats.accounts)}</strong><em>Xem chi tiết <ArrowRight size={13} /></em></span></button>
        <div className={styles.accountMetrics}>
          <Metric label="Live" value={d.stats.live} rate={d.stats.availability} />
          <Metric label="Die / Failed" value={d.stats.failed} rate={percentage(d.stats.failed, d.stats.accounts)} failed />
          <div className={styles.metric}><span className={styles.metricLabel}>Tỷ lệ khả dụng</span><strong>{percent(d.stats.availability)}</strong></div>
        </div>
        <button className={styles.primary} disabled={blocked} onClick={() => router.push("/accounts")}>Đi tới Quản lý tài khoản Facebook <ArrowRight size={18} /></button>
      </div>
      {!d.stats.accounts && <p className={styles.empty}>{d.busy && !d.updatedAt ? "Đang tải dữ liệu tài khoản…" : "Chưa có tài khoản Facebook"}</p>}
    </section>
    <section className={styles.section} aria-labelledby="pages-heading">
      <h2 id="pages-heading"><span>2</span>Tổng quan Fanpage</h2>
      <div className={styles.pageCard} aria-busy={d.busy}>
        <button className={styles.total} disabled={blocked} onClick={() => router.push("/history")}><span className={styles.pageIcon}><Flag size={26} /></span><span><small>TỔNG SỐ FANPAGE</small><strong>{number(d.stats.pages)}</strong><em>Xem lịch sử <ArrowRight size={13} /></em></span></button>
        <div className={styles.pageMetrics}>
          {[{ label: "Đã khởi tạo thành công", value: d.stats.success, fail: false }, { label: "Đã khởi tạo thất bại", value: d.stats.pageFailed, fail: true }].map(item => <div key={item.label} className={styles.pageMetric}>
            <span className={styles.metricLabel}>{item.fail ? <XCircle size={16} color="#ff416c" /> : <CheckCircle2 size={16} color="#00af87" />}{item.label}</span>
            <div className={styles.pageValue}><strong>{number(item.value)}</strong><span style={{ color: item.fail ? "#e5355f" : "#009d78" }}>({percent(percentage(item.value, d.stats.pages))})</span></div>
            <div className={styles.track}><span style={{ width: `${percentage(item.value, d.stats.pages)}%`, background: item.fail ? "#ff416c" : "#10bf90" }} /></div>
          </div>)}
        </div>
        <div className={styles.pageArt} aria-hidden="true"><div><span /><i /><i /><i /></div><Flag size={22} /></div>
      </div>
      <p className={styles.empty}>{d.stats.pages ? "Thống kê theo lịch sử khởi tạo Fanpage đã ghi nhận." : d.busy && !d.updatedAt ? "Đang tải dữ liệu Fanpage…" : "Chưa có Fanpage được quản lý"}</p>
    </section>
    {d.warning && <section className={styles.warning} role="status"><strong>Trung tâm cảnh báo</strong><p>{d.warning}</p></section>}
    <div className={styles.syncStatus} role="status"><span>{d.offline ? <WifiOff size={14} /> : <Wifi size={14} />}{d.offline ? "Ngoại tuyến" : d.updatedAt ? "Đã kết nối" : "Đang kết nối"}</span>{d.updatedAt && <span>Cập nhật lúc {d.updatedAt.toLocaleTimeString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</span>}</div>
    <footer className={styles.footer}><span><Headphones size={18} />Cần trợ giúp kích hoạt lại tài khoản bản quyền hoặc gia hạn?</span><div><button onClick={renew}>Liên hệ Kỹ thuật viên</button><i /><button onClick={renew}>Hướng dẫn gia hạn</button></div></footer>
    {showSupport && <section ref={supportRef} className={styles.support} aria-labelledby="support-heading">
      <h2 id="support-heading">Liên hệ để gia hạn</h2><p>Vui lòng gửi mã máy HWID cho admin để được hỗ trợ gia hạn bản quyền.</p>
      {([{ kind: "zalo" as const, label: "Hỗ trợ Zalo CSKH", hint: "Nhắn tin Zalo trực tiếp", Icon: MessageSquare }, { kind: "telegram" as const, label: "Kỹ thuật viên Telegram", hint: "Liên hệ kỹ thuật viên hỗ trợ", Icon: Send }]).map(({ kind, label, hint, Icon }) => {
        const url = contactUrl(d.support?.[kind], kind);
        return url ? <a key={kind} href={url} target="_blank" rel="noopener noreferrer"><span className={styles.supportIcon}><Icon size={21} /></span><span><strong>{label}</strong><small>{hint}</small></span><ExternalLink size={17} /></a> : <p key={kind}>{label}: Đang tải thông tin liên hệ…</p>;
      })}
      <button className={styles.supportClose} onClick={() => setShowSupport(false)}>Thu gọn</button>
    </section>}
  </div>;
}
