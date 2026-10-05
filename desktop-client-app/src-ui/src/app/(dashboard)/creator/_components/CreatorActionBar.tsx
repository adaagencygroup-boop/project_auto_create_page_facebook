import { Loader2, Rocket, Square } from "lucide-react";
import { CreatePageItem } from "@/lib/api_client";

interface CreatorActionBarProps {
  selectedUids: string[];
  parsedItems: unknown[];
  previewPages: CreatePageItem[];
  effectiveThreads: number;
  threadMode: string;
  effectiveRepeatCount: number;
  repeatMode: string;
  targetAdminUid: string;
  running: boolean;
  isStartingTask: boolean;
  delayOverallError: string | null;
  onStopRequest: () => void;
  onOpenMonitor: () => void;
  onStart: () => void;
}

export function CreatorActionBar({
  selectedUids, parsedItems, previewPages, effectiveThreads, threadMode,
  effectiveRepeatCount, repeatMode, targetAdminUid, running, isStartingTask, delayOverallError,
  onStopRequest, onOpenMonitor, onStart,
}: CreatorActionBarProps) {
  return (
    <>
      {/* ── Fixed Bottom Summary & Action Bar ── */}
      <footer className="fixed bottom-0 left-0 md:left-[256px] right-0 z-30 h-[73px] bg-[#0E131F]/95 backdrop-blur-md border-t border-[#1e293b]/70 px-4 flex items-center justify-center shadow-2xl">
        <div className="w-full max-w-[850px] lg:max-w-7xl h-[60px] bg-[#161C27]/95 backdrop-blur-md rounded-xl border border-white/[0.06] shadow-[0_8px_10px_rgba(0,0,0,0.25),0_20px_25px_rgba(0,0,0,0.25)] px-6 flex items-center justify-between gap-4">
          {/* Left Stats Indicator */}
          <div className="flex flex-wrap items-center gap-3.5 text-[13px]">
            {/* Account Count */}
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#4EDEA3] shrink-0" />
              <span className="text-white font-medium whitespace-nowrap">
                {selectedUids.length} Account
              </span>
            </div>

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Fanpage Count */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 12 12" fill="none">
                <path
                  d="M1.333 12C0.967 12 0.653 11.869 0.392 11.608C0.131 11.347 0 11.033 0 10.667V1.333C0 0.967 0.131 0.653 0.392 0.392C0.653 0.131 0.967 0 1.333 0H10.667C11.033 0 11.347 0.131 11.608 0.392C11.869 0.653 12 0.967 12 1.333V10.667C12 11.033 11.869 11.347 11.608 11.608C11.347 11.869 11.033 12 10.667 12H1.333ZM1.333 10.667H10.667V1.333H1.333V10.667ZM4.05 8.833L6 7.65L7.95 8.833L7.433 6.617L9.167 5.117L6.883 4.933L6 2.833L5.117 4.933L2.833 5.117L4.567 6.617L4.05 8.833Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-white font-medium whitespace-nowrap">
                {previewPages.length !== parsedItems.length ? `${previewPages.length} / ${parsedItems.length}` : parsedItems.length} Fanpage
              </span>
            </div>

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Threads */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 14 12" fill="none">
                <path
                  d="M1.333 12C0.967 12 0.653 11.869 0.392 11.608C0.131 11.347 0 11.033 0 10.667V6H1.333V10.667H7.333V12H1.333ZM4 9.333C3.633 9.333 3.32 9.203 3.058 8.942C2.797 8.681 2.667 8.367 2.667 8V3.333H4V8H10V9.333H4ZM6.667 6.667C6.3 6.667 5.986 6.536 5.725 6.275C5.464 6.014 5.333 5.7 5.333 5.333V1.333C5.333 0.967 5.464 0.653 5.725 0.392C5.986 0.131 6.3 0 6.667 0H12C12.367 0 12.681 0.131 12.942 0.392C13.203 0.653 13.333 0.967 13.333 1.333V5.333C13.333 5.7 13.203 6.014 12.942 6.275C12.681 6.536 12.367 6.667 12 6.667H6.667ZM6.667 5.333H12V2.667H6.667V5.333Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Đồng thời:</span>
              <span className="text-white font-medium whitespace-nowrap">
                {effectiveThreads} Luồng{threadMode === "auto" ? " (Tự động)" : ""}
              </span>
            </div>

            {(effectiveRepeatCount > 1 || repeatMode === "auto") && (
              <>
                <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />
                <div className="flex items-center gap-1.5">
                  <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Lặp:</span>
                  <span className="text-amber-400 font-medium whitespace-nowrap">
                    {effectiveRepeatCount} vòng {repeatMode === "auto" ? "(Tự động)" : ""}
                  </span>
                </div>
              </>
            )}

            {/* Divider */}
            <div className="w-[1.2px] h-[13px] bg-[#8B90A0] shrink-0 opacity-70" />

            {/* Admin UID */}
            <div className="flex items-center gap-2">
              <svg className="w-3.5 h-3.5 text-[#7BD0FF] shrink-0" viewBox="0 0 11 14" fill="none">
                <path
                  d="M5.333 13.333C3.789 12.944 2.514 12.058 1.508 10.675C0.503 9.292 0 7.756 0 6.067V2L5.333 0L10.667 2V6.067C10.667 7.756 10.164 9.292 9.158 10.675C8.153 12.058 6.878 12.944 5.333 13.333ZM5.333 11.933C6.411 11.6 7.311 10.942 8.033 9.958C8.756 8.975 9.178 7.878 9.3 6.667H5.333V1.417L1.333 2.917V6.067C1.333 6.189 1.333 6.289 1.333 6.367C1.333 6.444 1.344 6.544 1.367 6.667H5.333V11.933Z"
                  fill="currentColor"
                />
              </svg>
              <span className="text-[#C1C6D6] font-medium whitespace-nowrap">Admin UID:</span>
              <span className="text-[#7BD0FF] font-mono font-medium whitespace-nowrap">
                {targetAdminUid.trim() || "Chưa nhập"}
              </span>
            </div>
          </div>

          {/* Right Start/Stop Trigger Buttons */}
          <div className="flex items-center gap-3">
            {running && (
              <button
                type="button"
                onClick={onStopRequest}
                className="h-[38px] px-5 rounded-[12px] bg-red-600/90 hover:bg-red-600 text-white font-semibold text-[13px] tracking-[0.13px] leading-[18px] font-inter shadow-lg shadow-red-600/20 flex items-center gap-[8px] transition cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                <span>DỪNG TIẾN TRÌNH</span>
              </button>
            )}

            {running ? (
              <button
                type="button"
                onClick={onOpenMonitor}
                style={{
                  background: "linear-gradient(90deg, #002E69 0%, #1B8DFD 100%)",
                  boxShadow: "0px 0px 25px rgba(27, 141, 253, 0.45)",
                }}
                className="h-[38px] px-5 rounded-[12px] font-semibold text-[13px] text-white tracking-[0.13px] leading-[18px] font-inter flex items-center justify-center gap-[8px] transition-all hover:brightness-110 active:scale-[0.98] animate-pulse cursor-pointer shadow-lg"
                title="Bấm để mở màn hình giám sát tiến trình"
              >
                <Loader2 className="w-4 h-4 animate-spin text-white shrink-0" />
                <span>XEM TIẾN TRÌNH</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onStart}
                disabled={isStartingTask || Boolean(delayOverallError)}
                aria-busy={isStartingTask}
                style={{
                  background: "linear-gradient(90deg, #002E69 0%, #1B8DFD 100%)",
                  boxShadow: "0px 0px 25px rgba(27, 141, 253, 0.45)",
                }}
                className={`h-[38px] px-5 rounded-[12px] font-semibold text-[13px] text-white tracking-[0.13px] leading-[18px] font-inter flex items-center justify-center gap-[8px] transition-all hover:brightness-110 active:scale-[0.98] ${
                  isStartingTask ? "opacity-75 cursor-wait" : delayOverallError ? "opacity-60 cursor-not-allowed" : "cursor-pointer"
                }`}
              >
                {isStartingTask ? (
                  <span className="relative flex h-5 w-5 items-center justify-center overflow-hidden" aria-hidden="true">
                    <Rocket className="h-4 w-4 text-white animate-rocket-launch" />
                    <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-orange-300 animate-rocket-flame" />
                  </span>
                ) : <svg className="w-4 h-4 text-white shrink-0" viewBox="0 0 15 15" fill="none">
                  <path
                    d="M2.625 5.888L4.088 6.506C4.263 6.156 4.444 5.819 4.631 5.494C4.819 5.169 5.025 4.844 5.25 4.519L4.2 4.313L2.625 5.888ZM5.288 7.444L7.425 9.563C7.95 9.363 8.513 9.056 9.113 8.644C9.713 8.231 10.275 7.763 10.8 7.238C11.675 6.363 12.359 5.391 12.853 4.322C13.347 3.253 13.563 2.269 13.5 1.369C12.6 1.306 11.613 1.522 10.538 2.016C9.463 2.509 8.488 3.194 7.613 4.069C7.088 4.594 6.619 5.156 6.206 5.756C5.794 6.356 5.488 6.919 5.288 7.444ZM8.625 6.225C8.338 5.938 8.194 5.584 8.194 5.166C8.194 4.747 8.338 4.394 8.625 4.106C8.913 3.819 9.269 3.675 9.694 3.675C10.119 3.675 10.475 3.819 10.763 4.106C11.05 4.394 11.194 4.747 11.194 5.166C11.194 5.584 11.05 5.938 10.763 6.225C10.475 6.513 10.119 6.656 9.694 6.656C9.269 6.656 8.913 6.513 8.625 6.225ZM8.981 12.244L10.556 10.669L10.35 9.619C10.025 9.844 9.7 10.047 9.375 10.228C9.05 10.41 8.713 10.588 8.363 10.763L8.981 12.244ZM14.85 0C15.088 1.513 14.941 2.984 14.409 4.416C13.878 5.847 12.963 7.213 11.663 8.513L12.038 10.369C12.088 10.619 12.075 10.863 12 11.1C11.925 11.338 11.8 11.544 11.625 11.719L8.475 14.869L6.9 11.175L3.694 7.969L0 6.394L3.131 3.244C3.306 3.069 3.516 2.944 3.759 2.869C4.003 2.794 4.25 2.781 4.5 2.831L6.356 3.206C7.656 1.906 9.019 0.988 10.444 0.45C11.869 -0.088 13.338 -0.238 14.85 0ZM1.331 10.35C1.769 9.913 2.303 9.691 2.934 9.684C3.566 9.678 4.1 9.894 4.538 10.331C4.975 10.769 5.191 11.303 5.184 11.934C5.178 12.566 4.956 13.1 4.519 13.538C4.206 13.85 3.684 14.119 2.953 14.344C2.222 14.569 1.213 14.769 -0.075 14.944C0.1 13.656 0.3 12.647 0.525 11.916C0.75 11.184 1.019 10.663 1.331 10.35ZM2.4 11.4C2.275 11.525 2.15 11.753 2.025 12.084C1.9 12.416 1.813 12.75 1.763 13.088C2.1 13.038 2.434 12.953 2.766 12.834C3.097 12.716 3.325 12.594 3.45 12.469C3.6 12.319 3.681 12.138 3.694 11.925C3.706 11.713 3.638 11.531 3.488 11.381C3.338 11.231 3.156 11.159 2.944 11.166C2.731 11.172 2.55 11.25 2.4 11.4Z"
                    fill="currentColor"
                  />
                </svg>}
                <span aria-live="polite">{isStartingTask ? "ĐANG KHỞI TẠO..." : "BẮT ĐẦU TẠO"}</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </>
  );
}
