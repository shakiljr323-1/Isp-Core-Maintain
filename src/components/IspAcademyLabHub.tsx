import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Copy,
  Edit3,
  FilePlus2,
  GraduationCap,
  HardDrive,
  Network,
  Play,
  Router,
  Search,
  Server,
  ShieldCheck,
  Terminal,
  Trash2,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  AcademyCertificationRecord,
  AcademyChecklistProgress,
  AcademyContentType,
  AcademyGuide,
  AcademyShellType,
  AcademyStaffQuizQuestion,
  AcademyTrackId,
  PortalRole,
} from '../types';
import {
  FieldHardwareDiagnosticsLab,
  PracticeCliSandbox,
  SubnetCalculatorLab,
} from './AcademyInteractiveLabs';

interface IspAcademyLabHubProps {
  token: string;
  activeRole: PortalRole;
  actorName: string;
  onNotify: (msg: string) => void;
  onNavigateModule?: (navKey: 'optical-toolkit' | 'free-advanced-suite') => void;
}

interface TrackMeta {
  id: AcademyTrackId;
  shortLabel: string;
  title: string;
  subtitle: string;
  defaultShell: AcademyShellType;
  icon: React.ComponentType<{ className?: string }>;
  existingLinkLabel?: string;
  existingLinkTarget?: 'optical-toolkit' | 'free-advanced-suite';
}

const ACADEMY_TRACKS: TrackMeta[] = [
  {
    id: 'mikrotik',
    shortLabel: 'MikroTik',
    title: 'Advance MikroTik (MTCNA, MTCRE & ISP Setup)',
    subtitle: 'PPPoE BRAS, RADIUS CoA, Multi-Area OSPF with BFD, RouterOS v7 BGP Filters, Bridge VLAN HW Offload & PCQ Queues.',
    defaultShell: 'mikrotik',
    icon: Router,
    existingLinkLabel: 'Live BGP Looking Glass & IIG Failover',
    existingLinkTarget: 'free-advanced-suite',
  },
  {
    id: 'ccna',
    shortLabel: 'CCNA 200-301',
    title: 'CCNA (200-301) Subnetting, Switching & Routing',
    subtitle: 'Built-in IPv4/IPv6 Subnet & VLSM Calculator, Cisco IOS LACP/VLAN/SVI labs, and OSPF adjacency triage SOPs.',
    defaultShell: 'cisco',
    icon: Network,
  },
  {
    id: 'linux',
    shortLabel: 'Linux RHCSA/RHCE',
    title: 'Linux Server Admin (RHCSA/RHCE & Hardening)',
    subtitle: 'FreeRADIUS 3 + MariaDB AAA, BTRC Rsyslog NAT collector, Nginx BDIX FTP cache tuning, and OpenSSH/UFW hardening.',
    defaultShell: 'linux',
    icon: Server,
  },
  {
    id: 'windows',
    shortLabel: 'Windows Server 2022',
    title: 'Windows Server 2022 Enterprise Admin',
    subtitle: 'Interactive Active Directory (AD DS), redundant DNS zones, DHCP Hot-Standby Failover, and GPO security checklists.',
    defaultShell: 'linux',
    icon: HardDrive,
  },
  {
    id: 'aws',
    shortLabel: 'AWS Cloud',
    title: 'Cloud Computing with AWS Hybrid ISP Architecture',
    subtitle: 'Automated S3 encrypted DR backups with Object Lock, dual-tunnel Site-to-Site IPsec VPN (eBGP), and Singapore region failover.',
    defaultShell: 'linux',
    icon: Cloud,
  },
  {
    id: 'security',
    shortLabel: 'IT Security',
    title: 'IT Security & Ethical Hacking (ISP Blue-Team)',
    subtitle: 'Stateless RouterOS raw DDoS mitigation (SYN/DNS-Amp), SSH/Winbox brute-force blacklists, and port exposure audit checklists.',
    defaultShell: 'mikrotik',
    icon: ShieldCheck,
    existingLinkLabel: 'Open Anti-Sharing & MAC-Bind Guard',
    existingLinkTarget: 'free-advanced-suite',
  },
  {
    id: 'field_aplus',
    shortLabel: 'CompTIA A+ & Field',
    title: 'CompTIA A+ & Field Hardware Troubleshooting',
    subtitle: 'Interactive RJ45 T568A/B wiring verifier, POST/PSU/RAM hardware fault isolation, and SC/APC patch hygiene checklists.',
    defaultShell: 'mikrotik',
    icon: Wrench,
    existingLinkLabel: 'Open Field Optical Power Calculator & 12-Core Guide',
    existingLinkTarget: 'optical-toolkit',
  },
];

