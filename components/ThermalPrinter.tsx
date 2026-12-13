"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { toPng } from "html-to-image";
import {
  Printer,
  PenLine,
  Download,
  Share2,
  Volume2,
  VolumeX,
  Flame,
  X,
} from "lucide-react";
import { soundEngine } from "@/lib/sound";
import type { StrangerNote } from "@/lib/seedNotes";
import { ReceiptSlip } from "./ReceiptSlip";
import { DropNoteModal } from "./DropNoteModal";

const STORAGE_KEY = "px58_vault_state_v1";
const VISITOR_KEY = "px58_visitor_id";
const PRINT_DURATION_MS = 1400;

interface LocalVaultState {
  printsRemaining: number;
  hasUnlockedToday: boolean;
  lastResetDate: string;
  visitStreak: number;
  lastPrintDate: string;
  seenIds: string[];
}

function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getYesterdayKey(): string {
  const d = new Date(Date.now() - 86_400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function getCountdownToMidnight(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diff = Math.max(0, midnight.getTime() - now.getTime());
  const hrs = Math.floor(diff / 3_600_000);
  const mins = Math.floor((diff % 3_600_000) / 60_000);
  const secs = Math.floor((diff % 60_000) / 1000);
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}`;
}

function formatLocalTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ThermalPrinter() {
  const [printedCount, setPrintedCount] = useState<number>(0);
  const [visitedCount, setVisitedCount] = useState<number>(0);
  const [writesEnabled, setWritesEnabled] = useState<boolean>(true);
  const [muted, setMuted] = useState<boolean>(false);

  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [currentNote, setCurrentNote] = useState<StrangerNote | null>(null);
  const [isConfirmationSlip, setIsConfirmationSlip] = useState<boolean>(false);
  const [printedAt, setPrintedAt] = useState<string>("");

  const [showVaultRule, setShowVaultRule] = useState<boolean>(false);
  const [isDropModalOpen, setIsDropModalOpen] = useState<boolean>(false);
  const [unlockPromptMode, setUnlockPromptMode] = useState<boolean>(false);
  const [savingPng, setSavingPng] = useState<boolean>(false);
  const [showPrivacySpec, setShowPrivacySpec] = useState<boolean>(false);

  const [vaultState, setVaultState] = useState<LocalVaultState>({
    printsRemaining: 1,
    hasUnlockedToday: false,
    lastResetDate: getTodayKey(),
    visitStreak: 1,
    lastPrintDate: "",
    seenIds: [],
  });

  const [countdown, setCountdown] = useState<string>("00:00:00");
  const exportFrameRef = useRef<HTMLDivElement>(null);

  // Initialize localStorage state + session ID
  useEffect(() => {
    const today = getTodayKey();
    const yesterday = getYesterdayKey();

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as LocalVaultState;
        if (parsed.lastResetDate !== today) {
          const nextStreak =
            parsed.lastPrintDate === yesterday ? parsed.visitStreak + 1 : 1;
          const resetState: LocalVaultState = {
            printsRemaining: 1,
            hasUnlockedToday: false,
            lastResetDate: today,
            visitStreak: nextStreak,
            lastPrintDate: parsed.lastPrintDate,
            seenIds: parsed.seenIds?.slice(-30) || [],
          };
          setVaultState(resetState);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(resetState));
        } else {
          setVaultState(parsed);
        }
      } else {
        const initial: LocalVaultState = {
          printsRemaining: 1,
          hasUnlockedToday: false,
          lastResetDate: today,
          visitStreak: 1,
          lastPrintDate: "",
          seenIds: [],
        };
        setVaultState(initial);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      }
    } catch {
      // Ignore storage errors
    }

    setCountdown(getCountdownToMidnight());
    const timer = window.setInterval(() => {
      setCountdown(getCountdownToMidnight());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Record unique visitor on mount + poll /api/status for live counts
  useEffect(() => {
    let visitorId = "";
    try {
      visitorId = localStorage.getItem(VISITOR_KEY) || "";
      if (!visitorId) {
        visitorId = crypto.randomUUID();
        localStorage.setItem(VISITOR_KEY, visitorId);
      }
    } catch {
      visitorId = "";
    }

    const applyStatus = (data: {
      printedCount?: number;
      visitedCount?: number;
      writesEnabled?: boolean;
    }) => {
      if (typeof data.printedCount === "number") {
        setPrintedCount(data.printedCount);
      }
      if (typeof data.visitedCount === "number") {
        setVisitedCount(data.visitedCount);
      }
      if (typeof data.writesEnabled === "boolean") {
        setWritesEnabled(data.writesEnabled);
      }
    };

    const recordVisit = async () => {
      try {
        const res = await fetch("/api/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ visitorId }),
        });
        if (res.ok) applyStatus(await res.json());
      } catch {
        // Silent fallback
      }
    };

    const fetchStatus = async () => {
      try {
        const res = await fetch("/api/status");
        if (res.ok) applyStatus(await res.json());
      } catch {
        // Silent fallback
      }
    };

    recordVisit();
    const interval = window.setInterval(fetchStatus, 5_000);
    return () => window.clearInterval(interval);
  }, []);

  const persistVaultState = useCallback((next: LocalVaultState) => {
    setVaultState(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }, []);

  const handlePrint = useCallback(async () => {
    if (isPrinting) return;

    soundEngine.playButtonClick();

    // Check give-to-get unlock loop
    if (vaultState.printsRemaining <= 0) {
      setShowVaultRule(true);
      return;
    }

    setShowVaultRule(false);
    setIsPrinting(true);
    setIsConfirmationSlip(false);

    if (currentNote) {
      soundEngine.playPaperTear();
    }

    soundEngine.playThermalPrint(PRINT_DURATION_MS);

    try {
      const res = await fetch("/api/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ excludeIds: vaultState.seenIds }),
      });

      const data = await res.json();
      if (res.ok && data?.note) {
        if (typeof data.printedCount === "number") {
          setPrintedCount(data.printedCount);
        }
        setCurrentNote(data.note);
        setPrintedAt(formatLocalTime());

        const today = getTodayKey();
        const nextSeen = [...vaultState.seenIds, data.note.id].slice(-40);
        persistVaultState({
          ...vaultState,
          printsRemaining: Math.max(0, vaultState.printsRemaining - 1),
          lastPrintDate: today,
          seenIds: nextSeen,
        });
      }
    } catch {
      // Keep UI responsive even on transient error
    } finally {
      window.setTimeout(() => {
        setIsPrinting(false);
      }, PRINT_DURATION_MS);
    }
  }, [isPrinting, vaultState, currentNote, persistVaultState]);

  // Keyboard shortcuts: Space or Enter to print when not typing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isDropModalOpen) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON") return;
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        handlePrint();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDropModalOpen, handlePrint]);

  const handleDropSuccess = (slipNumber: string) => {
    setIsDropModalOpen(false);
    setShowVaultRule(false);
    setUnlockPromptMode(false);

    // Unlock 3 more prints
    persistVaultState({
      ...vaultState,
      printsRemaining: vaultState.printsRemaining + 3,
      hasUnlockedToday: true,
    });

    // Print mini confirmation slip
    setIsPrinting(true);
    setIsConfirmationSlip(true);
    setPrintedAt(formatLocalTime());
    setCurrentNote({
      id: slipNumber,
      text: `SEALED IN VAULT #${Number(slipNumber).toLocaleString()} — UNLOCKED 3 PRINTS`,
      tag: "VAULT",
      createdAt: Date.now(),
    });
    soundEngine.playThermalPrint(950);
    window.setTimeout(() => {
      setIsPrinting(false);
    }, 950);
  };

  const handleSavePng = async () => {
    if (!exportFrameRef.current || !currentNote || savingPng) return;
    soundEngine.playPaperTear();
    setSavingPng(true);
    try {
      const dataUrl = await toPng(exportFrameRef.current, {
        pixelRatio: 2,
        cacheBust: true,
      });
      const link = document.createElement("a");
      link.download = `stranger-receipt-${currentNote.id}.png`;
      link.href = dataUrl;
      link.click();
    } catch {
      // Ignore export failure
    } finally {
      setSavingPng(false);
    }
  };

  const handleShareX = () => {
    if (!currentNote) return;
    soundEngine.playButtonClick();
    const snippet =
      currentNote.text.length > 120
        ? `${currentNote.text.slice(0, 117)}...`
        : currentNote.text;
    const appUrl =
      process.env.NEXT_PUBLIC_APP_URL ||
      (typeof window !== "undefined" ? window.location.origin : "");
    const tweetText = `Just printed a stranger's note from the internet:\n\n"${snippet}"\n\nvia @general__td`;
    const url = `https://twitter.com/intent/tweet?text=${encodeURIComponent(
      tweetText
    )}&url=${encodeURIComponent(appUrl)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    if (!next) {
      soundEngine.playButtonClick();
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full studio-desk-bg flex flex-col justify-between overflow-x-hidden">
      {/* Subtle CSS noise overlay */}
      <div className="pointer-events-none fixed inset-0 studio-noise z-0" />

      {/* Top Bar (Minimal Floating Pills) */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
          <span className="font-mono text-[11px] font-medium tracking-widest text-zinc-300">
            TDX-58 // STRANGER VAULT
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 backdrop-blur-md font-mono text-[11px] tabular-nums text-zinc-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>
              {printedCount.toLocaleString()} printed ·{" "}
              {visitedCount.toLocaleString()} visited
            </span>
          </div>

          <a
            href="https://buymeacoffee.com/generaltd"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 backdrop-blur-md font-mono text-[11px] text-amber-300 hover:border-amber-500/40 hover:bg-zinc-800/90 transition-colors"
          >
            <span>☕</span>
            <span>Buy me a coffee</span>
          </a>
        </div>
      </header>

      {/* Centerpiece Hardware + Extruded Receipt */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-3">
        <div className="relative w-full max-w-[440px] flex flex-col items-center">
          {/* Printer Chassis */}
          <motion.div
            animate={
              isPrinting
                ? { x: [-1, 1, -0.5, 0.5, 0] }
                : { x: 0 }
            }
            transition={
              isPrinting
                ? { repeat: Infinity, duration: 0.14 }
                : { duration: 0.1 }
            }
            className="relative w-full rounded-2xl printer-chassis p-4 sm:p-5 border border-zinc-700/60"
          >
            {/* Corner Metallic Screws */}
            <span className="absolute top-2.5 left-2.5 h-2 w-2 rounded-full bg-zinc-600 shadow-inner" />
            <span className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-zinc-600 shadow-inner" />
            <span className="absolute bottom-2.5 left-2.5 h-2 w-2 rounded-full bg-zinc-600 shadow-inner" />
            <span className="absolute bottom-2.5 right-2.5 h-2 w-2 rounded-full bg-zinc-600 shadow-inner" />

            {/* Top Model Plate & Streak Badge */}
            <div className="flex items-center justify-between gap-2 px-1 mb-3">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 rounded-full transition-colors ${
                    isPrinting
                      ? "bg-amber-400 shadow-[0_0_10px_#fbbf24]"
                      : "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                  }`}
                />
                <span className="font-sans text-xs font-bold tracking-[0.18em] text-zinc-200 uppercase">
                  TDX-58 THERMAL
                </span>
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900/90 border border-zinc-700/60 px-2 py-0.5 font-mono text-[10px] text-zinc-400">
                <Flame className="w-3 h-3 text-amber-400" />
                <span>
                  DAY {vaultState.visitStreak} STREAK · {countdown}
                </span>
              </div>
            </div>

            {/* Faceplate Controls */}
            <div className="printer-faceplate rounded-xl p-3.5 sm:p-4 border border-zinc-800">
              {/* Hand-drawn Caveat Annotations (Desktop) */}
              <div className="hidden sm:grid sm:grid-cols-2 gap-2.5 mb-2 px-1">
                <div className="flex flex-col items-center text-center text-amber-300/85 font-hand text-[15px] leading-tight -rotate-1">
                  <span>A stranger&apos;s note from earlier is waiting</span>
                  <svg
                    width="20"
                    height="16"
                    viewBox="0 0 20 16"
                    fill="none"
                    className="text-amber-300/85 mt-0.5"
                  >
                    <path
                      d="M9 1C9 6 10 10 10 14M10 14L6 10M10 14L14 10"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="flex flex-col items-center text-center text-zinc-400 font-hand text-[15px] leading-tight rotate-1">
                  <span>Seal yours for tomorrow&apos;s visitors</span>
                  <svg
                    width="20"
                    height="16"
                    viewBox="0 0 20 16"
                    fill="none"
                    className="text-zinc-400 mt-0.5"
                  >
                    <path
                      d="M11 1C11 6 10 10 10 14M10 14L6 10M10 14L14 10"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>

              {/* Primary Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePrint}
                  disabled={isPrinting}
                  className="tactile-btn-primary flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-mono text-xs font-bold uppercase tracking-wider text-zinc-950 disabled:opacity-70 disabled:cursor-not-allowed transition-all"
                >
                  <Printer className="w-4 h-4" />
                  <span>
                    {isPrinting
                      ? "Printing..."
                      : currentNote
                      ? "Print Another"
                      : "Print a Stranger's Note"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonClick();
                    setUnlockPromptMode(false);
                    setIsDropModalOpen(true);
                  }}
                  className="tactile-btn-secondary flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-200 transition-all"
                >
                  <PenLine className="w-4 h-4 text-amber-400" />
                  <span>Drop a Note</span>
                </button>
              </div>

              {/* Inline Vault Rule Prompt */}
              <AnimatePresence>
                {showVaultRule && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-mono text-amber-200 flex flex-col gap-2">
                      <p>
                        Vault Rule: Leave 1 anonymous note (max 140 chars) for
                        future strangers to unlock 3 more prints right now.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setUnlockPromptMode(true);
                          setIsDropModalOpen(true);
                        }}
                        className="self-start rounded-md bg-amber-500 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-950 hover:bg-amber-400 transition-colors"
                      >
                        Leave 1 Note to Unlock 3 Prints
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Paper Exit Slot */}
            <div className="mt-4 px-2">
              <div className="printer-slot h-3.5 w-full rounded-full border border-zinc-800/90" />
            </div>
          </motion.div>

          {/* Extruded Receipt Area (emerges from slot) */}
          <div className="w-full overflow-hidden -mt-2 pt-0 px-2">
            <AnimatePresence mode="wait">
              {currentNote && (
                <motion.div
                  key={`${currentNote.id}-${printedAt}`}
                  initial={{ y: -220, opacity: 0.4 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: 24, opacity: 0 }}
                  transition={{
                    duration: isConfirmationSlip ? 0.9 : 1.35,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="pt-1 pb-2"
                >
                  {/* Exportable Studio Frame */}
                  <div
                    ref={exportFrameRef}
                    className="rounded-xl bg-[#121212] p-3 sm:p-4"
                  >
                    <ReceiptSlip
                      note={currentNote}
                      printedAt={printedAt}
                      isConfirmation={isConfirmationSlip}
                    />
                  </div>

                  {/* Action Buttons Beneath Receipt */}
                  {!isPrinting && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="mt-2 flex items-center justify-center gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={handleSavePng}
                        disabled={savingPng}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-3.5 py-2 font-mono text-xs text-zinc-200 hover:bg-zinc-800 transition-colors"
                      >
                        <Download className="w-3.5 h-3.5 text-amber-400" />
                        <span>{savingPng ? "Saving..." : "Save Slip (PNG)"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleShareX}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700/80 bg-zinc-900/90 px-3.5 py-2 font-mono text-xs text-zinc-200 hover:bg-zinc-800 transition-colors"
                      >
                        <Share2 className="w-3.5 h-3.5 text-sky-400" />
                        <span>Post to X</span>
                      </button>
                    </motion.div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Bottom-Left Mute Toggle & Bottom-Right Privacy Spec Pill */}
      <footer className="relative z-20 flex items-center justify-between px-4 pb-3 sm:px-6 sm:pb-4">
        <button
          type="button"
          onClick={toggleMute}
          className="inline-flex items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/80 p-2.5 text-zinc-400 hover:text-zinc-100 hover:border-zinc-700 transition-colors backdrop-blur-md"
          aria-label={muted ? "Unmute sound" : "Mute sound"}
          title={muted ? "Unmute sound" : "Mute sound"}
        >
          {muted ? (
            <VolumeX className="w-4 h-4 text-zinc-500" />
          ) : (
            <Volume2 className="w-4 h-4 text-amber-400" />
          )}
        </button>

        <div className="hidden sm:block sm:absolute sm:left-1/2 sm:-translate-x-1/2 font-mono text-[11px] text-zinc-500">
          Press <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-300">Space</kbd> to print
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              soundEngine.playButtonClick();
              setShowPrivacySpec((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/80 px-3 py-1.5 font-mono text-[10px] sm:text-[11px] tracking-wider text-zinc-300 hover:border-zinc-700 hover:text-zinc-100 transition-colors backdrop-blur-md"
          >
            <span>🔒 ZERO TRACKING · NO LOGINS</span>
          </button>

          <AnimatePresence>
            {showPrivacySpec && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.96 }}
                transition={{ type: "spring", stiffness: 380, damping: 28 }}
                className="absolute bottom-11 right-0 w-72 sm:w-80 thermal-paper text-[#18181B] font-mono p-4 rounded-lg shadow-2xl border border-stone-300 z-30"
              >
                <div className="flex items-center justify-between border-b border-dashed border-zinc-400 pb-2 mb-2.5">
                  <span className="text-[11px] font-bold tracking-widest uppercase">
                    TDX-58 PRIVACY SPEC
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      setShowPrivacySpec(false);
                    }}
                    className="rounded p-0.5 text-zinc-600 hover:bg-zinc-200 hover:text-zinc-900 transition-colors"
                    aria-label="Close privacy spec"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <ul className="space-y-2 text-[11px] leading-relaxed text-zinc-800">
                  <li>
                    <span className="font-bold">NO ACCOUNTS OR COOKIES:</span>{" "}
                    Zero signups, emails, or tracking cookies are ever used.
                  </li>
                  <li>
                    <span className="font-bold">ANONYMOUS VAULT:</span> Notes
                    are stored with zero IP addresses or personal identifiers
                    attached (rate-limiting uses ephemeral 1-hour hashed keys
                    that auto-expire).
                  </li>
                  <li>
                    <span className="font-bold">LOCAL STREAK ONLY:</span> Your
                    daily streak and print unlocks live strictly inside your
                    browser&apos;s local storage.
                  </li>
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </footer>

      {/* Drop Note Modal */}
      <DropNoteModal
        isOpen={isDropModalOpen}
        writesEnabled={writesEnabled}
        unlockPrompt={unlockPromptMode}
        onClose={() => setIsDropModalOpen(false)}
        onSuccess={handleDropSuccess}
      />
    </div>
  );
}
