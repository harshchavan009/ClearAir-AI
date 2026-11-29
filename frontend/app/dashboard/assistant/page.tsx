"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Database,
  ExternalLink,
  MessageSquarePlus,
  Mic,
  MicOff,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Input } from "@/components/ui/primitives";
import { apiFetch, streamAssistantChat } from "@/lib/api";
import { getLocaleMeta } from "@/i18n/locales";
import { formatRelativeMinutes } from "@/lib/utils";

interface ConvSummary {
  id: string;
  title: string;
  location_label: string | null;
  updated_at: string;
}

interface StructuredPayload {
  summary: string;
  environmental_context?: Record<string, unknown>;
  recommended_actions?: string[];
  reasoning?: string[];
  alternatives?: string[];
  sources?: Array<{ title: string; publisher: string; url: string }>;
  data_timestamp?: string | null;
  disclaimer?: string;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  structured_payload?: StructuredPayload | null;
  is_demo?: boolean;
}

export default function AssistantPage() {
  const { user, activeLocation, preferences, household, envBundle } = useApp();
  const tAst = useTranslations("assistant");
  const tCommon = useTranslations("common");
  const tDisp = useTranslations("display");
  const tEnums = useTranslations("enums");
  const tLand = useTranslations("landing");

  const SUGGESTED_PROMPTS = [
    tLand("demo1Prompt"),
    tLand("demo2Prompt"),
    tAst("safePrompt3"),
    tAst("safePrompt4"),
  ];

  const [conversations, setConversations] = useState<ConvSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streamingText, setStreamingText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [threadFilter, setThreadFilter] = useState("");
  const [listening, setListening] = useState(false);
  const [activeCitationKey, setActiveCitationKey] = useState<string | null>(null);

  const msgSeqRef = React.useRef(0);

  const startVoiceInput = () => {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      setError(tCommon("notAvailable"));
      return;
    }
    const rec = new SR();
    rec.lang = getLocaleMeta(preferences.language).bcp47;
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript || "";
      if (spoken) setInput((prev) => (prev ? `${prev} ${spoken}` : spoken));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(threadFilter.trim().toLowerCase())
  );

  const loadConversations = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ conversations: ConvSummary[] }>("/api/assistant/conversations");
      setConversations(res.conversations || []);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    apiFetch<{ conversations: ConvSummary[] }>("/api/assistant/conversations")
      .then((res) => {
        if (active) setConversations(res.conversations || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user]);

  const openConversation = async (id: string) => {
    setActiveConvId(id);
    setError(null);
    try {
      const res = await apiFetch<{ messages: ChatMessage[] }>(`/api/assistant/conversations/${id}`);
      setMessages(res.messages || []);
    } catch {
      setMessages([]);
    }
  };

  const deleteConversation = async (id: string) => {
    await apiFetch(`/api/assistant/conversations/${id}`, { method: "DELETE" });
    if (activeConvId === id) {
      setActiveConvId(null);
      setMessages([]);
    }
    await loadConversations();
  };

  const sendMessage = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || sending) return;
    setSending(true);
    setError(null);
    setInput("");
    setStreamingText("");

    msgSeqRef.current += 1;
    const tempUserMsg: ChatMessage = {
      id: `local-${msgSeqRef.current}`,
      role: "user",
      content: q,
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      await streamAssistantChat(
        {
          message: q,
          conversation_id: activeConvId,
          latitude: activeLocation.latitude,
          longitude: activeLocation.longitude,
          location_label: activeLocation.name,
          demo_mode: preferences.demo_mode_enabled,
          locale: preferences.language === "xx" ? "en" : preferences.language,
        },
        (delta) => {
          setStreamingText((prev) => prev + delta);
        },
        (finalEvt) => {
          const payload = finalEvt.payload as unknown as StructuredPayload;
          setActiveConvId(finalEvt.conversation_id);
          setStreamingText("");
          setMessages((prev) => [
            ...prev,
            {
              id: finalEvt.message_id,
              role: "assistant",
              content: payload.summary,
              structured_payload: payload,
              is_demo: preferences.demo_mode_enabled,
            },
          ]);
          loadConversations();
        }
      );
    } catch (err) {
      setStreamingText("");
      setError(err instanceof Error ? err.message : tCommon("offlineNotice"));
    } finally {
      setSending(false);
    }
  };

  const cur = envBundle?.current;
  const kindKey =
    cur?.is_demo || cur?.data_kind === "demo_fixture"
      ? "demo_fixture"
      : cur?.data_kind === "station_measurement"
        ? "station_measurement"
        : "modeled_forecast";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{tAst("title")}</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            {activeLocation.name} · {preferences.aqi_standard === "cpcb_india" ? "CPCB India" : "US EPA"} ·{" "}
            {preferences.demo_mode_enabled ? tDisp("modeDemo") : tDisp("modeLive")}
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setActiveConvId(null);
            setMessages([]);
            setStreamingText("");
          }}
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          <span>{tAst("newThread")}</span>
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-12 items-start">
        <Card elevation="base" className="p-3 lg:col-span-3 space-y-2">
          <div className="px-1 type-kicker text-[var(--text-secondary)]">{tAst("threadsHeading")}</div>
          <div className="relative">
            <Search className="pointer-events-none absolute start-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
            <input
              type="text"
              value={threadFilter}
              onChange={(e) => setThreadFilter(e.target.value)}
              placeholder={tAst("filterThreads")}
              aria-label={tAst("filterThreads")}
              className="h-8 w-full rounded-[7px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 ps-8 pe-2 text-xs focus:outline-none focus:border-[var(--accent)]"
            />
          </div>
          {filteredConversations.length === 0 ? (
            <div className="rounded-[8px] border border-dashed border-[var(--border)] px-3 py-4 text-xs text-[var(--text-secondary)] space-y-1">
              <div className="font-medium text-[var(--text-primary)]">{tAst("noThreadsTitle")}</div>
              <p>{tAst("noThreadsDesc")}</p>
            </div>
          ) : (
            <ul className="space-y-1 max-h-[430px] overflow-y-auto">
              {filteredConversations.map((c) => (
                <li key={c.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openConversation(c.id)}
                    className={`flex-1 truncate rounded-[6px] px-2.5 py-2 text-start text-xs transition-colors ${
                      activeConvId === c.id
                        ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                        : "hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    {c.title}
                  </button>
                  <button
                    type="button"
                    aria-label={tCommon("delete")}
                    onClick={() => deleteConversation(c.id)}
                    className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--alert)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card elevation="raised" className="p-4 sm:p-5 lg:col-span-6 flex flex-col min-h-[540px] justify-between gap-4">
          <div className="space-y-4 overflow-y-auto max-h-[540px] pe-1">
            {messages.length === 0 && !streamingText && (
              <div className="space-y-4">
                <div className="rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {tLand("assistantDesc")}
                </div>
                <div>
                  <div className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                    {tAst("suggestedPrompts")}
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {SUGGESTED_PROMPTS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => sendMessage(q)}
                        className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-start text-xs hover:bg-[var(--accent-soft)]/50 hover:border-[var(--accent)] transition-colors"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-[12px] p-4 text-sm ${
                  m.role === "user"
                    ? "ms-auto max-w-[85%] bg-[var(--accent)] text-[var(--on-accent)]"
                    : "border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] space-y-3"
                }`}
              >
                <p className="leading-relaxed">{m.content}</p>
                {m.role === "assistant" && m.structured_payload && (
                  <div className="space-y-3 border-t border-[var(--border)] pt-3 text-xs">
                    {m.structured_payload.environmental_context && (
                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="accent">
                          {String(m.structured_payload.environmental_context.provider || "Provider")}
                        </Badge>
                        {m.structured_payload.environmental_context.pm25_ugm3 !== undefined && (
                          <Badge variant="neutral">
                            <span className="ltr-num">
                              PM2.5 {String(m.structured_payload.environmental_context.pm25_ugm3)} µg/m³
                            </span>
                          </Badge>
                        )}
                      </div>
                    )}

                    {m.structured_payload.recommended_actions && m.structured_payload.recommended_actions.length > 0 && (
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{tAst("recommendedActions")}</div>
                        <ul className="mt-1 list-disc ps-4 space-y-1 text-[var(--text-secondary)]">
                          {m.structured_payload.recommended_actions.map((a, idx) => (
                            <li key={idx}>{a}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.structured_payload.reasoning && m.structured_payload.reasoning.length > 0 && (
                      <div>
                        <div className="font-semibold text-[var(--text-primary)]">{tAst("reasoningProvenance")}</div>
                        <ul className="mt-1 list-disc ps-4 space-y-1 text-[var(--text-secondary)]">
                          {m.structured_payload.reasoning.map((r, idx) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {m.structured_payload.sources && m.structured_payload.sources.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="flex flex-wrap gap-1.5">
                          {m.structured_payload.sources.map((s, idx) => {
                            const key = `${m.id}-${idx}`;
                            const open = activeCitationKey === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setActiveCitationKey(open ? null : key)}
                                className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-medium text-[var(--accent)] hover:border-[var(--accent)]"
                              >
                                <span className="ltr-num">[{idx + 1}]</span>
                                <span>{s.title}</span>
                              </button>
                            );
                          })}
                        </div>
                        {m.structured_payload.sources.map((s, idx) => {
                          const key = `${m.id}-${idx}`;
                          if (activeCitationKey !== key) return null;
                          return (
                            <div
                              key={key}
                              className="rounded-[8px] border border-[var(--accent)]/40 bg-[var(--accent-soft)]/40 p-2.5 text-[11px] flex flex-wrap items-center justify-between gap-2"
                            >
                              <div>
                                <div className="font-semibold text-[var(--text-primary)]">{s.title}</div>
                                <div className="text-[var(--text-secondary)]">{s.publisher}</div>
                              </div>
                              <a
                                href={s.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[var(--accent)] underline"
                              >
                                <span>{tCommon("sourceLink")}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-start gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <Shield className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{m.structured_payload.disclaimer || tAst("disclaimer")}</span>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {streamingText && (
              <div className="rounded-[12px] border border-[var(--accent)] bg-[var(--bg-surface)] p-4 text-sm">
                <p>{streamingText}</p>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-[8px] border border-[var(--alert)] bg-[var(--aqi-very-poor-bg)] p-2.5 text-xs text-[var(--alert)]">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="flex gap-2 border-t border-[var(--border)] pt-3"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={tAst("placeholder")}
              aria-label={tAst("title")}
              disabled={sending}
            />
            <Button
              type="button"
              variant="outline"
              onClick={startVoiceInput}
              disabled={sending}
              aria-label={tAst("title")}
            >
              {listening ? <MicOff className="h-4 w-4 text-[var(--alert)]" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
            </Button>
            <Button type="submit" loading={sending}>
              <Send className="rtl-flip h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">{tAst("send")}</span>
            </Button>
          </form>
        </Card>

        <Card elevation="base" className="p-4 lg:col-span-3 space-y-4 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
            <Database className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{tAst("contextRailHeading")}</span>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/70 p-3">
            <div className="font-semibold text-[var(--text-primary)]">{activeLocation.city}</div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>{tEnums(kindKey)}</span>
              <span className="ltr-num font-mono font-semibold text-[var(--text-primary)]">
                PM2.5 {cur?.pollutants.pm25?.value ?? tCommon("notAvailable")} µg/m³
              </span>
            </div>
            <div className="ltr-num text-[var(--text-secondary)]">
              {cur?.observed_at ? formatRelativeMinutes(cur.observed_at, preferences.language) : tCommon("loading")}
            </div>
          </div>

          <div className="space-y-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] p-3">
            <div className="font-semibold text-[var(--text-primary)]">{tAst("householdAttached")}</div>
            <div className="flex justify-between text-[var(--text-secondary)]">
              <span>
                {household?.sensitivity_level
                  ? household.sensitivity_level === "high"
                    ? tAst("sensHighShort")
                    : household.sensitivity_level === "elevated"
                      ? tAst("sensElevatedShort")
                      : tAst("sensStandardShort")
                  : tAst("sensStandardShort")}
              </span>
              <span className="font-medium text-[var(--text-primary)]">
                {household?.filtration_available ? tAst("hepaPresent") : tAst("noHepa")}
              </span>
            </div>
          </div>

          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3 space-y-1.5">
            <div className="font-semibold text-[var(--text-primary)]">{tAst("capabilitiesTitle")}</div>
            <ul className="space-y-1 text-[11px] text-[var(--text-secondary)] list-disc ps-4">
              <li>{tAst("canDoItem")}</li>
              <li>{tAst("cannotDoItem")}</li>
            </ul>
          </div>

          <div className="rounded-[8px] border border-[var(--border)] bg-[var(--accent-soft)]/50 p-3 space-y-1">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--accent)]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tAst("safetyBoundary")}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
              {tAst("disclaimer")}
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
