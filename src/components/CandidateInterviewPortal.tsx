import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Cpu,
  KeyRound,
  Network,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { SoftGoldSplitCard } from './SoftGoldSplitCard';
import {
  CandidateInterviewQuestion,
  InterviewAttempt,
  InterviewStageConfig,
  InterviewStageSubmission,
  RecruitmentRole,
} from '../types';

interface CandidateInterviewPortalProps {
  onBackToLogin: () => void;
}

const ROLE_CARDS: Array<{
  role: RecruitmentRole;
  title: string;
  stagesCount: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    role: 'support_engineer',
    title: 'Support / Field Engineer',
    stagesCount: '2 Stages',
    tagline: 'CompTIA A+ Hardware, FTTH Optical dBm & PPPoE Scenarios',
    icon: Wrench,
  },
  {
    role: 'noc_engineer',
    title: 'NOC Engineer',
    stagesCount: '3 Stages',
    tagline: 'CCNA Subnetting, MikroTik CLI Reading & Live Outage Triage',
    icon: Network,
  },
  {
    role: 'system_engineer',
    title: 'System Engineer',
    stagesCount: '4 Stages',
    tagline: 'BGP/OSPF, Linux RHCE/Windows 2022, AWS/DDoS & CLI Sandbox',
    icon: Cpu,
  },
];

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const CandidateInterviewPortal: React.FC<CandidateInterviewPortalProps> = ({
  onBackToLogin,
}) => {
  const [companyName, setCompanyName] = useState('Alo Communications');
  const [allStageConfigs, setAllStageConfigs] = useState<InterviewStageConfig[]>([]);

  // Phase 1: Candidate registration / code entry
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [targetRole, setTargetRole] = useState<RecruitmentRole>('system_engineer');
  const [startError, setStartError] = useState('');
  const [starting, setStarting] = useState(false);

  // Phase 2: Active proctored multi-stage session
  const [candidateToken, setCandidateToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<InterviewAttempt | null>(null);
  const [roleStages, setRoleStages] = useState<InterviewStageConfig[]>([]);
  const [currentStage, setCurrentStage] = useState<InterviewStageConfig | null>(null);
  const [questions, setQuestions] = useState<CandidateInterviewQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number | string>>({});
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [stageElapsedSec, setStageElapsedSec] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [lastStageBanner, setLastStageBanner] = useState<InterviewStageSubmission | null>(null);

  // Anti-cheat tab-switch state
  const [tabSwitchCount, setTabSwitchCount] = useState<number>(0);
  const [tabWarningOpen, setTabWarningOpen] = useState<boolean>(false);
  const lastTabEventRef = useRef<number>(0);
  const autoSubmittedStageRef = useRef<number | null>(null);

  useEffect(() => {
    ispApi
      .getInterviewTracks()
      .then((res) => {
        if (res.companyName) setCompanyName(res.companyName);
        setAllStageConfigs(res.stageConfigs || []);
      })
      .catch(() => undefined);
  }, []);

  const previewStagesForSelectedRole = useMemo(
    () =>
      allStageConfigs
        .filter((s) => s.role === targetRole)
        .sort((a, b) => a.stageNumber - b.stageNumber),
    [allStageConfigs, targetRole]
  );

  const isExamActive = Boolean(candidateToken && attempt && attempt.status === 'In Progress' && currentStage);

  const handleSubmitStage = useCallback(
    async (autoTimeout = false) => {
      if (!candidateToken || !currentStage || submitting) return;
      setSubmitting(true);
      try {
        const res = await ispApi.submitInterviewStage(candidateToken, {
          stageNumber: currentStage.stageNumber,
          timeTakenSec: Math.max(1, stageElapsedSec || currentStage.durationMinutes * 60),
          answers,
        });
        setAttempt(res.attempt);
        setLastStageBanner(res.lastStageResult);
        setAnswers({});
        autoSubmittedStageRef.current = null;
        if (res.completed) {
          setCurrentStage(null);
          setQuestions([]);
        } else if (res.nextStageConfig && res.nextQuestions) {
          setCurrentStage(res.nextStageConfig);
          setQuestions(res.nextQuestions);
          setSecondsLeft(res.nextStageConfig.durationMinutes * 60);
          setStageElapsedSec(0);
          if (autoTimeout) {
            setTabWarningOpen(false);
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } catch (err) {
        setStartError(err instanceof Error ? err.message : 'Failed to submit stage.');
      } finally {
        setSubmitting(false);
      }
    },
    [candidateToken, currentStage, submitting, stageElapsedSec, answers]
  );

  // Live countdown timer for current stage
  useEffect(() => {
    if (!isExamActive || !currentStage) return;
    const timer = window.setInterval(() => {
      setStageElapsedSec((prev) => prev + 1);
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (autoSubmittedStageRef.current !== currentStage.stageNumber) {
            autoSubmittedStageRef.current = currentStage.stageNumber;
            void handleSubmitStage(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isExamActive, currentStage, handleSubmitStage]);

  // Anti-cheat tab switch & window focus monitoring
  useEffect(() => {
    if (!isExamActive || !candidateToken) return;

    const recordViolation = (reason: string) => {
      const now = Date.now();
      if (now - lastTabEventRef.current < 2500) return;
      lastTabEventRef.current = now;
      setTabWarningOpen(true);
      setTabSwitchCount((c) => c + 1);
      void ispApi
        .logCandidateTabSwitch(candidateToken, reason)
        .then((res) => setTabSwitchCount(res.tabSwitchCount))
        .catch(() => undefined);
    };

    const onVisibility = () => {
      if (document.hidden) {
        recordViolation('Switched browser tab / minimized window');
      }
    };
    const onBlur = () => {
      recordViolation('Assessment window lost focus');
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [isExamActive, candidateToken]);

  async function handleStartAssessment(e: React.FormEvent) {
    e.preventDefault();
    setStartError('');
    setStarting(true);
    try {
      const res = await ispApi.startCandidateInterview({
        fullName: fullName.trim(),
        phone: phone.trim(),
        accessCode: accessCode.trim().toUpperCase(),
        targetRole,
      });
      setCandidateToken(res.candidateToken);
      setAttempt(res.attempt);
      setRoleStages(res.roleStages);
      setCurrentStage(res.currentStageConfig);
      setQuestions(res.questions);
      setAnswers({});
      setSecondsLeft(res.currentStageConfig.durationMinutes * 60);
      setStageElapsedSec(0);
      setTabSwitchCount(0);
      setTabWarningOpen(false);
      setLastStageBanner(null);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : 'Unable to start technical interview.');
    } finally {
      setStarting(false);
    }
  }

  // PHASE 3: COMPLETED SCORECARD RECEIPT
  if (attempt && attempt.status === 'Completed') {
    const roleMeta = ROLE_CARDS.find((r) => r.role === attempt.targetRole);
    const allPassed = attempt.stageResults.every((s) => s.passed);
    return (
      <div className="portal-glass-3d-canvas min-h-screen px-4 py-8 text-slate-100">
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="rounded-2xl border border-cyan-500/30 bg-[#0b1220] p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-emerald-400">
                  <Award className="h-4 w-4" />
                  <span>Technical Assessment Submitted</span>
                </div>
                <h1 className="mt-1 font-display text-2xl font-bold text-white">
                  Thank you, {attempt.candidateName}
                </h1>
                <p className="mt-0.5 text-xs text-slate-400">
                  Track: <strong className="text-cyan-300">{roleMeta?.title}</strong> · Code:{' '}
                  <span className="font-mono">{attempt.accessCode}</span>
                </p>
              </div>
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3 text-right">
                <div className="font-mono text-[10px] uppercase text-cyan-300">Overall Score</div>
                <div className="font-mono text-3xl font-bold text-white tabular-nums">
                  {attempt.overallScorePct}%
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
                <div className="font-mono text-[10px] uppercase text-slate-500">Total Time</div>
                <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                  {formatDuration(attempt.totalTimeSec)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
                <div className="font-mono text-[10px] uppercase text-slate-500">Proctoring Integrity</div>
                <div
                  className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                    attempt.tabSwitchCount === 0 ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {attempt.tabSwitchCount} Tab Switch(es)
                </div>
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
                <div className="font-mono text-[10px] uppercase text-slate-500">Stage Status</div>
                <div
                  className={`mt-1 text-sm font-bold ${
                    allPassed ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {allPassed ? 'All Stages Cleared' : 'Sent to HR Review'}
                </div>
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
                Stage-by-Stage Breakdown
              </div>
              {attempt.stageResults.map((sr) => (
                <div
                  key={sr.stageNumber}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#080d18] px-4 py-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-slate-100">
                      Stage {sr.stageNumber}: {sr.stageTitle}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                      Time {formatDuration(sr.timeTakenSec)} · Pass mark {sr.passingPct}%
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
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
                      {sr.passed ? 'PASSED' : 'BELOW CUTOFF'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4 text-xs text-slate-400">
              <span>
                Your scorecard and CLI responses have been transmitted live to the Head of Operations & System Engineer evaluation desk.
              </span>
              <button
                type="button"
                onClick={onBackToLogin}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-bold text-slate-950 hover:bg-cyan-400"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Return to Portal Login</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PHASE 2: ACTIVE PROCTORED MULTI-STAGE EXAM
  if (isExamActive && attempt && currentStage) {
    const answeredCount = questions.filter((q) => {
      const v = answers[q.id];
      return q.kind === 'cli_sandbox'
        ? typeof v === 'string' && v.trim().length > 0
        : typeof v === 'number';
    }).length;
    const isLastStage = currentStage.stageNumber === attempt.totalStages;
    const timerDanger = secondsLeft <= 60;
    const timerWarn = secondsLeft > 60 && secondsLeft <= 180;

    return (
      <div className="portal-glass-3d-canvas min-h-screen text-slate-100">
        {/* Sticky Proctoring Top Bar */}
        <header className="theme-black-topbar sticky top-0 z-30 border-b border-slate-800/90 bg-[#080e1c]/95 backdrop-blur-md">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-white">
                <span>{attempt.candidateName}</span>
                <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-300">
                  {ROLE_CARDS.find((r) => r.role === attempt.targetRole)?.title}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                Stage {currentStage.stageNumber} of {attempt.totalStages}: {currentStage.title}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Anti-cheat indicator */}
              <div
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-bold tabular-nums ${
                  tabSwitchCount === 0
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Tab Alerts: {tabSwitchCount}</span>
              </div>

              {/* Countdown timer */}
              <div
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-sm font-bold tabular-nums ${
                  timerDanger
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-200 animate-pulse'
                    : timerWarn
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                      : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatDuration(secondsLeft)}</span>
              </div>
            </div>
          </div>

          {/* Stage Progress Stepper */}
          <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 pb-3">
            {roleStages.map((st) => {
              const done = st.stageNumber < currentStage.stageNumber;
              const active = st.stageNumber === currentStage.stageNumber;
              return (
                <div
                  key={st.stageNumber}
                  className={`flex-1 rounded-md border px-2.5 py-1.5 text-[11px] ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200 font-semibold'
                      : done
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                        : 'border-slate-800 bg-[#050a14] text-slate-500'
                  }`}
                >
                  <span className="font-mono">S{st.stageNumber}:</span> {st.title}
                </div>
              );
            })}
          </div>
        </header>

        <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
          {/* Anti-Cheat Tab Switch Warning Banner */}
          {tabWarningOpen && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/60 p-4 text-xs text-rose-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <div>
                  <div className="font-bold text-rose-200">
                    Anti-Cheat Warning: Tab Switch / Focus Loss Detected ({tabSwitchCount})
                  </div>
                  <p className="mt-0.5 text-rose-200/80">
                    Switching tabs or opening external windows during the technical interview is automatically logged on your HR Scorecard. Please remain inside this window.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTabWarningOpen(false)}
                className="font-mono text-[11px] text-rose-300 hover:underline"
              >
                Acknowledge
              </button>
            </div>
          )}

          {/* Previous Stage Transition Banner */}
          {lastStageBanner && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>
                  Completed Stage {lastStageBanner.stageNumber} ({lastStageBanner.stageTitle}) — Score:{' '}
                  <strong className="font-mono">{lastStageBanner.scorePct}%</strong> (Cutoff {lastStageBanner.passingPct}%)
                </span>
              </div>
              <span className="font-mono text-[11px] text-emerald-300">Next Stage Active</span>
            </div>
          )}

          {/* Stage Header Card */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
                  Stage {currentStage.stageNumber} · Passing Cutoff {currentStage.passingPct}%
                </div>
                <h2 className="mt-1 font-display text-lg font-bold text-white">
                  {currentStage.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">{currentStage.subtitle}</p>
              </div>
              <div className="font-mono text-xs text-slate-400 tabular-nums">
                Answered {answeredCount}/{questions.length}
              </div>
            </div>
          </div>

          {/* Questions List */}
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="text-sm font-semibold leading-relaxed text-slate-100">
                    <span className="mr-2 font-mono text-cyan-400">Q{idx + 1}.</span>
                    {q.prompt}
                  </div>
                  <span className="shrink-0 rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-300 tabular-nums">
                    {q.points} pts
                  </span>
                </div>

                {/* CLI Output / Syslog / Sandbox Header */}
                {q.codeContext && (
                  <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050911] p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                    {q.codeContext}
                  </pre>
                )}

                {q.kind === 'cli_sandbox' ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-[11px] text-cyan-300">
                      <span className="inline-flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5" />
                        <span>Interactive CLI Configuration Sandbox (MikroTik / Cisco / Linux)</span>
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        {String(answers[q.id] || '').length} chars
                      </span>
                    </div>
                    <textarea
                      rows={6}
                      spellCheck={false}
                      value={typeof answers[q.id] === 'string' ? answers[q.id] : ''}
                      onChange={(e) =>
                        setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Type your exact CLI configuration commands here (one command per line)..."
                      className="w-full rounded-xl border border-cyan-500/40 bg-[#040810] p-3.5 font-mono text-xs leading-relaxed text-cyan-100 placeholder-slate-600 focus:border-cyan-400 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div className="grid gap-2">
                    {(q.options || []).map((opt, optIdx) => {
                      const selected = answers[q.id] === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                          className={`flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${
                            selected
                              ? 'border-cyan-400 bg-cyan-500/15 text-white font-semibold'
                              : 'border-slate-800 bg-[#080d18] text-slate-300 hover:border-slate-700'
                          }`}
                        >
                          <span
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] ${
                              selected
                                ? 'border-cyan-400 bg-cyan-400 text-slate-950 font-bold'
                                : 'border-slate-600 text-slate-400'
                            }`}
                          >
                            {String.fromCharCode(65 + optIdx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>

          {startError && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
              {startError}
            </div>
          )}

          {/* Stage Submit Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
            <div className="text-xs text-slate-400">
              Answers are graded server-side upon submission. Timer auto-submits at 00:00.
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitStage(false)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-60"
            >
              <span>
                {submitting
                  ? 'Grading Stage...'
                  : isLastStage
                    ? 'Submit Final Stage & Finish'
                    : `Submit Stage ${currentStage.stageNumber} & Continue`}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </main>
      </div>
    );
  }

  // PHASE 1: CANDIDATE ACCESS GATE
  return (
    <div className="portal-glass-3d-canvas min-h-screen px-4 py-8 text-slate-100">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <ShieldCheck className="h-4 w-4" />
              <span>{companyName} · Technical Recruitment & Proctored Assessment</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-white">
              Candidate Multi-Stage Technical Interview Portal
            </h1>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0b1220] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to ISP Login</span>
          </button>
        </div>

        <SoftGoldSplitCard
          crestIcon={<ShieldCheck className="h-5 w-5" />}
          eyebrow="Sequential Assessment Blueprint"
          title={`${ROLE_CARDS.find((c) => c.role === targetRole)?.title || 'Technical'} Roadmap`}
          subtitle="Review your proctored stage sequence and anti-cheat rules before checking in with your single-use HR access code."
          formHeaderEyebrow="Proctored Candidate Registration"
          formHeaderTitle="Candidate Check-In"
          asideExtra={
            <div className="space-y-3">
              <div className="space-y-2.5">
                {previewStagesForSelectedRole.map((st) => (
                  <div key={st.stageNumber} className="neu-gold-raised-sm p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1a1610]">
                        Stage {st.stageNumber}: {st.title}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-[#9c6e11] tabular-nums">
                        {st.durationMinutes} min · Pass {st.passingPct}%
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#665c4b]">{st.subtitle}</p>
                  </div>
                ))}
              </div>

              <div className="neu-gold-inset p-4 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#8c6211]">
                  <ShieldAlert className="h-4 w-4" />
                  <span>Proctoring &amp; Anti-Cheat Guidelines</span>
                </div>
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-[#5c513e]">
                  <li>Each stage runs on a strict live countdown timer and auto-submits on expiry.</li>
                  <li>Switching browser tabs triggers an anti-cheat warning logged to your HR scorecard.</li>
                  <li>All grading executes on the server; CLI tasks are reviewed by Senior System Engineers.</li>
                </ul>
              </div>
            </div>
          }
        >
          <form onSubmit={(e) => void handleStartAssessment(e)} className="space-y-4">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                  Full Name
                </label>
                <div className="relative">
                  <UserCheck className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter your full name"
                    className="neu-gold-input py-3 pl-10 pr-3.5 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="neu-gold-input py-3 pl-10 pr-3.5 font-mono text-xs font-medium tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                One-Time Interview Access Code
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9c6e11]" />
                <input
                  type="text"
                  required
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                  placeholder="e.g. INT-SYS-2026, INT-NOC-2026, INT-SUP-2026"
                  className="neu-gold-input py-3 pl-10 pr-3.5 font-mono text-xs font-bold uppercase tracking-wider"
                />
              </div>
              <p className="mt-1 text-[11px] text-[#6d6250]">
                Issued by Head of Operations or System Engineer. Single-use only.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                Select Target Position
              </label>
              <div className="space-y-2.5">
                {ROLE_CARDS.map((card) => {
                  const Icon = card.icon;
                  const active = targetRole === card.role;
                  return (
                    <button
                      key={card.role}
                      type="button"
                      onClick={() => setTargetRole(card.role)}
                      className={`flex w-full items-start gap-3 rounded-2xl p-3.5 text-left transition ${
                        active
                          ? 'neu-gold-inset border border-[#c99b2e]/65 text-[#1a1610]'
                          : 'neu-gold-raised-sm text-[#4e4537]'
                      }`}
                    >
                      <div
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? 'bg-gradient-to-br from-[#ebd074] to-[#c99b2e] text-[#1a1306]'
                            : 'bg-[#ede6d6] text-[#8c6211]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#1a1610]">{card.title}</span>
                          <span className="font-mono text-[10px] font-semibold text-[#9c6e11]">
                            {card.stagesCount}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#665c4b]">{card.tagline}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {startError && (
              <div className="flex items-start gap-2 rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] p-3 text-xs font-medium text-[#991b1b]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#dc2626]" />
                <span>{startError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={starting}
              className="neu-gold-btn flex w-full items-center justify-center gap-2 py-3.5 text-sm font-bold"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{starting ? 'Validating Code & Loading Stage 1...' : 'Begin Proctored Assessment'}</span>
            </button>
          </form>
        </SoftGoldSplitCard>
      </div>
    </div>
  );
};
