"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { localApi, vpsApi } from "@/lib/api_client";
import { UserProfile, SupportInfo } from "@/types/auth";
import { DashboardWelcomeBanner } from "./_components/DashboardWelcomeBanner";
import { DashboardFeatureCards } from "./_components/DashboardFeatureCards";
import { DashboardLicenseCard } from "./_components/DashboardLicenseCard";

export default function DashboardHomePage() {
  const router = useRouter();

  const [username, setUsername] = useState<string>("Nguyễn Văn A");
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [supportInfo, setSupportInfo] = useState<SupportInfo | null>(null);
  const [accountCount, setAccountCount] = useState<number>(0);
  const [historyCount, setHistoryCount] = useState<number>(0);

  useEffect(() => {
    const user = localStorage.getItem("username");
    if (user) {
      setUsername(user);

      // Fetch user profile from VPS
      vpsApi
        .getMyProfile(user)
        .then((data) => {
          if (data) {
            setProfile(data);
            if (data.username) setUsername(data.username);
          }
        })
        .catch((err) => {
          console.warn("Could not fetch user profile:", err);
        });
    }

    // Fetch support info from VPS
    vpsApi
      .getSupportInfo()
      .then((data) => {
        if (data) setSupportInfo(data);
      })
      .catch(() => {});

    // Fetch accounts count from Local Engine
    localApi
      .getAccounts()
      .then((data) => {
        if (Array.isArray(data)) {
          setAccountCount(data.length);
        }
      })
      .catch(() => {});

    // Fetch history count from Local Engine (Đếm chính xác số Page tạo THÀNH CÔNG)
    localApi
      .getHistory()
      .then((data) => {
        if (Array.isArray(data)) {
          const successCount = data.filter((item: any) => item?.status === "SUCCESS").length;
          setHistoryCount(successCount);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div className="flex flex-col gap-6 w-full select-none animate-fadeIn">
      {/* 1. Top Welcome Banner */}
      <DashboardWelcomeBanner
        username={username}
        onNavigateCreator={() => router.push("/creator")}
      />

      {/* 2. Middle 3 Feature Action & Metric Cards */}
      <DashboardFeatureCards
        accountCount={accountCount}
        historyCount={historyCount}
        onNavigateAccounts={() => router.push("/accounts")}
        onNavigateCreator={() => router.push("/creator")}
        onNavigateHistory={() => router.push("/history")}
      />

      {/* 3. Bottom License & User Info Card */}
      <DashboardLicenseCard
        username={username}
        profile={profile}
        supportInfo={supportInfo}
      />
    </div>
  );
}
