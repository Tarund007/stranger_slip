"use client";

import React, { forwardRef } from "react";
import type { StrangerNote } from "@/lib/seedNotes";

interface ReceiptSlipProps {
  note: StrangerNote;
  printedAt: string;
  isConfirmation?: boolean;
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "JUST NOW";
  if (mins < 60) return `${mins}M AGO`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}H AGO`;
  const days = Math.floor(hrs / 24);
  return `${days}D AGO`;
}

export const ReceiptSlip = forwardRef<HTMLDivElement, ReceiptSlipProps>(
  ({ note, printedAt, isConfirmation = false }, ref) => {
    const relative = formatRelativeTime(note.createdAt);

    return (
      <div
        ref={ref}
        className="w-full max-w-[332px] mx-auto select-text"
      >
        <div className="thermal-paper text-[#18181B] font-mono px-5 pt-4 pb-5 shadow-[0_14px_30px_rgba(0,0,0,0.55)]">
          {/* Header */}
          <div className="text-center text-[11px] font-bold tracking-[0.12em] text-zinc-800">
            {isConfirmation
              ? "*** TDX-58 VAULT SEALED ***"
              : "*** TDX-58 STRANGER RECEIPT ***"}
          </div>

          {/* Metadata Row */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] tracking-wider text-zinc-600 uppercase">
            <span>SLIP #{note.id}</span>
            <span>{relative === "JUST NOW" ? "SEALED JUST NOW" : `SEALED ${relative}`}</span>
            <span className="font-semibold text-zinc-800">{note.tag}</span>
          </div>

          {/* Divider */}
          <div className="my-2.5 text-[11px] tracking-[0.06em] text-zinc-400 overflow-hidden whitespace-nowrap select-none">
            ----------------------------------------
          </div>

          {/* Body */}
          <p className="text-[13.5px] leading-[1.55] font-medium text-[#18181B] break-words whitespace-pre-wrap">
            {note.text}
          </p>

          {/* Divider */}
          <div className="mt-3 mb-2 text-[11px] tracking-[0.06em] text-zinc-400 overflow-hidden whitespace-nowrap select-none">
            ----------------------------------------
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between text-[9.5px] tracking-wider text-zinc-500 uppercase">
            <span>PRINTED AT {printedAt}</span>
            <span>TDX-58</span>
          </div>
          <div className="mt-1 text-center text-[9.5px] tracking-[0.08em] text-zinc-400">
            stranger-receipt · @general__td
          </div>
        </div>

        {/* Serrated zig-zag bottom tear edge */}
        <svg
          viewBox="0 0 320 10"
          preserveAspectRatio="none"
          className="w-full h-[10px] block -mt-[1px] drop-shadow-[0_6px_6px_rgba(0,0,0,0.35)]"
          aria-hidden="true"
        >
          <polygon
            fill="#F7F5EE"
            points="0,0 8,10 16,0 24,10 32,0 40,10 48,0 56,10 64,0 72,10 80,0 88,10 96,0 104,10 112,0 120,10 128,0 136,10 144,0 152,10 160,0 168,10 176,0 184,10 192,0 200,10 208,0 216,10 224,0 232,10 240,0 248,10 256,0 264,10 272,0 280,10 288,0 296,10 304,0 312,10 320,0"
          />
        </svg>
      </div>
    );
  }
);

ReceiptSlip.displayName = "ReceiptSlip";
