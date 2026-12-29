import {
  CalendarEvent,
  MockExam,
  ParentReaction,
  PastPaper,
  StoryEpisode,
  StudySettings,
  Subject,
  Task,
  UserProfile,
} from '../types';

export const SUBJECT_META: Record<
  Subject,
  { label: string; furi: string; color: string; bg: string; badge: string }
> = {
  math: {
    label: '算数',
    furi: 'さんすう',
    color: '#2563eb',
    bg: 'bg-blue-50',
    badge: 'bg-blue-100 text-blue-700',
  },
  japanese: {
    label: '国語',
    furi: 'こくご',
    color: '#e11d48',
    bg: 'bg-rose-50',
    badge: 'bg-rose-100 text-rose-700',
  },
  science: {
    label: '理科',
    furi: 'りか',
    color: '#059669',
    bg: 'bg-emerald-50',
    badge: 'bg-emerald-100 text-emerald-700',
  },
  social: {
    label: '社会',
    furi: 'しゃかい',
    color: '#d97706',
    bg: 'bg-amber-50',
    badge: 'bg-amber-100 text-amber-700',
  },
  other: {
    label: 'その他',
    furi: 'そのた',
    color: '#7c3aed',
    bg: 'bg-violet-50',
    badge: 'bg-violet-100 text-violet-700',
  },
};

export const MATERIALS_MASTER = [
  '予習シリーズ 算数 5上',
  '計算ドリル',
  '漢字とことば',
  'コアプラス 理科',
  '白地図トレーニング帳',
  '過去問赤本',
];

export const INITIAL_USER: UserProfile = {
  id: 'u-student-1',
  role: 'student',
  name: 'ゆうた',
  grade: 5,
  targetSchool: '第一志望中学校',
  examDate: '2027-02-01',
  furiganaEnabled: false,
};

export const INITIAL_SETTINGS: StudySettings = {
  weekdayMaxMin: 120,
  weekendMaxMin: 300,
  cramDayMaxMin: 90,
  bedtime: '21:30',
  breakIntervalMin: 10,
  soundEnabled: true,
  soundVolume: 0.7,
  notifyIntervalMin: 60,
  isCramDayToday: false,
};

const today = new Date().toISOString().slice(0, 10);

export const INITIAL_TASKS: Task[] = [
  {
    id: 't-1',
    subject: 'math',
    materialName: '予習シリーズ 算数 5上',
    title: '第3回 割合の文章題',
    estimatedMin: 50,
    breakMin: 10,
    priority: 'must',
    status: 'done',
    scheduledDate: today,
    startTime: '17:00',
    endTime: '17:50',
  },
  {
    id: 't-2',
    subject: 'japanese',
    materialName: '漢字とことば',
    title: '第3回 漢字練習と音読',
    estimatedMin: 40,
    breakMin: 10,
    priority: 'must',
    status: 'todo',
    scheduledDate: today,
    startTime: '18:00',
    endTime: '18:40',
  },
];

export const INITIAL_STORIES: StoryEpisode[] = [
  {
    id: 's-1',
    triggerType: 'done',
    episodeNumber: 1,
    title: 'はじまりのコンパス',
    characterName: 'フクロウ博士',
    characterEmoji: '🦉',
    bodyText: '「見事じゃ！1つ目のタスクをクリアしたな。知識の地図に最初の星が灯ったぞ。」',
    unlockedAt: today,
  },
  {
    id: 's-2',
    triggerType: 'done',
    episodeNumber: 2,
    title: '光るペン先',
    characterName: 'リスぴょん',
    characterEmoji: '🐿️',
    bodyText: '「すごーい！コツコツ進むと、むずかしい問題もだんだん仲良くなれるんだよ！」',
  },
  {
    id: 's-3',
    triggerType: 'notify',
    episodeNumber: 3,
    title: '1時間の合図',
    characterName: 'ロボタン',
    characterEmoji: '🤖',
    bodyText: '「ピピッ！1時間けいか！ここまでどこまで進んだか、いっしょにチェックしよう！」',
  },
  {
    id: 's-4',
    triggerType: 'break',
    episodeNumber: 4,
    title: 'おやつと深呼吸',
    characterName: 'リスぴょん',
    characterEmoji: '🐿️',
    bodyText: '「ひと段落おつかれさま！肩をまわして深呼吸しよう。10分休んだら頭もスッキリするよ！」',
  },
  {
    id: 's-5',
    triggerType: 'overload',
    episodeNumber: 5,
    title: 'あせらない勇気',
    characterName: 'フクロウ博士',
    characterEmoji: '🦉',
    bodyText: '「ちょっと詰め込みすぎだよ！無理をすると続かなくなるから、残りは明日にしよう。」',
  },
];

export const INITIAL_EXAMS: MockExam[] = [
  { id: 'e-1', examName: '第1回 合不合判定', examDate: '2026-09-10', subject: 'math', score: 68, maxScore: 100, deviation: 54, rank: '1250/5000' },
  { id: 'e-2', examName: '第2回 合不合判定', examDate: '2026-10-15', subject: 'math', score: 74, maxScore: 100, deviation: 57, rank: '980/5000' },
  { id: 'e-3', examName: '第3回 合不合判定', examDate: '2026-11-20', subject: 'math', score: 79, maxScore: 100, deviation: 60, rank: '720/5000' },
  { id: 'e-4', examName: '第1回 合不合判定', examDate: '2026-09-10', subject: 'japanese', score: 62, maxScore: 100, deviation: 52, rank: '1600/5000' },
  { id: 'e-5', examName: '第2回 合不合判定', examDate: '2026-10-15', subject: 'japanese', score: 66, maxScore: 100, deviation: 54, rank: '1320/5000' },
  { id: 'e-6', examName: '第3回 合不合判定', examDate: '2026-11-20', subject: 'japanese', score: 70, maxScore: 100, deviation: 56, rank: '1100/5000' },
];

export const INITIAL_PAST_PAPERS: PastPaper[] = [
  {
    id: 'p-1',
    schoolName: '第一志望中学校',
    year: 2025,
    subject: 'math',
    score: 68,
    maxScore: 100,
    passingScore: 65,
    attemptedAt: '2026-12-10',
  },
  {
    id: 'p-2',
    schoolName: '第一志望中学校',
    year: 2024,
    subject: 'japanese',
    score: 61,
    maxScore: 100,
    passingScore: 63,
    attemptedAt: '2026-12-18',
  },
];

export const INITIAL_REACTIONS: ParentReaction[] = [
  {
    id: 'r-1',
    stampType: 'great',
    label: 'よく頑張ったね！',
    emoji: '🌟',
    message: '割合の問題、集中してできたね！',
    createdAt: '17:55',
  },
];

export const INITIAL_EVENTS: CalendarEvent[] = [
  { id: 'ev-1', date: today, title: '塾（算数・理科）', type: 'cram' },
  { id: 'ev-2', date: '2027-01-10', title: '第4回 公開模試', type: 'exam' },
  { id: 'ev-3', date: '2027-02-01', title: '入試本番', type: 'exam' },
];
