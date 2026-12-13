"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Lock } from "lucide-react";
import { soundEngine } from "@/lib/sound";

const PRESET_TAGS = ["2 AM Thought", "Hot Take", "Confession", "Advice"];

interface DropNoteModalProps {
  isOpen: boolean;
  writesEnabled: boolean;
  unlockPrompt?: boolean;
  onClose: () => void;
  onSuccess: (slipNumber: string) => void;
}

export function DropNoteModal({
  isOpen,
  writesEnabled,
  unlockPrompt = false,
  onClose,
  onSuccess,
}: DropNoteModalProps) {
  const [text, setText] = useState("");
  const [selectedTag, setSelectedTag] = useState("2 AM Thought");
  const [customCity, setCustomCity] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const remaining = 140 - text.length;
  const activeTag = customCity.trim() ? customCity.trim() : selectedTag;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || !writesEnabled) return;

    const trimmed = text.trim();
    if (trimmed.length < 10) {
      setError("Write at least 10 characters for a stranger.");
      return;
    }

    soundEngine.playButtonClick();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/drop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, tag: activeTag }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not seal note.");
        setSubmitting(false);
        return;
      }

      soundEngine.playSealStamp();
      setText("");
      setCustomCity("");
      setSubmitting(false);
      onSuccess(String(data.slipNumber));
    } catch {
      setError("Network error. Try again.");
      setSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-2xl border border-zinc-700/70 bg-[#1b1c20] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-amber-400">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Seal Note Into Vault</span>
                </div>
                <h2 className="mt-1 text-lg font-semibold text-zinc-100">
                  {unlockPrompt
                    ? "Leave 1 note to unlock 3 more prints"
                    : "Leave a note for tomorrow's strangers"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playButtonClick();
                  onClose();
                }}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!writesEnabled ? (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200 font-mono">
                Vault full — Prints still live. Check back tomorrow!
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <textarea
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value.slice(0, 140));
                      if (error) setError(null);
                    }}
                    placeholder="What's on your mind at 2 AM? A confession, a tiny truth, or dry humor..."
                    rows={3}
                    maxLength={140}
                    autoFocus
                    className="w-full resize-none rounded-xl border border-zinc-700 bg-[#121316] p-3 text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                  <div className="mt-1 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-zinc-500">
                      100% anonymous · No IP or account stored. Please don&apos;t
                      include emails, phone numbers, or @handles.
                    </span>
                    <span
                      className={`shrink-0 ml-2 ${
                        remaining <= 15 ? "text-amber-400" : "text-zinc-400"
                      }`}
                    >
                      {remaining} chars left
                    </span>
                  </div>
                </div>

                {/* Mood / City Tag */}
                <div>
                  <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-400 mb-2">
                    Tag (optional)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_TAGS.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          soundEngine.playButtonClick();
                          setSelectedTag(tag);
                          setCustomCity("");
                        }}
                        className={`px-2.5 py-1 rounded-full text-xs font-mono transition-colors ${
                          selectedTag === tag && !customCity.trim()
                            ? "bg-amber-500 text-zinc-950 font-semibold"
                            : "bg-zinc-800 text-zinc-300 hover:bg-zinc-700"
                        }`}
                      >
                        {tag}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={customCity}
                    onChange={(e) => setCustomCity(e.target.value.slice(0, 24))}
                    placeholder="Or type your city (e.g. Tokyo, Brooklyn)..."
                    className="mt-2 w-full rounded-lg border border-zinc-700/80 bg-[#121316] px-3 py-1.5 text-xs font-mono text-zinc-200 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
                  />
                </div>

                {error && (
                  <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-mono text-red-300">
                    {error}
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playButtonClick();
                      onClose();
                    }}
                    className="rounded-xl px-4 py-2 text-xs font-mono text-zinc-400 hover:text-zinc-200 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || text.trim().length < 10}
                    className="tactile-btn-primary rounded-xl px-4 py-2 text-xs font-mono font-bold uppercase tracking-wider text-zinc-950 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                  >
                    {submitting ? "Sealing..." : "Seal Into Vault"}
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
