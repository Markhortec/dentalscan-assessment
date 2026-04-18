"use client";

import React, { useState, useEffect, useRef } from "react";
import { MessageCircle, Send, X, Loader2 } from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Message {
  id: string;
  content: string;
  sender: "patient" | "dentist";
  createdAt: string;
}

interface MessageSidebarProps {
  patientId: string;
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function MessageSidebar({ patientId }: MessageSidebarProps) {
  const [isOpen, setIsOpen]       = useState(false);
  const [messages, setMessages]   = useState<Message[]>([]);
  const [threadId, setThreadId]   = useState<string | null>(null);
  const [input, setInput]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [sending, setSending]     = useState(false);
  const [error, setError]         = useState<string | null>(null);
  const bottomRef                 = useRef<HTMLDivElement>(null);

  // ── Fetch messages when sidebar opens ──────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;
    fetchMessages();
  }, [isOpen]);

  // ── Auto scroll to bottom on new message ───────────────────────────────────
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ── Fetch messages from API ─────────────────────────────────────────────────
  async function fetchMessages() {
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`/api/messaging?patientId=${patientId}`);
      const data = await res.json();

      if (data.ok) {
        setMessages(data.messages ?? []);
        setThreadId(data.threadId ?? null);
      } else {
        setError("Could not load messages.");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  // ── Send message ────────────────────────────────────────────────────────────
  async function handleSend() {
    const trimmed = input.trim();
    if (!trimmed || sending) return;

    // Optimistic UI — show message instantly
    const optimistic: Message = {
      id:        `temp-${Date.now()}`,
      content:   trimmed,
      sender:    "patient",
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput("");
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/messaging", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({
          patientId,
          content: trimmed,
          sender:  "patient",
        }),
      });

      const data = await res.json();

      if (data.ok) {
        // Replace optimistic message with real one
        setMessages((prev) =>
          prev.map((m) =>
            m.id === optimistic.id ? data.message : m
          )
        );
        if (data.threadId) setThreadId(data.threadId);
      } else {
        // Rollback optimistic message on error
        setMessages((prev) =>
          prev.filter((m) => m.id !== optimistic.id)
        );
        setError("Failed to send message. Try again.");
      }
    } catch {
      // Rollback on network error
      setMessages((prev) =>
        prev.filter((m) => m.id !== optimistic.id)
      );
      setError("Network error. Message not sent.");
    } finally {
      setSending(false);
    }
  }

  // ── Send on Enter key ───────────────────────────────────────────────────────
  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  // ── Format time ─────────────────────────────────────────────────────────────
  function formatTime(iso: string) {
    return new Date(iso).toLocaleTimeString([], {
      hour:   "2-digit",
      minute: "2-digit",
    });
  }

  // ─── Render ─────────────────────────────────────────────────────────────────
  return (
    <>
      {/* ── Floating Chat Button ── */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-blue-500 hover:bg-blue-600 flex items-center justify-center shadow-lg transition-all duration-200 active:scale-90"
        aria-label="Open messages"
      >
        <MessageCircle className="text-white" size={24} />
        {/* Unread dot */}
        {messages.length === 0 && (
          <span className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full" />
        )}
      </button>

      {/* ── Sidebar Panel ── */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsOpen(false)}
          />

          {/* Panel */}
          <div className="relative w-full max-w-sm h-full bg-zinc-900 flex flex-col shadow-2xl animate-slide-in">
            
            {/* ── Header ── */}
            <div className="flex items-center justify-between p-4 border-b border-zinc-700 bg-zinc-800">
              <div>
                <h2 className="font-bold text-white text-sm">
                  Message Your Clinic
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  DentalScan Care Team
                </p>
              </div>
              <button
                onClick={() => setIsOpen(false)}
                className="text-zinc-400 hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* ── Messages Area ── */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              
              {/* Loading state */}
              {loading && (
                <div className="flex justify-center py-8">
                  <Loader2
                    className="text-blue-400 animate-spin"
                    size={24}
                  />
                </div>
              )}

              {/* Empty state */}
              {!loading && messages.length === 0 && (
                <div className="text-center py-10">
                  <MessageCircle
                    className="text-zinc-600 mx-auto mb-3"
                    size={32}
                  />
                  <p className="text-zinc-500 text-sm">
                    No messages yet.
                  </p>
                  <p className="text-zinc-600 text-xs mt-1">
                    Send a message to your clinic!
                  </p>
                </div>
              )}

              {/* Message bubbles */}
              {messages.map((msg) => {
                const isPatient = msg.sender === "patient";
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isPatient ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`
                        max-w-[80%] rounded-2xl px-4 py-2 text-sm
                        ${isPatient
                          ? "bg-blue-500 text-white rounded-br-sm"
                          : "bg-zinc-700 text-zinc-100 rounded-bl-sm"
                        }
                      `}
                    >
                      <p>{msg.content}</p>
                      <p
                        className={`text-[10px] mt-1 ${
                          isPatient
                            ? "text-blue-200"
                            : "text-zinc-400"
                        }`}
                      >
                        {formatTime(msg.createdAt)}
                      </p>
                    </div>
                  </div>
                );
              })}

              {/* Error message */}
              {error && (
                <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3">
                  <p className="text-red-400 text-xs text-center">
                    {error}
                  </p>
                </div>
              )}

              {/* Auto scroll anchor */}
              <div ref={bottomRef} />
            </div>

            {/* ── Input Area ── */}
            <div className="p-4 border-t border-zinc-700 bg-zinc-800">
              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type your message..."
                  disabled={sending}
                  className="flex-1 bg-zinc-700 text-white text-sm rounded-full px-4 py-2.5 outline-none placeholder:text-zinc-500 focus:ring-2 focus:ring-blue-500 disabled:opacity-50 transition-all"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || sending}
                  className="w-10 h-10 rounded-full bg-blue-500 hover:bg-blue-600 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-all active:scale-90"
                  aria-label="Send message"
                >
                  {sending ? (
                    <Loader2
                      className="text-white animate-spin"
                      size={16}
                    />
                  ) : (
                    <Send className="text-white" size={16} />
                  )}
                </button>
              </div>
              <p className="text-zinc-600 text-[10px] text-center mt-2">
                Press Enter to send
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}