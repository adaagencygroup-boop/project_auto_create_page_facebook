"use client";

import CreatorRunningView from "@/components/CreatorRunningView";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import ExpiredFeatureView from "@/components/common/ExpiredFeatureView";
import { CreatorOverview } from "./_components/CreatorOverview";
import { CreatorPreviewModal } from "./_components/CreatorPreviewModal";
import { CreatorActionBar } from "./_components/CreatorActionBar";
import { CreatorPreviewTable } from "./_components/CreatorPreviewTable";
import { CreatorAccountSelection } from "./_components/CreatorAccountSelection";
import { CreatorSetupForm } from "./_components/CreatorSetupForm";
import { useCreatorPage } from "./_hooks/useCreatorPage";

export default function PageCreatorRunnerPage() {
  const creator = useCreatorPage();

  if (creator.isExpired) {
    return (
      <ExpiredFeatureView
        featureName="Tạo Fanpage tự động"
        onRenewed={() => {
          creator.setIsExpired(false);
        }}
      />
    );
  }

  if (creator.viewMode === "running") {
    return (
      <CreatorRunningView
        pages={creator.launchedPages.length > 0 ? creator.launchedPages : creator.buildPages()}
        accounts={creator.accounts}
        maxThreads={creator.effectiveThreads}
        startTime={creator.taskStartTime}
        batchId={creator.currentBatchId}
        onBackToSetup={creator.handleBackToSetup}
        onStopAll={creator.handleStopTask}
        onRetryFailed={creator.handleRetryFailed}
      />
    );
  }

  return (
    <div className="space-y-6 pb-28 text-gray-200">
      <CreatorOverview
        proxyStats={creator.proxyStats}
        onRefreshProxy={creator.handleRefreshProxy}
        refreshingProxy={creator.refreshingProxy}
        daysRemaining={creator.daysRemaining}
        expiredAtStr={creator.expiredAtStr}
        running={creator.running}
        onStopRequest={() => creator.setShowStopConfirm(true)}
        onOpenMonitor={() => creator.setViewMode("running")}
        recentCompletedRun={creator.recentCompletedRun}
        onDismissCompletedRun={() => {
          creator.setRecentCompletedRun(null);
          try {
            localStorage.removeItem("pageforge_creator_last_completed_batch");
          } catch (e) {}
        }}
      />

      <CreatorAccountSelection creator={creator} />

      <CreatorSetupForm creator={creator} />

      <CreatorPreviewTable creator={creator} />

      <CreatorActionBar
        selectedUids={creator.selectedUids}
        parsedItems={creator.parsedItems}
        previewPages={creator.previewPages}
        effectiveThreads={creator.effectiveThreads}
        threadMode={creator.threadMode}
        effectiveRepeatCount={creator.effectiveRepeatCount}
        repeatMode={creator.repeatMode}
        targetAdminUid={creator.targetAdminUid}
        running={creator.running}
        isStartingTask={creator.isStartingTask}
        delayOverallError={creator.delayOverallError}
        onStopRequest={() => creator.setShowStopConfirm(true)}
        onOpenMonitor={() => creator.setViewMode("running")}
        onStart={creator.handleStartTask}
      />

      <CreatorPreviewModal
        isOpen={creator.showPreviewModal}
        pages={creator.previewPages}
        selectedAccountCount={creator.selectedUids.length}
        onClose={() => creator.setShowPreviewModal(false)}
      />

      {/* Confirm Stop Dialog */}
      <ConfirmDialog
        isOpen={creator.showStopConfirm}
        onClose={() => creator.setShowStopConfirm(false)}
        onConfirm={async () => {
          creator.setShowStopConfirm(false);
          await creator.handleStopTask();
        }}
        title="Dừng tiến trình tạo Fanpage"
        description="Bạn có chắc chắn muốn DỪNG KHẨN CẤP toàn bộ các luồng tạo Fanpage đang chạy ngầm không? Các tác vụ chưa hoàn thành sẽ bị hủy bỏ và đóng toàn bộ trình duyệt."
        confirmText="Dừng ngay"
        cancelText="Tiếp tục chạy"
        variant="danger"
      />
    </div>
  );
}
