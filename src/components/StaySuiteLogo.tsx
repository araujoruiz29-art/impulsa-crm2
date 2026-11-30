"use client";

import React from "react";
import { STAYSUITE_LOGO_PATH, STAYSUITE_LOGO_VIEWBOX } from "@/lib/staysuite-logo-path";

interface StaySuiteLogoProps {
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
  showTagline?: boolean;
  iconOnly?: boolean;
  stacked?: boolean;
}

export function StaySuiteLogo({
  size = "md",
  variant = "dark",
  iconOnly = false,
  stacked = false,
}: StaySuiteLogoProps) {
  const iconDims = size === "sm" ? 36 : size === "lg" ? 56 : 44;
  const titleSize =
    size === "sm"
      ? "text-[16px]"
      : size === "lg"
      ? "text-[26px]"
      : "text-[20px]";
  const subSize =
    size === "sm"
      ? "text-[9px]"
      : size === "lg"
      ? "text-[13px]"
      : "text-[10.5px]";

  const emblem = (
    <div
      className="relative shrink-0 flex items-center justify-center"
      style={{ width: iconDims, height: iconDims }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={STAYSUITE_LOGO_VIEWBOX}
        fill="none"
        className="w-full h-full"
        aria-label="STAY SUITE CRM-AI Emblem"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          fill="#C8B595"
          d={STAYSUITE_LOGO_PATH}
        />
      </svg>
    </div>
  );

  if (iconOnly) {
    return emblem;
  }

  return (
    <div
      className={`inline-flex select-none ${
        stacked ? "flex-col items-center gap-2 text-center" : "items-center gap-2.5"
      }`}
    >
      {emblem}

      <div className="flex flex-col leading-none">
        <div
          className={`flex items-baseline gap-1 tracking-[0.04em] uppercase ${titleSize} ${
            variant === "light" ? "text-[#FFF6ED]" : "text-[#4E4F3E]"
          }`}
        >
          <span className="font-black">STAY</span>
          <span className="font-light tracking-[0.06em]">SUITE</span>
        </div>

        <div
          className={`flex items-center gap-2 mt-1 ${
            stacked ? "justify-end" : ""
          }`}
        >
          <span
            className={`font-semibold italic tracking-[0.08em] uppercase ${subSize} ${
              variant === "light" ? "text-[#C8B595]" : "text-[#4E4F3E]"
            }`}
          >
            CRM-AI
          </span>
          {!stacked && (
            <span
              className={`h-[1px] flex-1 min-w-[34px] ${
                variant === "light" ? "bg-[#C8B595]/70" : "bg-[#4E4F3E]/60"
              }`}
            />
          )}
        </div>
      </div>
    </div>
  );
}
