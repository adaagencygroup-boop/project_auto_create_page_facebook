"use client";

import { useCreatorPage } from "../_hooks/useCreatorPage";
import { CreatorPageInputPanel } from "./CreatorPageInputPanel";
import { CreatorJobConfiguration } from "./CreatorJobConfiguration";

type CreatorState = ReturnType<typeof useCreatorPage>;

export function CreatorSetupForm({ creator }: { creator: CreatorState }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <CreatorPageInputPanel creator={creator} />
        <CreatorJobConfiguration creator={creator} />
      </div>
  );
}
