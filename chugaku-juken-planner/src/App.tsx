import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronRight,
  Clock,
  Heart,
  Home,
  LineChart as LineChartIcon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Settings as SettingsIcon,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  INITIAL_EVENTS,
  INITIAL_EXAMS,
  INITIAL_PAST_PAPERS,
  INITIAL_REACTIONS,
  INITIAL_SETTINGS,
  INITIAL_STORIES,
  INITIAL_TASKS,
  INITIAL_USER,
  MATERIALS_MASTER,
  SUBJECT_META,
} from './data/initialData';
import {
  MockExam,
  ParentReaction,
  PastPaper,
  StoryEpisode,
  StudySettings,
  Subject,
  Task,
  TaskPriority,
  TaskStatus,
  UserProfile,
} from './types';
import { playSound } from './utils/sound';

type Tab = 'home' | 'schedule' | 'stories' | 'calendar' | 'grades' | 'parent' | 'settings';

function getLocalDateStr(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function safeLoadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeSaveStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function addMinutes(timeStr: string, minutesToAdd: number): string {
  const parts = timeStr.split(':').map(Number);
  const h = Number.isFinite(parts[0]) ? parts[0] : 17;
  const m = Number.isFinite(parts[1]) ? parts[1] : 0;
  const safeAdd = Number.isFinite(minutesToAdd) ? minutesToAdd : 0;
  const total = (((h * 60 + m + safeAdd) % (24 * 60)) + 24 * 60) % (24 * 60);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, '0')}:${String(nm).padStart(2, '0')}`;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [user, setUser] = useState<UserProfile>(() =>
    safeLoadStorage<UserProfile>('ss_user', INITIAL_USER)
  );
  const [settings, setSettings] = useState<StudySettings>(() =>
    safeLoadStorage<StudySettings>('ss_settings', INITIAL_SETTINGS)
  );
  const [tasks, setTasks] = useState<Task[]>(() =>
    safeLoadStorage<Task[]>('ss_tasks', INITIAL_TASKS)
  );
  const [stories, setStories] = useState<StoryEpisode[]>(() =>
    safeLoadStorage<StoryEpisode[]>('ss_stories', INITIAL_STORIES)
  );
  const [exams] = useState<MockExam[]>(INITIAL_EXAMS);
  const [pastPapers, setPastPapers] = useState<PastPaper[]>(INITIAL_PAST_PAPERS);
  const [reactions, setReactions] = useState<ParentReaction[]>(INITIAL_REACTIONS);
  const [events] = useState(INITIAL_EVENTS);

  // Task creation form
  const [newSubject, setNewSubject] = useState<Subject>('math');
  const [newMaterial, setNewMaterial] = useState(MATERIALS_MASTER[0]);
  const [newTitle, setNewTitle] = useState('');
  const [newMinutes, setNewMinutes] = useState(45);
  const [newPriority, setNewPriority] = useState<TaskPriority>('must');

  // Modals
  const [activeStoryModal, setActiveStoryModal] = useState<StoryEpisode | null>(null);
  const [hourlyCheckOpen, setHourlyCheckOpen] = useState(false);
  const [overloadWarning, setOverloadWarning] = useState<{
    pendingTask: Task;
    projectedMin: number;
    maxMin: number;
  } | null>(null);

  // Timer
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Parent stamp input
  const [parentMsg, setParentMsg] = useState('');

  // New past paper quick input
  const [paperSchool, setPaperSchool] = useState(user.targetSchool);
  const [paperYear, setPaperYear] = useState(2026);
  const [paperSubject, setPaperSubject] = useState<Subject>('math');
  const [paperScore, setPaperScore] = useState(70);
  const [paperPass] = useState(65);

  const today = getLocalDateStr(0);

  useEffect(() => {
    safeSaveStorage('ss_user', user);
  }, [user]);
  useEffect(() => {
    safeSaveStorage('ss_settings', settings);
  }, [settings]);
  useEffect(() => {
    safeSaveStorage('ss_tasks', tasks);
  }, [tasks]);
  useEffect(() => {
    safeSaveStorage('ss_stories', stories);
  }, [stories]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const todayTasks = useMemo(
    () => tasks.filter((t) => t.scheduledDate === today),
    [tasks, today]
  );

  const totalTodayMin = useMemo(
    () =>
      todayTasks
        .filter((t) => t.status !== 'skip')
        .reduce((sum, t) => sum + t.estimatedMin, 0),
    [todayTasks]
  );

  const doneTodayMin = useMemo(
    () =>
      todayTasks
        .filter((t) => t.status === 'done')
        .reduce((sum, t) => sum + t.estimatedMin, 0),
    [todayTasks]
  );

  const isWeekend = [0, 6].includes(new Date().getDay());
  const maxDailyMin = settings.isCramDayToday
    ? settings.cramDayMaxMin
    : isWeekend
    ? settings.weekendMaxMin
    : settings.weekdayMaxMin;

  const loadRatio = maxDailyMin > 0 ? totalTodayMin / maxDailyMin : 0;
  const loadSignal =
    loadRatio >= 1
      ? { color: 'bg-rose-500', text: 'つめこみ注意！', badge: 'bg-rose-100 text-rose-700' }
      : loadRatio >= 0.8
      ? { color: 'bg-amber-400', text: 'そろそろ上限', badge: 'bg-amber-100 text-amber-700' }
      : { color: 'bg-emerald-500', text: 'バランス良好', badge: 'bg-emerald-100 text-emerald-700' };

  const daysUntilExam = useMemo(() => {
    const examMs = new Date(`${user.examDate}T00:00:00`).getTime();
    const todayMs = new Date(`${today}T00:00:00`).getTime();
    if (!Number.isFinite(examMs) || !Number.isFinite(todayMs)) return 0;
    return Math.max(0, Math.ceil((examMs - todayMs) / (1000 * 60 * 60 * 24)));
  }, [user.examDate, today]);

  const triggerStory = (trigger: StoryEpisode['triggerType']) => {
    playSound(trigger, settings.soundEnabled, settings.soundVolume);
    const candidates = stories.filter((s) => s.triggerType === trigger);
    if (candidates.length === 0) return;
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    if (!picked.unlockedAt) {
      setStories((prev) =>
        prev.map((s) => (s.id === picked.id ? { ...s, unlockedAt: today } : s))
      );
    }
    setActiveStoryModal({ ...picked, unlockedAt: picked.unlockedAt ?? today });
  };

  const handleGenerateSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const safeMinutes = Math.max(10, Math.min(180, Number.isFinite(newMinutes) ? newMinutes : 45));
    const safeBreak = Math.max(0, Math.min(60, settings.breakIntervalMin));

    const lastEnd =
      todayTasks.length > 0
        ? addMinutes(todayTasks[todayTasks.length - 1].endTime, safeBreak)
        : '17:00';

    const newTask: Task = {
      id: `t-${Date.now()}`,
      subject: newSubject,
      materialName: newMaterial,
      title: newTitle.trim(),
      estimatedMin: safeMinutes,
      breakMin: safeBreak,
      priority: newPriority,
      status: 'todo',
      scheduledDate: today,
      startTime: lastEnd,
      endTime: addMinutes(lastEnd, safeMinutes),
    };

    const projected = totalTodayMin + safeMinutes;
    if (projected > maxDailyMin) {
      playSound('overload', settings.soundEnabled, settings.soundVolume);
      setOverloadWarning({ pendingTask: newTask, projectedMin: projected, maxMin: maxDailyMin });
      return;
    }

    setTasks((prev) => [...prev, newTask]);
    setNewTitle('');
    setActiveTab('schedule');
    playSound('notify', settings.soundEnabled, settings.soundVolume);
  };

  const moveTaskToTomorrow = (task: Task, fromOverload = false) => {
    const tomorrow = getLocalDateStr(1);
    if (fromOverload) {
      setTasks((prev) => [...prev, { ...task, scheduledDate: tomorrow }]);
      setOverloadWarning(null);
      setNewTitle('');
    } else {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, scheduledDate: tomorrow } : t))
      );
    }
    triggerStory('break');
  };

  const updateTaskStatus = (id: string, status: TaskStatus) => {
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, status } : t)));
    if (status === 'done') {
      triggerStory('done');
    } else if (status === 'skip') {
      triggerStory('break');
    }
  };

  const deleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const sendStamp = (stampType: ParentReaction['stampType'], label: string, emoji: string) => {
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    setReactions((prev) => [
      {
        id: `r-${Date.now()}`,
        stampType,
        label,
        emoji,
        message: parentMsg.trim() || label,
        createdAt: time,
      },
      ...prev,
    ]);
    setParentMsg('');
    playSound('done', settings.soundEnabled, settings.soundVolume);
  };

  const addPastPaper = (e: React.FormEvent) => {
    e.preventDefault();
    const clampedScore = Math.max(0, Math.min(100, Number.isFinite(paperScore) ? paperScore : 0));
    setPastPapers((prev) => [
      {
        id: `p-${Date.now()}`,
        schoolName: paperSchool.trim() || user.targetSchool,
        year: Number.isFinite(paperYear) ? paperYear : 2026,
        subject: paperSubject,
        score: clampedScore,
        maxScore: 100,
        passingScore: paperPass,
        attemptedAt: today,
      },
      ...prev,
    ]);
  };

  const subjectChartData = (Object.keys(SUBJECT_META) as Subject[])
    .filter((s) => s !== 'other')
    .map((subj) => ({
      name: SUBJECT_META[subj].label,
      minutes: todayTasks
        .filter((t) => t.subject === subj && t.status !== 'skip')
        .reduce((a, b) => a + b.estimatedMin, 0),
    }));

  const examChartData = ['2026-09-10', '2026-10-15', '2026-11-20'].map((date) => {
    const m = exams.find((e) => e.examDate === date && e.subject === 'math');
    const j = exams.find((e) => e.examDate === date && e.subject === 'japanese');
    return {
      date: date.slice(5),
      算数: m?.deviation ?? 0,
      国語: j?.deviation ?? 0,
    };
  });

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const f = (kanji: string, furi: string) => (user.furiganaEnabled ? furi : kanji);

  const navItems: { id: Tab; label: string; icon: React.ReactNode }[] = [
    { id: 'home', label: f('ホーム', 'ほーむ'), icon: <Home size={18} /> },
    { id: 'schedule', label: f('チェック表', 'ちぇっく'), icon: <CheckCircle2 size={18} /> },
    { id: 'stories', label: f('図鑑', 'ずかん'), icon: <Sparkles size={18} /> },
    { id: 'calendar', label: f('予定表', 'よてい'), icon: <CalendarIcon size={18} /> },
    { id: 'grades', label: f('成績', 'せいせき'), icon: <LineChartIcon size={18} /> },
    { id: 'parent', label: f('保護者', 'ほごしゃ'), icon: <Heart size={18} /> },
    { id: 'settings', label: f('設定', 'せってい'), icon: <SettingsIcon size={18} /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white">
              S
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">スタディストーリー</h1>
              <p className="text-xs text-slate-500">
                {user.name}（小{user.grade}）｜{user.targetSchool}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                playSound('notify', settings.soundEnabled, settings.soundVolume);
                setHourlyCheckOpen(true);
              }}
              className="flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <Bell size={14} />
              {f('進捗チェック', 'しんちょくちぇっく')}
            </button>
            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))
              }
              className="rounded-full p-2 text-slate-600 hover:bg-slate-100"
              title="効果音切替"
            >
              {settings.soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* HOME */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-white shadow-sm md:col-span-2">
                <p className="text-xs font-medium text-indigo-100">
                  {f('入試本番まで', 'にゅうしほんばんまで')}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-4xl font-extrabold">{daysUntilExam}</span>
                  <span className="text-lg font-semibold">日</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-xs">
                  <span className="rounded-full bg-white/20 px-3 py-1">
                    きょうの予定: {totalTodayMin}分 / 上限 {maxDailyMin}分
                  </span>
                  <span className="rounded-full bg-white/20 px-3 py-1">
                    完了: {doneTodayMin}分
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">つめこみ度</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${loadSignal.badge}`}>
                    {loadSignal.text}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className={`h-4 w-4 rounded-full ${loadSignal.color}`} />
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all ${loadSignal.color}`}
                      style={{ width: `${Math.min(100, loadRatio * 100)}%` }}
                    />
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-500">
                  就寝目安時刻: <strong className="text-slate-700">{settings.bedtime}</strong>
                </p>
              </div>
            </div>

            {/* Auto schedule generator form */}
            <form
              onSubmit={handleGenerateSchedule}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex items-center gap-2">
                <Sparkles className="text-indigo-600" size={20} />
                <h2 className="text-base font-bold text-slate-900">
                  {f('勉強内容を入力して予定を自動作成', 'べんきょうをいれて よていを つくろう')}
                </h2>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">教科</label>
                  <div className="flex flex-wrap gap-2">
                    {(Object.keys(SUBJECT_META) as Subject[]).map((subj) => (
                      <button
                        type="button"
                        key={subj}
                        onClick={() => setNewSubject(subj)}
                        className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                          newSubject === subj
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {user.furiganaEnabled
                          ? SUBJECT_META[subj].furi
                          : SUBJECT_META[subj].label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">教材マスタ</label>
                  <select
                    value={newMaterial}
                    onChange={(e) => setNewMaterial(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    {MATERIALS_MASTER.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    学習内容（例：第3回 計算練習）
                  </label>
                  <input
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="なにを勉強する？"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      目標時間（分）
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={180}
                      step={5}
                      value={newMinutes}
                      onChange={(e) => setNewMinutes(Number(e.target.value))}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">優先度</label>
                    <select
                      value={newPriority}
                      onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    >
                      <option value="must">最優先（今日必須）</option>
                      <option value="later">あと回しOK</option>
                    </select>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
              >
                <Plus size={18} />
                予定を自動生成（休憩{settings.breakIntervalMin}分を自動挿入）
              </button>
            </form>

            {/* Latest parent stamp */}
            {reactions.length > 0 && (
              <div className="flex items-center gap-3 rounded-2xl border border-pink-200 bg-pink-50 p-4">
                <span className="text-3xl">{reactions[0].emoji}</span>
                <div>
                  <p className="text-xs font-bold text-pink-700">
                    保護者からの応援スタンプ（{reactions[0].createdAt}）
                  </p>
                  <p className="text-sm text-pink-900">{reactions[0].message}</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SCHEDULE / CHECKLIST */}
        {activeTab === 'schedule' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-center gap-3">
                <Clock className="text-indigo-600" size={20} />
                <div>
                  <p className="text-xs font-semibold text-slate-500">学習タイマー</p>
                  <p className="font-mono text-2xl font-bold text-slate-900">
                    {formatTimer(timerSec)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white"
                >
                  {timerRunning ? <Pause size={14} /> : <Play size={14} />}
                  {timerRunning ? '一時停止' : 'スタート'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(0);
                  }}
                  className="rounded-xl bg-slate-100 p-2 text-slate-600"
                >
                  <RotateCcw size={16} />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {todayTasks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                  今日の予定はまだありません。ホームから作成しましょう！
                </div>
              ) : (
                todayTasks.map((task) => {
                  const meta = SUBJECT_META[task.subject];
                  return (
                    <div
                      key={task.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-500">
                              {task.startTime} - {task.endTime}
                            </span>
                            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${meta.badge}`}>
                              {meta.label}
                            </span>
                            {task.priority === 'must' && (
                              <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-600">
                                必須
                              </span>
                            )}
                          </div>
                          <h3
                            className={`mt-1 text-base font-bold ${
                              task.status === 'done'
                                ? 'text-slate-400 line-through'
                                : 'text-slate-900'
                            }`}
                          >
                            {task.title}
                          </h3>
                          <p className="text-xs text-slate-500">
                            {task.materialName}（{task.estimatedMin}分 ＋ 休憩{task.breakMin}分）
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => updateTaskStatus(task.id, 'done')}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              task.status === 'done'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            完了
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTaskStatus(task.id, 'doing')}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              task.status === 'doing'
                                ? 'bg-amber-500 text-white'
                                : 'bg-amber-50 text-amber-700'
                            }`}
                          >
                            進行中
                          </button>
                          <button
                            type="button"
                            onClick={() => updateTaskStatus(task.id, 'skip')}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold ${
                              task.status === 'skip'
                                ? 'bg-slate-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            スキップ
                          </button>
                          <button
                            type="button"
                            onClick={() => moveTaskToTomorrow(task)}
                            className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-bold text-indigo-700"
                          >
                            明日へ
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTask(task.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* STORIES */}
        {activeTab === 'stories' && (
          <div className="grid gap-4 sm:grid-cols-2">
            {stories.map((story) => (
              <div
                key={story.id}
                onClick={() => story.unlockedAt && setActiveStoryModal(story)}
                className={`cursor-pointer rounded-2xl border p-4 transition ${
                  story.unlockedAt
                    ? 'border-indigo-200 bg-white hover:shadow-md'
                    : 'border-slate-200 bg-slate-100 opacity-70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-indigo-600">
                    EP.{story.episodeNumber}
                  </span>
                  <span className="text-xs text-slate-500">
                    {story.unlockedAt ? '解放済み' : '未解放'}
                  </span>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <span className="text-3xl">{story.unlockedAt ? story.characterEmoji : '🔒'}</span>
                  <div>
                    <h3 className="font-bold text-slate-900">
                      {story.unlockedAt ? story.title : '？？？'}
                    </h3>
                    <p className="text-xs text-slate-500">{story.characterName}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CALENDAR */}
        {activeTab === 'calendar' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 flex items-center gap-2 font-bold text-slate-900">
                <CalendarIcon size={18} className="text-indigo-600" />
                塾・模試・入試スケジュール
              </h2>
              <div className="space-y-2">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-slate-500">{ev.date}</p>
                      <p className="font-bold text-slate-800">{ev.title}</p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                        ev.type === 'exam'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {ev.type === 'exam' ? '模試・入試' : '塾'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* GRADES & PAST PAPERS */}
        {activeTab === 'grades' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-bold text-slate-900">模試 偏差値推移</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={examChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" />
                    <YAxis domain={[40, 75]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="算数" stroke="#2563eb" strokeWidth={2} />
                    <Line type="monotone" dataKey="国語" stroke="#e11d48" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-bold text-slate-900">過去問演習トラック</h2>
              <form onSubmit={addPastPaper} className="mb-4 grid gap-2 sm:grid-cols-5">
                <input
                  value={paperSchool}
                  onChange={(e) => setPaperSchool(e.target.value)}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  placeholder="学校名"
                />
                <input
                  type="number"
                  value={paperYear}
                  onChange={(e) => setPaperYear(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                />
                <select
                  value={paperSubject}
                  onChange={(e) => setPaperSubject(e.target.value as Subject)}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                >
                  <option value="math">算数</option>
                  <option value="japanese">国語</option>
                  <option value="science">理科</option>
                  <option value="social">社会</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={paperScore}
                  onChange={(e) => setPaperScore(Number(e.target.value))}
                  className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                  placeholder="得点"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  記録
                </button>
              </form>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2">学校</th>
                      <th className="py-2">年度</th>
                      <th className="py-2">教科</th>
                      <th className="py-2">得点 / 合格最低点</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pastPapers.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100">
                        <td className="py-2 font-semibold">{p.schoolName}</td>
                        <td className="py-2">{p.year}</td>
                        <td className="py-2">{SUBJECT_META[p.subject].label}</td>
                        <td className="py-2">
                          <span
                            className={`font-bold ${
                              p.score >= p.passingScore ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {p.score}点
                          </span>{' '}
                          / {p.passingScore}点
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PARENT VIEW */}
        {activeTab === 'parent' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-slate-900">保護者用サマリー</h2>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${loadSignal.badge}`}>
                  詰め込み度: {loadSignal.text}
                </span>
              </div>
              <div className="mt-4 h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subjectChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="minutes" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-bold text-slate-900">応援スタンプを送る</h2>
              <input
                value={parentMsg}
                onChange={(e) => setParentMsg(e.target.value)}
                placeholder="ひとことメッセージ（任意）"
                className="mb-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <button
                  type="button"
                  onClick={() => sendStamp('great', 'よく頑張ったね！', '🌟')}
                  className="rounded-xl bg-amber-50 p-3 text-center text-xs font-bold text-amber-800 hover:bg-amber-100"
                >
                  <div className="text-2xl">🌟</div>
                  よく頑張ったね！
                </button>
                <button
                  type="button"
                  onClick={() => sendStamp('cheer', '応援してるよ！', '📣')}
                  className="rounded-xl bg-blue-50 p-3 text-center text-xs font-bold text-blue-800 hover:bg-blue-100"
                >
                  <div className="text-2xl">📣</div>
                  応援してるよ！
                </button>
                <button
                  type="button"
                  onClick={() => sendStamp('rest', '少し休もうね', '🍵')}
                  className="rounded-xl bg-emerald-50 p-3 text-center text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                >
                  <div className="text-2xl">🍵</div>
                  少し休もうね
                </button>
                <button
                  type="button"
                  onClick={() => sendStamp('fight', 'ファイト！', '🔥')}
                  className="rounded-xl bg-rose-50 p-3 text-center text-xs font-bold text-rose-800 hover:bg-rose-100"
                >
                  <div className="text-2xl">🔥</div>
                  ファイト！
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === 'settings' && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-bold text-slate-900">設定</h2>
            <label className="flex items-center justify-between py-2 text-sm">
              <span>漢字のふりがな表示</span>
              <input
                type="checkbox"
                checked={user.furiganaEnabled}
                onChange={(e) => setUser({ ...user, furiganaEnabled: e.target.checked })}
                className="h-5 w-5 accent-indigo-600"
              />
            </label>
            <label className="flex items-center justify-between py-2 text-sm">
              <span>効果音ON / OFF</span>
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => setSettings({ ...settings, soundEnabled: e.target.checked })}
                className="h-5 w-5 accent-indigo-600"
              />
            </label>
            <label className="flex items-center justify-between py-2 text-sm">
              <span>今日は塾がある日（上限 {settings.cramDayMaxMin}分）</span>
              <input
                type="checkbox"
                checked={settings.isCramDayToday}
                onChange={(e) => setSettings({ ...settings, isCramDayToday: e.target.checked })}
                className="h-5 w-5 accent-indigo-600"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  平日の上限（分）
                </label>
                <input
                  type="number"
                  min={30}
                  max={600}
                  step={15}
                  value={settings.weekdayMaxMin}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      weekdayMaxMin: Math.max(30, Number(e.target.value) || 120),
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-500">
                  就寝目安時刻
                </label>
                <input
                  type="time"
                  value={settings.bedtime}
                  onChange={(e) => setSettings({ ...settings, bedtime: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-around px-1 py-2">
          {navItems.map((item) => (
            <button
              type="button"
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-bold transition ${
                activeTab === item.id ? 'text-indigo-600' : 'text-slate-500'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </nav>

      {/* Mini Story Modal */}
      {activeStoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="animate-pop w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <div className="text-6xl">{activeStoryModal.characterEmoji}</div>
            <p className="mt-2 text-xs font-bold text-indigo-600">
              {activeStoryModal.characterName}｜{activeStoryModal.title}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-800">
              {activeStoryModal.bodyText}
            </p>
            <button
              type="button"
              onClick={() => setActiveStoryModal(null)}
              className="mt-5 w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white"
            >
              とじる
            </button>
          </div>
        </div>
      )}

      {/* Hourly Check Modal */}
      {hourlyCheckOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="animate-pop w-full max-w-md rounded-3xl bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2">
              <span className="text-3xl">🤖</span>
              <div>
                <h3 className="font-bold text-slate-900">進捗チェック！</h3>
                <p className="text-xs text-slate-500">予定はここまで進みましたか？</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {todayTasks.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 p-3"
                >
                  <span className="text-xs font-bold text-slate-800">{t.title}</span>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => updateTaskStatus(t.id, 'done')}
                      className="rounded-lg bg-emerald-100 px-2 py-1 text-[11px] font-bold text-emerald-700"
                    >
                      完了
                    </button>
                    <button
                      type="button"
                      onClick={() => updateTaskStatus(t.id, 'doing')}
                      className="rounded-lg bg-amber-100 px-2 py-1 text-[11px] font-bold text-amber-700"
                    >
                      進行中
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setHourlyCheckOpen(false)}
              className="mt-4 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Overload Warning Dialog */}
      {overloadWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="animate-pop w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-xl">
            <div className="text-5xl">🦉</div>
            <h3 className="mt-2 font-bold text-rose-600">ちょっと詰め込みすぎだよ！</h3>
            <p className="mt-2 text-xs text-slate-600">
              この予定を追加すると <strong>{overloadWarning.projectedMin}分</strong> になり、上限（
              {overloadWarning.maxMin}分）をこえてしまいます。残りは明日にしよう！
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => moveTaskToTomorrow(overloadWarning.pendingTask, true)}
                className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-bold text-white"
              >
                明日の予備枠に回す <ChevronRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => setOverloadWarning(null)}
                className="rounded-xl bg-slate-100 py-2 text-xs font-bold text-slate-600"
              >
                キャンセル
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