type AcademySubView = 'tracks' | 'quiz' | 'tracker' | 'cms';

const CONTENT_TYPE_LABELS: Record<AcademyContentType, string> = {
  lab_guide: 'Lab Guide',
  cli_snippet: 'CLI Snippet',
  checklist: 'Interactive Checklist',
  sop: 'SOP Document',
};

interface GuideFormState {
  id?: string;
  trackId: AcademyTrackId;
  title: string;
  category: string;
  contentType: AcademyContentType;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  summary: string;
  shellType: AcademyShellType | '';
  cliCommands: string;
  stepsText: string;
  tagsText: string;
}

const EMPTY_FORM = (trackId: AcademyTrackId): GuideFormState => ({
  trackId,
  title: '',
  category: 'Core Engineering SOP',
  contentType: 'lab_guide',
  difficulty: 'Intermediate',
  summary: '',
  shellType: trackId === 'ccna' ? 'cisco' : trackId === 'linux' || trackId === 'aws' ? 'linux' : 'mikrotik',
  cliCommands: '',
  stepsText: '',
  tagsText: '',
});

export const IspAcademyLabHub: React.FC<IspAcademyLabHubProps> = ({
  token,
  activeRole,
  actorName,
  onNotify,
  onNavigateModule,
}) => {
  const [subView, setSubView] = useState<AcademySubView>('tracks');
  const [selectedTrack, setSelectedTrack] = useState<AcademyTrackId>('mikrotik');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [guides, setGuides] = useState<AcademyGuide[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<AcademyStaffQuizQuestion[]>([]);
  const [myCertifications, setMyCertifications] = useState<AcademyCertificationRecord[]>([]);
  const [myChecklistProgress, setMyChecklistProgress] = useState<AcademyChecklistProgress[]>([]);
  const [allCertifications, setAllCertifications] = useState<AcademyCertificationRecord[]>([]);
  const [technicalStaff, setTechnicalStaff] = useState<
    Array<{
      id: string;
      name: string;
      employeeCode?: string;
      role: PortalRole;
      assignedPopName: string;
    }>
  >([]);
  const [canManage, setCanManage] = useState(activeRole === 'system' || activeRole === 'admin');

  // Sandbox runner bridge
  const [sandboxCommand, setSandboxCommand] = useState<{
    shell: AcademyShellType;
    cmd: string;
    seq: number;
  } | null>(null);
  const sandboxRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Quiz state
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});
  const [quizSubmitting, setQuizSubmitting] = useState(false);
  const [quizResult, setQuizResult] = useState<{
    record: AcademyCertificationRecord;
    feedback: Array<{
      questionId: string;
      pickedIndex: number;
      correctOptionIndex: number;
      isCorrect: boolean;
      explanation: string;
    }>;
  } | null>(null);

  // CMS form state
  const [form, setForm] = useState<GuideFormState>(EMPTY_FORM('mikrotik'));
  const [savingGuide, setSavingGuide] = useState(false);
  const [deletingGuideId, setDeletingGuideId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await ispApi.getAcademyOverview(token);
      setGuides(res.guides || []);
      setQuizQuestions(res.quizQuestions || []);
      setMyCertifications(res.myCertifications || []);
      setMyChecklistProgress(res.myChecklistProgress || []);
      setAllCertifications(res.allCertifications || []);
      setTechnicalStaff(res.technicalStaff || []);
      setCanManage(res.canManage);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load ISP Academy data.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const activeTrackMeta = useMemo(
    () => ACADEMY_TRACKS.find((t) => t.id === selectedTrack) || ACADEMY_TRACKS[0],
    [selectedTrack]
  );

  const myPassedTracks = useMemo(() => {
    const passed = new Set<AcademyTrackId>();
    for (const c of myCertifications) {
      if (c.passed) passed.add(c.trackId);
    }
    return passed;
  }, [myCertifications]);

  const checklistMap = useMemo(() => {
    const m = new Map<string, number[]>();
    for (const p of myChecklistProgress) {
      m.set(p.guideId, p.completedIndices);
    }
    return m;
  }, [myChecklistProgress]);

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return guides.filter((g) => {
      if (g.trackId !== selectedTrack) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.summary.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q)) ||
        (g.cliCommands || '').toLowerCase().includes(q)
      );
    });
  }, [guides, selectedTrack, searchQuery]);

  const activeQuizQuestions = useMemo(
    () => quizQuestions.filter((q) => q.trackId === selectedTrack),
    [quizQuestions, selectedTrack]
  );

  const handleToggleChecklistStep = async (guideId: string, stepIdx: number) => {
    const current = checklistMap.get(guideId) || [];
    const next = current.includes(stepIdx)
      ? current.filter((i) => i !== stepIdx)
      : [...current, stepIdx].sort((a, b) => a - b);

    // Optimistic update
    setMyChecklistProgress((prev) => {
      const rest = prev.filter((p) => p.guideId !== guideId);
      return [...rest, { staffId: 'me', guideId, completedIndices: next, updatedAt: new Date().toISOString() }];
    });

    try {
      await ispApi.saveAcademyChecklistProgress(token, guideId, next);
    } catch {
      onNotify('Failed to save checklist progress.');
    }
  };

  const handleRunInSandbox = (shell: AcademyShellType, commands: string) => {
    setSandboxCommand((prev) => ({
      shell,
      cmd: commands,
      seq: (prev?.seq || 0) + 1,
    }));
    sandboxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleCopyCli = (guideId: string, commands: string) => {
    navigator.clipboard?.writeText(commands).catch(() => {});
    setCopiedId(guideId);
    onNotify('CLI commands copied to clipboard.');
    setTimeout(() => setCopiedId((curr) => (curr === guideId ? null : curr)), 1600);
  };

  const handleSubmitQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (activeQuizQuestions.length === 0) return;
    const unanswered = activeQuizQuestions.filter((q) => quizAnswers[q.id] === undefined);
    if (unanswered.length > 0) {
      onNotify(`Please answer all ${activeQuizQuestions.length} questions before submitting.`);
      return;
    }
    setQuizSubmitting(true);
    try {
      const res = await ispApi.submitAcademyQuiz(token, selectedTrack, quizAnswers);
      setQuizResult({ record: res.record, feedback: res.feedback });
      onNotify(res.message);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Quiz submission failed.');
    } finally {
      setQuizSubmitting(false);
    }
  };

  const openCmsForNew = (trackId: AcademyTrackId = selectedTrack) => {
    setForm(EMPTY_FORM(trackId));
    setSubView('cms');
  };

  const openCmsForEdit = (guide: AcademyGuide) => {
    setForm({
      id: guide.id,
      trackId: guide.trackId,
      title: guide.title,
      category: guide.category,
      contentType: guide.contentType,
      difficulty: guide.difficulty,
      summary: guide.summary,
      shellType: guide.shellType || '',
      cliCommands: guide.cliCommands || '',
      stepsText: (guide.steps || []).join('\n'),
      tagsText: (guide.tags || []).join(', '),
    });
    setSubView('cms');
  };

  const handleSaveGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.summary.trim()) {
      onNotify('Title and summary are required.');
      return;
    }
    setSavingGuide(true);
    try {
      const payload = {
        trackId: form.trackId,
        title: form.title.trim(),
        category: form.category.trim() || 'SOP Guide',
        contentType: form.contentType,
        difficulty: form.difficulty,
        summary: form.summary.trim(),
        shellType: form.shellType || undefined,
        cliCommands: form.cliCommands.trim() || undefined,
        steps: form.stepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        tags: form.tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      if (form.id) {
        const res = await ispApi.updateAcademyGuide(token, form.id, payload);
        onNotify(res.message);
      } else {
        const res = await ispApi.createAcademyGuide(token, payload);
        onNotify(res.message);
      }
      setSelectedTrack(form.trackId);
      setForm(EMPTY_FORM(form.trackId));
      await loadOverview();
      setSubView('tracks');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Academy guide.');
    } finally {
      setSavingGuide(false);
    }
  };

  const handleDeleteGuide = async (guide: AcademyGuide) => {
    setDeletingGuideId(guide.id);
    try {
      const res = await ispApi.deleteAcademyGuide(token, guide.id);
      onNotify(res.message);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete guide.');
    } finally {
      setDeletingGuideId(null);
    }
  };

  // Compute staff training matrix for Head Ops / System Engineer
  const staffMatrixRows = useMemo(() => {
    if (!canManage) return [];
    const rosterMap = new Map<
      string,
      {
        key: string;
        name: string;
        employeeCode?: string;
        role: PortalRole;
        popName: string;
        bestByTrack: Partial<Record<AcademyTrackId, AcademyCertificationRecord>>;
      }
    >();

    for (const st of technicalStaff) {
      const key = st.employeeCode || st.id;
      rosterMap.set(key, {
        key,
        name: st.name,
        employeeCode: st.employeeCode,
        role: st.role,
        popName: st.assignedPopName,
        bestByTrack: {},
      });
    }

    for (const cert of allCertifications) {
      const key = cert.employeeCode || cert.staffId;
      if (!rosterMap.has(key)) {
        rosterMap.set(key, {
          key,
          name: cert.staffName,
          employeeCode: cert.employeeCode,
          role: cert.role,
          popName: 'National / HQ',
          bestByTrack: {},
        });
      }
      const row = rosterMap.get(key)!;
      const existing = row.bestByTrack[cert.trackId];
      if (!existing || cert.scorePct > existing.scorePct || (cert.passed && !existing.passed)) {
        row.bestByTrack[cert.trackId] = cert;
      }
    }

    return Array.from(rosterMap.values()).sort((a, b) => {
      const aCount = Object.values(a.bestByTrack).filter((c) => c?.passed).length;
      const bCount = Object.values(b.bestByTrack).filter((c) => c?.passed).length;
      return bCount - aCount || a.name.localeCompare(b.name);
    });
  }, [canManage, technicalStaff, allCertifications]);

  return (
    <div className="space-y-6">
      {/* Header & Workspace Mode Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <GraduationCap className="h-4 w-4" />
            <span>ISP Engineering Training & Operations Runbooks</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            ISP Academy & Interactive Network Lab Hub
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>7 Core Tracks</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{guides.length} Labs & SOPs</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {myPassedTracks.size} / {ACADEMY_TRACKS.length} Tracks Certified ({actorName})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setSubView('tracks')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subView === 'tracks'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Tracks & Labs
            </button>
            <button
              type="button"
              onClick={() => {
                setQuizResult(null);
                setQuizAnswers({});
                setSubView('quiz');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subView === 'quiz'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              Skill Quiz
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => setSubView('tracker')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    subView === 'tracker'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  Staff Certifications
                </button>
                <button
                  type="button"
                  onClick={() => openCmsForNew(selectedTrack)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    subView === 'cms'
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Add Lab / SOP
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* 7-Track Selector Rail (shown in Tracks & Quiz views) */}
      {(subView === 'tracks' || subView === 'quiz') && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
          {ACADEMY_TRACKS.map((track, idx) => {
            const Icon = track.icon;
            const isSelected = selectedTrack === track.id;
            const isPassed = myPassedTracks.has(track.id);
            const count = guides.filter((g) => g.trackId === track.id).length;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => {
                  setSelectedTrack(track.id);
                  setQuizAnswers({});
                  setQuizResult(null);
                }}
                className={`flex flex-col justify-between rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? 'border-cyan-500/70 bg-cyan-500/10 text-slate-100'
                    : 'border-slate-800 bg-[#0b1222] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Icon className={`h-4 w-4 shrink-0 ${isSelected ? 'text-cyan-400' : 'text-slate-500'}`} />
                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">0{idx + 1}</span>
                </div>
                <div className="mt-2.5 truncate text-xs font-semibold text-slate-100">
                  {track.shortLabel}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
                  <span className="tabular-nums">{count} labs</span>
                  {isPassed && <span className="font-medium text-emerald-400">Certified</span>}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 1: STRUCTURED TRACKS, INTERACTIVE TOOLS & CLI SANDBOX          */}
      {/* =================================================================== */}
      {subView === 'tracks' && (
        <div className="space-y-6">
          {/* Active Track Header & Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0b1222] p-5">
            <div className="max-w-2xl">
              <h2 className="text-lg font-bold text-slate-100">{activeTrackMeta.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{activeTrackMeta.subtitle}</p>
              {activeTrackMeta.existingLinkLabel && activeTrackMeta.existingLinkTarget && onNavigateModule && (
                <button
                  type="button"
                  onClick={() => onNavigateModule(activeTrackMeta.existingLinkTarget!)}
                  className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 underline decoration-cyan-500/40 hover:text-cyan-300"
                >
                  <span>{activeTrackMeta.existingLinkLabel} →</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter commands or SOPs..."
                  className="w-52 rounded-lg border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setQuizAnswers({});
                  setQuizResult(null);
                  setSubView('quiz');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Award className="h-3.5 w-3.5" />
                {myPassedTracks.has(selectedTrack) ? 'Retake Certification Quiz' : 'Take Track Quiz'}
              </button>
            </div>
          </div>

          {/* Track-Specific Interactive Lab Tool (No Duplication with Existing Site Tools) */}
          {selectedTrack === 'ccna' && <SubnetCalculatorLab onCopy={onNotify} />}
          {selectedTrack === 'field_aplus' && (
            <FieldHardwareDiagnosticsLab
              onOpenOpticalToolkit={
                onNavigateModule ? () => onNavigateModule('optical-toolkit') : undefined
              }
            />
          )}

          {/* Lab Guides, CLI Snippets, Interactive Checklists & SOP Documents */}
          {loading ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1222] p-8 text-center text-xs text-slate-400">
              Loading {activeTrackMeta.shortLabel} labs and runbooks...
            </div>
          ) : filteredGuides.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0b1222] p-8 text-center">
              <p className="text-sm font-medium text-slate-200">No lab guides match your filter.</p>
              <p className="mt-1 text-xs text-slate-400">
                Try clearing the search query{canManage ? ' or publish a new custom SOP for this track.' : '.'}
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openCmsForNew(selectedTrack)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <FilePlus2 className="h-3.5 w-3.5" />
                  Add First Lab Guide
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {filteredGuides.map((guide) => {
                const checkedSet = new Set(checklistMap.get(guide.id) || []);
                const totalSteps = guide.steps?.length || 0;
                const doneSteps = checkedSet.size;
                return (
                  <article
                    key={guide.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0c1424] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span className="font-medium text-cyan-400">{guide.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{CONTENT_TYPE_LABELS[guide.contentType]}</span>
                            <span aria-hidden="true">·</span>
                            <span>{guide.difficulty}</span>
                          </div>
                          <h3 className="mt-1 text-base font-semibold text-slate-100">{guide.title}</h3>
                        </div>
                        {canManage && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openCmsForEdit(guide)}
                              title="Edit lab guide"
                              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-cyan-500/40 hover:text-cyan-300"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingGuideId === guide.id}
                              onClick={() => handleDeleteGuide(guide)}
                              title="Delete lab guide"
                              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>

                      <p className="mt-2 text-xs leading-relaxed text-slate-300">{guide.summary}</p>

                      {/* CLI Block with Copy + Run in Sandbox */}
                      {guide.cliCommands && (
                        <div className="mt-4 overflow-hidden rounded-lg border border-slate-800 bg-[#050912]">
                          <div className="flex items-center justify-between border-b border-slate-800/80 px-3 py-1.5 text-[11px] text-slate-400">
                            <span className="font-mono">
                              {(guide.shellType || activeTrackMeta.defaultShell).toUpperCase()} CLI
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCopyCli(guide.id, guide.cliCommands!)}
                                className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                              >
                                {copiedId === guide.id ? (
                                  <Check className="h-3 w-3 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                                {copiedId === guide.id ? 'Copied' : 'Copy'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleRunInSandbox(
                                    guide.shellType || activeTrackMeta.defaultShell,
                                    guide.cliCommands!
                                  )
                                }
                                className="inline-flex items-center gap-1 font-medium text-emerald-400 hover:text-emerald-300"
                              >
                                <Play className="h-3 w-3" />
                                Run in Sandbox
                              </button>
                            </div>
                          </div>
                          <pre className="overflow-x-auto p-3 font-mono text-[11px] leading-relaxed text-cyan-200">
                            {guide.cliCommands}
                          </pre>
                        </div>
                      )}

                      {/* Interactive Steps / Checklist */}
                      {guide.steps && guide.steps.length > 0 && (
                        <div className="mt-4 border-t border-slate-800/70 pt-3">
                          <div className="mb-2 flex items-center justify-between text-[11px]">
                            <span className="flex items-center gap-1.5 font-semibold text-slate-300">
                              <ClipboardCheck className="h-3.5 w-3.5 text-cyan-400" />
                              {guide.contentType === 'checklist'
                                ? 'Interactive Deployment Checklist'
                                : 'Verification & Engineering Steps'}
                            </span>
                            <span className="font-mono text-slate-400 tabular-nums">
                              {doneSteps}/{totalSteps} completed
                            </span>
                          </div>
                          <ul className="space-y-1.5">
                            {guide.steps.map((step, idx) => {
                              const checked = checkedSet.has(idx);
                              return (
                                <li key={idx}>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleChecklistStep(guide.id, idx)}
                                    className="flex w-full items-start gap-2.5 rounded-md px-1.5 py-1 text-left text-xs transition-colors hover:bg-slate-800/40"
                                  >
                                    <span
                                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                        checked
                                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                                          : 'border-slate-600 bg-slate-950'
                                      }`}
                                    >
                                      {checked && <Check className="h-3 w-3" />}
                                    </span>
                                    <span className={checked ? 'text-slate-500 line-through' : 'text-slate-300'}>
                                      {step}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3 text-[11px] text-slate-500">
                      <span>{guide.tags.join(' · ')}</span>
                      <span>Updated by {guide.updatedBy}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Built-in Practice CLI Terminal Sandbox inside every track */}
          <div ref={sandboxRef}>
            <PracticeCliSandbox
              defaultShell={activeTrackMeta.defaultShell}
              externalCommand={sandboxCommand}
            />
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 2: STAFF CERTIFICATION / SKILL ASSESSMENT QUIZ                 */}
      {/* =================================================================== */}
      {subView === 'quiz' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-xs font-medium text-cyan-400">
                    Staff Readiness & Skill Certification Quiz
                  </div>
                  <h2 className="mt-0.5 text-lg font-bold text-slate-100">
                    {activeTrackMeta.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Score at least 70% to earn your verified {activeTrackMeta.shortLabel} track certification visible to Head Ops and System Engineering.
                  </p>
                </div>
                <div className="text-right font-mono text-xs text-slate-400 tabular-nums">
                  {activeQuizQuestions.length} Questions · Pass 70%
                </div>
              </div>

              {quizResult && (
                <div
                  className={`mt-5 rounded-xl border p-4 ${
                    quizResult.record.passed
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : 'border-amber-500/40 bg-amber-500/10'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2
                        className={`h-5 w-5 ${
                          quizResult.record.passed ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      />
                      <div>
                        <div className="text-sm font-bold text-slate-100">
                          {quizResult.record.passed
                            ? `Track Certified — ${quizResult.record.scorePct}% (${quizResult.record.correctCount}/${quizResult.record.totalQuestions})`
                            : `Not Yet Certified — ${quizResult.record.scorePct}% (${quizResult.record.correctCount}/${quizResult.record.totalQuestions})`}
                        </div>
                        <div className="text-xs text-slate-300">
                          {quizResult.record.passed
                            ? 'Your score has been recorded in the Head Ops & System Engineer Training Matrix.'
                            : 'Review the technical explanations below and retry whenever ready.'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setQuizAnswers({});
                        setQuizResult(null);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:text-white"
                    >
                      Retake Quiz
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitQuiz} className="mt-5 space-y-5">
                {activeQuizQuestions.map((q, idx) => {
                  const fb = quizResult?.feedback.find((f) => f.questionId === q.id);
                  return (
                    <div
                      key={q.id}
                      className="border-b border-slate-800/80 pb-5 last:border-b-0 last:pb-0"
                    >
                      <div className="text-sm font-semibold text-slate-100">
                        {idx + 1}. {q.prompt}
                      </div>
                      {q.codeContext && (
                        <pre className="mt-2 overflow-x-auto rounded-lg bg-[#050912] p-3 font-mono text-xs text-cyan-200">
                          {q.codeContext}
                        </pre>
                      )}
                      <div className="mt-3 space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const picked = quizAnswers[q.id] === optIdx;
                          const isCorrectAnswer = fb && fb.correctOptionIndex === optIdx;
                          const isWrongPick = fb && picked && !fb.isCorrect;
                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={Boolean(quizResult)}
                              onClick={() =>
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                              }
                              className={`flex w-full items-center gap-3 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors ${
                                isCorrectAnswer
                                  ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-200'
                                  : isWrongPick
                                    ? 'border-rose-500/70 bg-rose-500/15 text-rose-200'
                                    : picked
                                      ? 'border-cyan-500/70 bg-cyan-500/15 text-cyan-100'
                                      : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="font-mono text-[11px] font-bold text-slate-400">
                                {String.fromCharCode(65 + optIdx)}.
                              </span>
                              <span>{opt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {fb && (
                        <p className="mt-2.5 text-xs text-slate-300">
                          <span className={fb.isCorrect ? 'font-semibold text-emerald-400' : 'font-semibold text-amber-300'}>
                            {fb.isCorrect ? 'Correct: ' : 'Explanation: '}
                          </span>
                          {fb.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                {!quizResult && activeQuizQuestions.length > 0 && (
                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={quizSubmitting}
                      className="rounded-lg bg-cyan-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      {quizSubmitting ? 'Grading on Server...' : 'Submit Certification Quiz'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>

          {/* Personal Certification Progress Sidebar */}
          <div className="lg:col-span-4">
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
              <div className="text-sm font-semibold text-slate-100">My Certification Progress</div>
              <p className="mt-1 text-xs text-slate-400">
                {myPassedTracks.size} of {ACADEMY_TRACKS.length} tracks certified
              </p>
              <div className="mt-4 divide-y divide-slate-800/70">
                {ACADEMY_TRACKS.map((tr) => {
                  const best = myCertifications
                    .filter((c) => c.trackId === tr.id)
                    .sort((a, b) => b.scorePct - a.scorePct)[0];
                  return (
                    <div key={tr.id} className="flex items-center justify-between py-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedTrack(tr.id);
                          setQuizAnswers({});
                          setQuizResult(null);
                        }}
                        className="text-left font-medium text-slate-200 hover:text-cyan-300"
                      >
                        {tr.shortLabel}
                      </button>
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          best?.passed
                            ? 'font-semibold text-emerald-400'
                            : best
                              ? 'text-amber-300'
                              : 'text-slate-500'
                        }`}
                      >
                        {best ? `${best.scorePct}% · ${best.passed ? 'Passed' : 'Retry'}` : 'Not Started'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 3: STAFF CERTIFICATION MATRIX (HEAD OPS & SYSTEM ENGR ONLY)    */}
      {/* =================================================================== */}
      {subView === 'tracker' && canManage && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-base font-bold text-slate-100">
                  NOC & Field Engineer Certification Matrix
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Track which engineers have completed training and passed skill assessments across all 7 ISP technical modules.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-400 tabular-nums">
                <span>{staffMatrixRows.length} Technical Staff</span>
                <span aria-hidden="true">·</span>
                <span>{allCertifications.filter((c) => c.passed).length} Passed Certifications</span>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                    <th className="py-2.5 pr-4 font-medium">Engineer</th>
                    <th className="py-2.5 pr-3 font-medium">Role / POP</th>
                    {ACADEMY_TRACKS.map((tr) => (
                      <th key={tr.id} className="py-2.5 px-2 text-center font-medium">
                        {tr.shortLabel}
                      </th>
                    ))}
                    <th className="py-2.5 pl-3 text-right font-medium">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {staffMatrixRows.map((row) => {
                    const passedCount = Object.values(row.bestByTrack).filter((c) => c?.passed).length;
                    return (
                      <tr key={row.key} className="hover:bg-slate-900/50">
                        <td className="py-3 pr-4">
                          <div className="font-semibold text-slate-100">{row.name}</div>
                          {row.employeeCode && (
                            <div className="font-mono text-[11px] text-slate-500">{row.employeeCode}</div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-slate-400">
                          <div className="capitalize text-slate-300">{row.role}</div>
                          <div className="text-[11px] text-slate-500">{row.popName}</div>
                        </td>
                        {ACADEMY_TRACKS.map((tr) => {
                          const rec = row.bestByTrack[tr.id];
                          return (
                            <td key={tr.id} className="py-3 px-2 text-center font-mono text-[11px] tabular-nums">
                              {rec ? (
                                <span
                                  className={
                                    rec.passed
                                      ? 'font-semibold text-emerald-400'
                                      : 'font-medium text-amber-300'
                                  }
                                >
                                  {rec.scorePct}% {rec.passed ? 'Pass' : 'Fail'}
                                </span>
                              ) : (
                                <span className="text-slate-600">—</span>
                              )}
                            </td>
                          );
                        })}
                        <td className="py-3 pl-3 text-right font-mono font-semibold text-cyan-300 tabular-nums">
                          {passedCount}/{ACADEMY_TRACKS.length}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Quiz Submissions Log */}
          <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
            <h3 className="text-sm font-semibold text-slate-100">Recent Staff Quiz Attempts</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                    <th className="py-2 pr-3 font-medium">Staff</th>
                    <th className="py-2 pr-3 font-medium">Track</th>
                    <th className="py-2 pr-3 font-medium">Score</th>
                    <th className="py-2 pr-3 font-medium">Outcome</th>
                    <th className="py-2 text-right font-medium">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {allCertifications.slice(0, 15).map((cert) => {
                    const tr = ACADEMY_TRACKS.find((t) => t.id === cert.trackId);
                    return (
                      <tr key={cert.id} className="text-slate-300">
                        <td className="py-2.5 pr-3 font-medium text-slate-100">
                          {cert.staffName}
                          {cert.employeeCode ? ` (${cert.employeeCode})` : ''}
                        </td>
                        <td className="py-2.5 pr-3">{tr?.shortLabel || cert.trackId}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums">
                          {cert.scorePct}% ({cert.correctCount}/{cert.totalQuestions})
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={
                              cert.passed ? 'font-semibold text-emerald-400' : 'font-medium text-amber-300'
                            }
                          >
                            {cert.passed ? 'Certified' : 'Needs Review'}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono text-[11px] text-slate-500 tabular-nums">
                          {new Date(cert.completedAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* VIEW 4: CMS — ADD / EDIT LAB GUIDES, CLI SNIPPETS & SOP DOCUMENTS   */}
      {/* =================================================================== */}
      {subView === 'cms' && canManage && (
        <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {form.id ? 'Edit Lab Guide / SOP Document' : 'Publish New Lab Guide, CLI Snippet or SOP'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Customize internal ISP training modules, MikroTik/Cisco/Linux runbooks, and step-by-step field checklists.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSubView('tracks')}
              className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handleSaveGuide} className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-300">Technical Track</label>
              <select
                value={form.trackId}
                onChange={(e) => setForm({ ...form, trackId: e.target.value as AcademyTrackId })}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {ACADEMY_TRACKS.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-300">Content Type</label>
              <select
                value={form.contentType}
                onChange={(e) => setForm({ ...form, contentType: e.target.value as AcademyContentType })}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="lab_guide">Lab Guide</option>
                <option value="cli_snippet">CLI Snippet</option>
                <option value="checklist">Interactive Checklist</option>
                <option value="sop">SOP Document</option>
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-300">Difficulty</label>
              <select
                value={form.difficulty}
                onChange={(e) =>
                  setForm({
                    ...form,
                    difficulty: e.target.value as 'Foundational' | 'Intermediate' | 'Advanced',
                  })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Foundational">Foundational</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div className="md:col-span-7">
              <label className="block text-xs font-medium text-slate-300">Title *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., CCR2216 BGP Blackhole RTBH Emergency Mitigation SOP"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-5">
              <label className="block text-xs font-medium text-slate-300">Category Label</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="e.g., Core Routing / DDoS Defense"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-12">
              <label className="block text-xs font-medium text-slate-300">Summary *</label>
              <textarea
                rows={2}
                required
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder="Concise operational objective and when engineers should follow this guide..."
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-slate-300">CLI Sandbox Target Shell</label>
              <select
                value={form.shellType}
                onChange={(e) => setForm({ ...form, shellType: e.target.value as AcademyShellType | '' })}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="">None (Document / Checklist only)</option>
                <option value="mikrotik">MikroTik RouterOS v7</option>
                <option value="cisco">Cisco IOS XE</option>
                <option value="linux">Linux (RHEL / Ubuntu / AWS CLI)</option>
              </select>
            </div>

            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-slate-300">Tags (comma separated)</label>
              <input
                type="text"
                value={form.tagsText}
                onChange={(e) => setForm({ ...form, tagsText: e.target.value })}
                placeholder="RouterOS v7, RTBH, BGP, NOC SOP"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-6">
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                Ready-to-Copy CLI Commands (Optional)
              </label>
              <textarea
                rows={6}
                value={form.cliCommands}
                onChange={(e) => setForm({ ...form, cliCommands: e.target.value })}
                placeholder="/routing bgp session print&#10;/ip firewall raw print"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#050912] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="md:col-span-6">
              <label className="block text-xs font-medium text-slate-300">
                Step-by-Step SOP / Interactive Checklist Items (one step per line)
              </label>
              <textarea
                rows={6}
                value={form.stepsText}
                onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
                placeholder="Step 1: Verify upstream BGP session health&#10;Step 2: Apply rate-limit in /ip firewall raw&#10;Step 3: Confirm CPU drops below 30%"
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-800 pt-4 md:col-span-12">
              <button
                type="button"
                onClick={() => setSubView('tracks')}
                className="rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingGuide}
                className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                {savingGuide ? 'Saving...' : form.id ? 'Update Lab Guide' : 'Publish to ISP Academy'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
