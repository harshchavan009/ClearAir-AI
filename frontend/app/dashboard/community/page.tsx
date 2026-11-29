"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Flag, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge, Button, Card, Input, ProgressBar } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatRawEnumLabel } from "@/lib/labels";

interface Challenge {
  id: string;
  slug: string;
  title: string;
  category: string;
  description: string;
  city_scope: string;
  starts_at: string;
  ends_at: string;
  target_actions: number;
  status: string;
  participants_count: number;
  total_actions_logged: number;
  my_participation: { joined: boolean; actions_logged: number };
}

export default function CommunityHubPage() {
  const tComm = useTranslations("community");
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [privacyNote, setPrivacyNote] = useState("");
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  const loadChallenges = useCallback(async () => {
    try {
      const res = await apiFetch<{ challenges: Challenge[]; privacy_note: string }>("/api/community/challenges");
      setChallenges(res.challenges || []);
      setPrivacyNote(res.privacy_note);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ challenges: Challenge[]; privacy_note: string }>("/api/community/challenges")
      .then((res) => {
        if (!active) return;
        setChallenges(res.challenges || []);
        setPrivacyNote(res.privacy_note);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const logParticipation = async (challengeId: string) => {
    await apiFetch("/api/community/participate", {
      method: "POST",
      body: JSON.stringify({ challenge_id: challengeId, actions_to_add: 1 }),
    });
    setMessage(tCommon("saved"));
    await loadChallenges();
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportingId) return;
    await apiFetch("/api/community/report", {
      method: "POST",
      body: JSON.stringify({ challenge_id: reportingId, reason: reportReason }),
    });
    setReportingId(null);
    setReportReason("");
    setMessage(tCommon("saved"));
  };

  const featured = challenges[0];
  const rest = challenges.slice(1);
  const chartRows = challenges.map((c) => ({
    title: c.title.slice(0, 18),
    logged: c.total_actions_logged,
    target: c.target_actions,
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{tComm("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{tComm("subtitle")}</p>
      </div>

      {privacyNote && (
        <Card elevation="subtle" className="p-3.5 text-xs text-[var(--text-secondary)]">
          {privacyNote}
        </Card>
      )}

      {message && (
        <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-3 text-xs text-[var(--accent)]">
          {message}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {featured && (
          <Card elevation="raised" className="lg:col-span-7 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="accent">{formatRawEnumLabel(featured.category)}</Badge>
                <Badge variant="outline">{formatRawEnumLabel(featured.status)}</Badge>
              </div>
              <span className="font-mono text-xs text-[var(--text-secondary)]">{featured.city_scope}</span>
            </div>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{featured.title}</h2>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{featured.description}</p>

            <div className="space-y-2 text-xs tabular-nums pt-1">
              <div className="flex justify-between">
                <span className="ltr-num flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{featured.participants_count}</span>
                </span>
                <span className="ltr-num font-mono font-semibold">
                  {featured.total_actions_logged} / {featured.target_actions}
                </span>
              </div>
              <ProgressBar value={featured.total_actions_logged} max={Math.max(1, featured.target_actions)} />
              <div className="ltr-num text-[11px] text-[var(--text-secondary)]">
                {tEnums("completed")}: <strong className="font-mono">{featured.my_participation.actions_logged}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2 border-t border-[var(--border)] pt-3">
              <Button size="sm" onClick={() => logParticipation(featured.id)}>
                {featured.my_participation.joined ? tComm("logAnotherAction") : tComm("joinAndLog")}
              </Button>
              <Button size="sm" variant="ghost" aria-label={tComm("reportAria")} onClick={() => setReportingId(featured.id)}>
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        )}

        <Card elevation="base" className="lg:col-span-5 p-5 space-y-3">
          <h2 className="text-sm font-semibold">{tComm("chartHeading")}</h2>
          {chartRows.some((r) => r.logged > 0) ? (
            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="title" tick={{ fontSize: 10, fill: "var(--text-secondary)" }} interval={0} />
                  <YAxis tick={{ fontSize: 10, fill: "var(--text-secondary)" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--bg-overlay)",
                      borderColor: "var(--border-strong)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="logged" name={tEnums("completed")} fill="var(--chart-pm25)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="rounded-[10px] border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-secondary)] space-y-1.5">
              <div className="font-medium text-[var(--text-primary)]">{tComm("noActionsChartTitle")}</div>
              <p>{tComm("noActionsChartDesc")}</p>
            </div>
          )}
        </Card>
      </div>

      <div className="space-y-3">
        {rest.map((ch) => (
          <Card key={ch.id} elevation="base" className="p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="accent">{formatRawEnumLabel(ch.status)}</Badge>
                <span className="font-mono text-[11px] text-[var(--text-secondary)]">{ch.city_scope}</span>
              </div>
              <h3 className="text-base font-semibold text-[var(--text-primary)]">{ch.title}</h3>
              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{ch.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs tabular-nums">
              <div className="text-end">
                <div className="ltr-num font-mono font-semibold">{ch.total_actions_logged} / {ch.target_actions}</div>
                <div className="ltr-num text-[11px] text-[var(--text-secondary)]">
                  {ch.participants_count} members · {ch.my_participation.actions_logged} yours
                </div>
              </div>
              <Button size="sm" onClick={() => logParticipation(ch.id)}>
                {ch.my_participation.joined ? tComm("logOneMore") : tComm("joinBtn")}
              </Button>
              <Button size="sm" variant="ghost" aria-label="Report" onClick={() => setReportingId(ch.id)}>
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </Card>
        ))}
      </div>

      {reportingId && (
        <Card elevation="overlay" className="p-4 max-w-md">
          <form onSubmit={submitReport} className="space-y-3 text-xs">
            <Input
              required
              minLength={5}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
            />
            <div className="flex gap-2">
              <Button size="sm" type="submit">{tCommon("save")}</Button>
              <Button size="sm" type="button" variant="outline" onClick={() => setReportingId(null)}>
                {tCommon("cancel")}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
