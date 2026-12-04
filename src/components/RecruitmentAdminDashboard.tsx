import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Edit3,
  KeyRound,
  PlusCircle,
  RefreshCw,
  ShieldAlert,
  Terminal,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  InterviewAccessCode,
  InterviewAttempt,
  InterviewQuestion,
  InterviewQuestionKind,
  InterviewStageConfig,
  RecruitmentRole,
} from '../types';

interface RecruitmentAdminDashboardProps {
  token: string;
  onNotify: (msg: string) => void;
}

type AdminTab = 'scorecards' | 'codes' | 'questions';

const ROLE_LABELS: Record<RecruitmentRole, string> = {
  support_engineer: 'Support / Field Engineer',
  noc_engineer: 'NOC Engineer',
  system_engineer: 'System Engineer',
};

function fmtTime(sec: number): string {
  const m = Math.floor(Math.max(0, sec) / 60);
  const s = Math.max(0, sec) % 60;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

export const RecruitmentAdminDashboard: React.FC<RecruitmentAdminDashboardProps> = ({
  token,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('scorecards');
  const [loading, setLoading] = useState(false);

  const [stageConfigs, setStageConfigs] = useState<InterviewStageConfig[]>([]);
  const [questions, setQuestions] = useState<InterviewQuestion[]>([]);
  const [accessCodes, setAccessCodes] = useState<InterviewAccessCode[]>([]);
  const [attempts, setAttempts] = useState<InterviewAttempt[]>([]);

  // Tab 1: Scorecard filter & detail drawer
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(null);
  const [hrNotesDraft, setHrNotesDraft] = useState<string>('');
  const [savingDecision, setSavingDecision] = useState(false);

  // Tab 2: Access Code Generator
  const [newCodeRole, setNewCodeRole] = useState<RecruitmentRole | 'any'>('system_engineer');
  const [candidateHint, setCandidateHint] = useState('');
  const [generatingCode, setGeneratingCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Tab 3: Question Bank & Passing Marks
  const [qbRole, setQbRole] = useState<RecruitmentRole>('system_engineer');
  const [qbStage, setQbStage] = useState<number>(1);
  const [passingInput, setPassingInput] = useState<number>(70);
  const [durationInput, setDurationInput] = useState<number>(15);
  const [editingQuestion, setEditingQuestion] = useState<InterviewQuestion | null>(null);
  const [showQuestionForm, setShowQuestionForm] = useState(false);
  const [qKind, setQKind] = useState<InterviewQuestionKind>('mcq');
  const [qPrompt, setQPrompt] = useState('');
  const [qCodeContext, setQCodeContext] = useState('');
  const [qOptionsText, setQOptionsText] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState<number>(0);
  const [qCliKeywords, setQCliKeywords] = useState('');
  const [qPoints, setQPoints] = useState<number>(25);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await ispApi.getRecruitmentOverview(token);
      setStageConfigs(res.stageConfigs);
      setQuestions(res.questions);
      setAccessCodes(res.accessCodes);
      setAttempts(res.attempts);
      if (!selectedAttemptId && res.attempts.length > 0) {
        setSelectedAttemptId(res.attempts[0].id);
        setHrNotesDraft(res.attempts[0].hrNotes || '');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load recruitment dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify, selectedAttemptId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const roleStagesForQb = useMemo(
    () => stageConfigs.filter((s) => s.role === qbRole).sort((a, b) => a.stageNumber - b.stageNumber),
    [stageConfigs, qbRole]
  );

  useEffect(() => {
    const match = roleStagesForQb.find((s) => s.stageNumber === qbStage) || roleStagesForQb[0];
    if (match) {
      if (match.stageNumber !== qbStage) setQbStage(match.stageNumber);
      setPassingInput(match.passingPct);
      setDurationInput(match.durationMinutes);
    }
  }, [roleStagesForQb, qbStage]);

  const filteredAttempts = useMemo(
    () => (roleFilter === 'ALL' ? attempts : attempts.filter((a) => a.targetRole === roleFilter)),
    [attempts, roleFilter]
  );

  const selectedAttempt = useMemo(
    () => attempts.find((a) => a.id === selectedAttemptId) || filteredAttempts[0] || null,
    [attempts, selectedAttemptId, filteredAttempts]
  );

  const stageQuestions = useMemo(
    () => questions.filter((q) => q.role === qbRole && q.stageNumber === qbStage),
    [questions, qbRole, qbStage]
  );

  async function handleGenerateCode(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setGeneratingCode(true);
    try {
      const res = await ispApi.generateInterviewCode(token, {
        targetRole: newCodeRole,
        candidateHint: candidateHint.trim() || undefined,
      });
      setAccessCodes((prev) => [res.accessCode, ...prev]);
      setCandidateHint('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to generate access code.');
    } finally {
      setGeneratingCode(false);
    }
  }

  async function handleRevokeCode(id: string) {
    if (!token) return;
    try {
      const res = await ispApi.revokeInterviewCode(token, id);
      setAccessCodes((prev) => prev.map((c) => (c.id === id ? res.accessCode : c)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to revoke code.');
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
      onNotify(`Copied interview access code: ${code}`);
    } catch {
      onNotify(`Access Code: ${code}`);
    }
  }

  async function handleSaveDecision(decision: InterviewAttempt['decision']) {
    if (!token || !selectedAttempt) return;
    setSavingDecision(true);
    try {
      const res = await ispApi.setInterviewAttemptDecision(token, selectedAttempt.id, {
        decision,
        hrNotes: hrNotesDraft,
      });
      setAttempts((prev) => prev.map((a) => (a.id === selectedAttempt.id ? res.attempt : a)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update decision.');
    } finally {
      setSavingDecision(false);
    }
  }

  async function handleSaveStageConfig() {
    if (!token) return;
    try {
      const res = await ispApi.updateInterviewStageConfig(token, {
        role: qbRole,
        stageNumber: qbStage,
        passingPct: passingInput,
        durationMinutes: durationInput,
      });
      setStageConfigs((prev) =>
        prev.map((s) =>
          s.role === qbRole && s.stageNumber === qbStage ? res.stageConfig : s
        )
      );
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save stage config.');
    }
  }

  function openNewQuestionForm() {
    setEditingQuestion(null);
    setQKind(qbRole === 'system_engineer' && qbStage === 4 ? 'cli_sandbox' : 'mcq');
    setQPrompt('');
    setQCodeContext('');
    setQOptionsText('Option A\nOption B\nOption C\nOption D');
    setQCorrectIdx(0);
    setQCliKeywords('bgp, drop, systemctl');
    setQPoints(25);
    setShowQuestionForm(true);
  }

  function openEditQuestionForm(q: InterviewQuestion) {
    setEditingQuestion(q);
    setQKind(q.kind);
    setQPrompt(q.prompt);
    setQCodeContext(q.codeContext || '');
    setQOptionsText((q.options || []).join('\n'));
    setQCorrectIdx(q.correctOptionIndex ?? 0);
    setQCliKeywords((q.expectedCliKeywords || []).join(', '));
    setQPoints(q.points);
    setShowQuestionForm(true);
  }

  async function handleSubmitQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    const optionsList = qOptionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const cliKeywordsList = qCliKeywords
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      if (editingQuestion) {
        const res = await ispApi.updateInterviewQuestion(token, editingQuestion.id, {
          prompt: qPrompt.trim(),
          codeContext: qCodeContext.trim() || undefined,
          options: qKind === 'cli_sandbox' ? undefined : optionsList,
          correctOptionIndex: qKind === 'cli_sandbox' ? undefined : qCorrectIdx,
          expectedCliKeywords: qKind === 'cli_sandbox' ? cliKeywordsList : undefined,
          points: qPoints,
        });
        setQuestions((prev) => prev.map((q) => (q.id === editingQuestion.id ? res.question : q)));
        onNotify(res.message);
      } else {
        const res = await ispApi.createInterviewQuestion(token, {
          role: qbRole,
          stageNumber: qbStage,
          kind: qKind,
          prompt: qPrompt.trim(),
          codeContext: qCodeContext.trim() || undefined,
          options: qKind === 'cli_sandbox' ? undefined : optionsList,
          correctOptionIndex: qKind === 'cli_sandbox' ? undefined : qCorrectIdx,
          expectedCliKeywords: qKind === 'cli_sandbox' ? cliKeywordsList : undefined,
          points: qPoints,
        });
        setQuestions((prev) => [...prev, res.question]);
        onNotify(res.message);
      }
      setShowQuestionForm(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save question.');
    }
  }

  async function handleDeleteQuestion(id: string) {
    if (!token) return;
    try {
      const res = await ispApi.deleteInterviewQuestion(token, id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete question.');
    }
  }

  return (
    <div className="space-y-5">
      {/* Header & KPI Strip */}
      <div className="noc-card rounded-xl border border-cyan-500/25 bg-[#0b1220] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Award className="h-3.5 w-3.5" />
              <span>Head Ops & System Engineer Evaluation Console</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-bold text-slate-100">
              Technical Recruitment & Multi-Stage Interview Results
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Issue one-time Interview Access Codes, manage role-specific exam banks & passing cutoffs, and review real-time candidate scorecards with CLI sandbox code & anti-cheat alerts.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync Live Results</span>
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="font-mono text-[10px] uppercase text-slate-500">Total Assessments</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {attempts.length}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
            <div className="font-mono text-[10px] uppercase text-emerald-300">Pass / Hire Ready</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
              {attempts.filter((a) => a.decision === 'Hire' || a.decision === 'Pass').length}
            </div>
          </div>
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5">
            <div className="font-mono text-[10px] uppercase text-cyan-300">Unused Access Codes</div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
              {accessCodes.filter((c) => c.status === 'Unused').length}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="font-mono text-[10px] uppercase text-slate-500">Active Questions</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {questions.length}
            </div>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
          {[
            { key: 'scorecards' as AdminTab, label: 'Candidate Scorecards', icon: ClipboardList },
            { key: 'codes' as AdminTab, label: 'One-Time Access Codes', icon: KeyRound },
            { key: 'questions' as AdminTab, label: 'Question Bank & Passing Marks', icon: Terminal },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#080d18] text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: CANDIDATE SCORECARDS */}
      {activeTab === 'scorecards' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Candidate List */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-4 space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-100">Candidates ({filteredAttempts.length})</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1 text-[11px] text-slate-200"
              >
                <option value="ALL">All Positions</option>
                <option value="support_engineer">Support / Field Engineer</option>
                <option value="noc_engineer">NOC Engineer</option>
                <option value="system_engineer">System Engineer</option>
              </select>
            </div>

            <div className="space-y-2 max-h-[620px] overflow-y-auto">
              {filteredAttempts.map((att) => {
                const selected = selectedAttempt?.id === att.id;
                const badgeCls =
                  att.decision === 'Hire'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : att.decision === 'Pass'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : att.decision === 'Reject'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300';
                return (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => {
                      setSelectedAttemptId(att.id);
                      setHrNotesDraft(att.hrNotes || '');
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-cyan-400/70 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-100">{att.candidateName}</span>
                      <span className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${badgeCls}`}>
                        {att.decision}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                      <span>{ROLE_LABELS[att.targetRole]}</span>
                      <span className="font-mono font-bold text-cyan-300 tabular-nums">
                        {att.overallScorePct}%
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                      <span>{att.phone} · {att.accessCode}</span>
                      {att.tabSwitchCount > 0 ? (
                        <span className="text-rose-400 font-bold">
                          ⚠ {att.tabSwitchCount} Tab Alert(s)
                        </span>
                      ) : (
                        <span className="text-emerald-400">Clean Session</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Detailed Scorecard & CLI Answers Review */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-7">
            {!selectedAttempt ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Select a candidate to inspect stage-by-stage scores and written CLI answers.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-white">{selectedAttempt.candidateName}</h2>
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300">
                        {ROLE_LABELS[selectedAttempt.targetRole]}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">
                      Phone: {selectedAttempt.phone} · Code: {selectedAttempt.accessCode} · Total Time:{' '}
                      {fmtTime(selectedAttempt.totalTimeSec)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                      {selectedAttempt.overallScorePct}%
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      Status: {selectedAttempt.status}
                    </div>
                  </div>
                </div>

                {/* Anti-Cheat Tab Switch Alerts */}
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    selectedAttempt.tabSwitchCount === 0
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldAlert className="h-4 w-4" />
                    <span>
                      Anti-Cheat Proctoring: {selectedAttempt.tabSwitchCount} Tab-Switch Alert(s)
                    </span>
                  </div>
                  {selectedAttempt.tabSwitchLogs.length > 0 && (
                    <ul className="mt-1.5 list-disc space-y-0.5 pl-5 font-mono text-[11px] opacity-90">
                      {selectedAttempt.tabSwitchLogs.map((l, idx) => (
                        <li key={idx}>{l}</li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Stage-by-Stage Scores */}
                <div className="space-y-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Stage-by-Stage Performance
                  </div>
                  {selectedAttempt.stageResults.map((sr) => (
                    <div
                      key={sr.stageNumber}
                      className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-100">
                            Stage {sr.stageNumber}: {sr.stageTitle}
                          </div>
                          <div className="font-mono text-[10px] text-slate-400 tabular-nums">
                            <Clock className="mr-1 inline h-3 w-3" />
                            {fmtTime(sr.timeTakenSec)} · Earned {sr.earnedPoints}/{sr.maxPoints} pts (Cutoff {sr.passingPct}%)
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                            {sr.scorePct}%
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              sr.passed
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {sr.passed ? 'PASS' : 'FAIL'}
                          </span>
                        </div>
                      </div>

                      {/* Written CLI Sandbox Answers */}
                      {sr.cliAnswers && sr.cliAnswers.length > 0 && (
                        <div className="space-y-2 border-t border-slate-800 pt-2.5">
                          <div className="font-mono text-[10px] uppercase text-cyan-400">
                            Written CLI Sandbox Submissions
                          </div>
                          {sr.cliAnswers.map((cli) => (
                            <div key={cli.questionId} className="space-y-1.5">
                              <div className="flex items-center justify-between text-[11px] text-slate-300">
                                <span className="font-semibold">{cli.prompt}</span>
                                <span className="font-mono text-emerald-300 tabular-nums">
                                  Auto-Keyword Score: {cli.autoScorePts}/{cli.maxPts}
                                </span>
                              </div>
                              <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050911] p-3 font-mono text-[11px] text-cyan-200">
                                {cli.writtenCli || '(No CLI command entered)'}
                              </pre>
                              {cli.matchedKeywords.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {cli.matchedKeywords.map((kw) => (
                                    <span
                                      key={kw}
                                      className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300"
                                    >
                                      ✓ {kw}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* HR Decision Controls */}
                <div className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-3">
                  <label className="block font-mono text-[10px] uppercase text-slate-400">
                    Evaluator Notes (Head Ops / System Engineer)
                  </label>
                  <textarea
                    rows={2}
                    value={hrNotesDraft}
                    onChange={(e) => setHrNotesDraft(e.target.value)}
                    placeholder="Add technical evaluation remarks or salary/shift recommendation..."
                    className="w-full rounded-lg border border-slate-700 bg-[#050911] p-2.5 text-xs text-slate-100"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-slate-400">
                      Current Decision: <strong className="text-white">{selectedAttempt.decision}</strong>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={savingDecision}
                        onClick={() => void handleSaveDecision('Pass')}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Mark Pass</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingDecision}
                        onClick={() => void handleSaveDecision('Hire')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        <span>Approve Hire</span>
                      </button>
                      <button
                        type="button"
                        disabled={savingDecision}
                        onClick={() => void handleSaveDecision('Reject')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ONE-TIME ACCESS CODES */}
      {activeTab === 'codes' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleGenerateCode(e)}
            className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 lg:col-span-4"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <KeyRound className="h-4 w-4 text-cyan-400" />
              <span>Generate One-Time Interview Code</span>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Bound Target Position
              </label>
              <select
                value={newCodeRole}
                onChange={(e) => setNewCodeRole(e.target.value as RecruitmentRole | 'any')}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="support_engineer">Support / Field Engineer</option>
                <option value="noc_engineer">NOC Engineer</option>
                <option value="system_engineer">System Engineer</option>
                <option value="any">Any Position (Universal Code)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Candidate Name / Slot Hint (Optional)
              </label>
              <input
                type="text"
                value={candidateHint}
                onChange={(e) => setCandidateHint(e.target.value)}
                placeholder="e.g. Tariqul Islam — Morning Batch"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={generatingCode}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              <PlusCircle className="h-4 w-4" />
              <span>{generatingCode ? 'Issuing Code...' : 'Issue One-Time Access Code'}</span>
            </button>
          </form>

          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-8">
            <h2 className="text-sm font-bold text-white">Issued Interview Access Codes</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-500">
                    <th className="py-2 pr-3">Access Code</th>
                    <th className="py-2 px-2">Track</th>
                    <th className="py-2 px-2">Hint / Used By</th>
                    <th className="py-2 px-2">Status</th>
                    <th className="py-2 pl-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {accessCodes.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{c.code}</td>
                      <td className="py-2.5 px-2 text-slate-300">
                        {c.targetRole === 'any' ? 'Any Track' : ROLE_LABELS[c.targetRole]}
                      </td>
                      <td className="py-2.5 px-2 text-slate-400">
                        <div>{c.candidateHint || '—'}</div>
                        {c.usedByName && (
                          <div className="text-[10px] text-emerald-400">Candidate: {c.usedByName}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                            c.status === 'Unused'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : c.status === 'In Use'
                                ? 'bg-amber-500/15 text-amber-300'
                                : c.status === 'Used'
                                  ? 'bg-slate-700 text-slate-300'
                                  : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyCode(c.code)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-[#080d18] px-2 py-1 text-[11px] text-slate-200 hover:border-cyan-500/50"
                          >
                            {copiedCode === c.code ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                            <span>Copy</span>
                          </button>
                          {c.status === 'Unused' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeCode(c.id)}
                              className="rounded border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/20"
                            >
                              Revoke
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: QUESTION BANK & STAGE PASSING MARKS */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          {/* Role & Stage Selector + Passing Marks Editor */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="grid gap-4 lg:grid-cols-12 items-end">
              <div className="lg:col-span-3">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Target Role
                </label>
                <select
                  value={qbRole}
                  onChange={(e) => {
                    setQbRole(e.target.value as RecruitmentRole);
                    setQbStage(1);
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="support_engineer">Support / Field Engineer (2 Stages)</option>
                  <option value="noc_engineer">NOC Engineer (3 Stages)</option>
                  <option value="system_engineer">System Engineer (4 Stages)</option>
                </select>
              </div>
              <div className="lg:col-span-4">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Stage
                </label>
                <select
                  value={qbStage}
                  onChange={(e) => setQbStage(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {roleStagesForQb.map((s) => (
                    <option key={s.stageNumber} value={s.stageNumber}>
                      Stage {s.stageNumber}: {s.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Passing Mark (%)
                </label>
                <input
                  type="number"
                  min={10}
                  max={100}
                  value={passingInput}
                  onChange={(e) => setPassingInput(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="lg:col-span-1">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Min
                </label>
                <input
                  type="number"
                  min={3}
                  max={90}
                  value={durationInput}
                  onChange={(e) => setDurationInput(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="lg:col-span-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleSaveStageConfig()}
                  className="flex-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  Save Cutoff
                </button>
              </div>
            </div>
          </div>

          {/* Add / Edit Question Form */}
          {showQuestionForm && (
            <form
              onSubmit={(e) => void handleSubmitQuestion(e)}
              className="noc-card rounded-xl border border-cyan-500/40 bg-[#0b1220] p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-cyan-200">
                  {editingQuestion ? 'Edit Recruitment Question' : `Add Question to ${ROLE_LABELS[qbRole]} — Stage ${qbStage}`}
                </span>
                <button type="button" onClick={() => setShowQuestionForm(false)} className="text-slate-400 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Question Type
                  </label>
                  <select
                    value={qKind}
                    disabled={Boolean(editingQuestion)}
                    onChange={(e) => setQKind(e.target.value as InterviewQuestionKind)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                  >
                    <option value="mcq">Multiple Choice (MCQ)</option>
                    <option value="scenario">Scenario Troubleshooting</option>
                    <option value="cli_reading">CLI Output Reading / Live Outage</option>
                    <option value="cli_sandbox">Hands-On CLI Sandbox Task</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Points Weight
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={100}
                    value={qPoints}
                    onChange={(e) => setQPoints(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Question Prompt
                </label>
                <textarea
                  rows={2}
                  required
                  value={qPrompt}
                  onChange={(e) => setQPrompt(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-2.5 text-xs text-slate-100"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Optional CLI Output / Syslog Context
                </label>
                <textarea
                  rows={3}
                  value={qCodeContext}
                  onChange={(e) => setQCodeContext(e.target.value)}
                  placeholder="Paste MikroTik/Cisco/OLT syslog or sandbox instructions..."
                  className="w-full rounded-lg border border-slate-700 bg-[#050911] p-2.5 font-mono text-xs text-emerald-300"
                />
              </div>

              {qKind === 'cli_sandbox' ? (
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Expected CLI Keywords (Comma-Separated for Auto-Scoring)
                  </label>
                  <input
                    type="text"
                    value={qCliKeywords}
                    onChange={(e) => setQCliKeywords(e.target.value)}
                    placeholder="e.g. /ip firewall, drop, bgp, 220"
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                      Answer Options (One Per Line)
                    </label>
                    <textarea
                      rows={4}
                      required
                      value={qOptionsText}
                      onChange={(e) => setQOptionsText(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#080d18] p-2.5 text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                      Correct Option # (0-based)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      value={qCorrectIdx}
                      onChange={(e) => setQCorrectIdx(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-emerald-300"
                    />
                    <p className="mt-1 text-[10px] text-slate-500">0 = First line, 1 = Second line...</p>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowQuestionForm(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  {editingQuestion ? 'Save Changes' : 'Add Question'}
                </button>
              </div>
            </form>
          )}

          {/* Question List */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-white">
                Questions in Stage {qbStage} ({stageQuestions.length})
              </div>
              <button
                type="button"
                onClick={openNewQuestionForm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Add Question</span>
              </button>
            </div>

            {stageQuestions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-xs font-semibold text-slate-100">
                    <span className="mr-1.5 font-mono text-cyan-400">#{idx + 1}</span>
                    {q.prompt}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                      {q.kind} · {q.points}pts
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditQuestionForm(q)}
                      className="rounded border border-slate-700 p-1 text-slate-300 hover:border-cyan-500 hover:text-cyan-300"
                      title="Edit Question"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteQuestion(q.id)}
                      className="rounded border border-rose-500/40 p-1 text-rose-300 hover:bg-rose-500/20"
                      title="Delete Question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                {q.options && (
                  <div className="grid gap-1 sm:grid-cols-2 text-[11px]">
                    {q.options.map((opt, oi) => (
                      <div
                        key={oi}
                        className={`rounded px-2 py-1 ${
                          oi === q.correctOptionIndex
                            ? 'bg-emerald-500/15 font-semibold text-emerald-300'
                            : 'text-slate-400'
                        }`}
                      >
                        {String.fromCharCode(65 + oi)}. {opt}
                      </div>
                    ))}
                  </div>
                )}
                {q.expectedCliKeywords && (
                  <div className="flex flex-wrap gap-1">
                    <span className="font-mono text-[10px] text-slate-500">CLI Keywords:</span>
                    {q.expectedCliKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
