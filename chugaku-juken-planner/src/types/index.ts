export type Subject = 'math' | 'japanese' | 'science' | 'social' | 'other';
export type TaskStatus = 'todo' | 'doing' | 'done' | 'skip';
export type TaskPriority = 'must' | 'later';
export type StoryTrigger = 'notify' | 'done' | 'break' | 'overload';

export interface UserProfile {
  id: string;
  role: 'student' | 'parent';
  name: string;
  grade: 4 | 5 | 6;
  targetSchool: string;
  examDate: string; // YYYY-MM-DD
  furiganaEnabled: boolean;
}

export interface StudySettings {
  weekdayMaxMin: number;
  weekendMaxMin: number;
  cramDayMaxMin: number;
  bedtime: string; // HH:mm
  breakIntervalMin: number;
  soundEnabled: boolean;
  soundVolume: number; // 0 - 1
  notifyIntervalMin: number;
  isCramDayToday: boolean;
}

export interface Task {
  id: string;
  subject: Subject;
  materialName: string;
  title: string;
  estimatedMin: number;
  breakMin: number;
  priority: TaskPriority;
  status: TaskStatus;
  scheduledDate: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  isReviewTask?: boolean;
}

export interface StoryEpisode {
  id: string;
  triggerType: StoryTrigger;
  episodeNumber: number;
  title: string;
  characterName: string;
  characterEmoji: string;
  bodyText: string;
  unlockedAt?: string;
}

export interface MockExam {
  id: string;
  examName: string;
  examDate: string;
  subject: Subject;
  score: number;
  maxScore: number;
  deviation: number;
  rank: string;
}

export interface PastPaper {
  id: string;
  schoolName: string;
  year: number;
  subject: Subject;
  score: number;
  maxScore: number;
  passingScore: number;
  attemptedAt: string;
}

export interface ParentReaction {
  id: string;
  stampType: 'great' | 'cheer' | 'rest' | 'fight';
  label: string;
  emoji: string;
  message: string;
  createdAt: string;
}

export interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  type: 'cram' | 'exam' | 'school';
}
