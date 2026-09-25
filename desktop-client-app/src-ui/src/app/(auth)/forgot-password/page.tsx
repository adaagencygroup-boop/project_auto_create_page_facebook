"use client";

import React from "react";
import {ForgotPasswordCard, ForgotPasswordCardProps} from "./_components/ForgotPasswordCard";
import {ForgotPasswordModal, ForgotPasswordModalProps} from "./_components/ForgotPasswordModal";
import { SupportChannelItemProps } from "./_components/SupportChannelItem";

export { ForgotPasswordCard, ForgotPasswordModal };
export type {
  ForgotPasswordCardProps,
  ForgotPasswordModalProps,
  SupportChannelItemProps,
};

export default function ForgotPasswordPage() {
  return (
    <div className="w-full min-h-screen flex items-center justify-center p-4 bg-[#51535B] select-none font-['Plus_Jakarta_Sans',sans-serif]">
      <ForgotPasswordCard />
    </div>
  );
}
