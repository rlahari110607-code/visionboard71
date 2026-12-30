export type LanguageCode = 'en' | 'te' | 'hi' | 'ta';
export type ThemeMode = 'light' | 'dark';

export type GoalPriority = 'low' | 'medium' | 'high';
export type GoalStatus = 'not_started' | 'in_progress' | 'completed' | 'on_hold';
export type DisplayGoalStatus = GoalStatus | 'overdue';

export type GoalCategory =
  | 'career'
  | 'health'
  | 'finance'
  | 'travel'
  | 'education'
  | 'relationships'
  | 'creativity'
  | 'mindfulness'
  | 'lifestyle'
  | 'personal';

export type ReminderFrequency = 'once' | 'daily' | 'weekly' | 'custom';
export type NotificationChannel = 'in_app' | 'push';
export type NotificationType = 'reminder' | 'deadline' | 'milestone' | 'achievement' | 'system';

export type BoardElementType = 'text' | 'quote' | 'image' | 'sticker';
export type CanvasTexture = 'none' | 'dots' | 'grid';

export interface NotificationPrefs {
  inApp: boolean;
  push: boolean;
  email: boolean;
  dailyDigestTime: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  avatarUrl: string;
  preferredLanguage: LanguageCode;
  theme: ThemeMode;
  dailyAffirmation: string;
  notificationPrefs: NotificationPrefs;
  createdAt: string;
  updatedAt: string;
}

export interface BoardElementStyle {
  backgroundColor?: string;
  textColor?: string;
  fontSize?: number;
  fontFamily?: 'sans' | 'display' | 'serif' | 'mono';
  fontWeight?: 'normal' | 'semibold' | 'bold';
  textAlign?: 'left' | 'center' | 'right';
  borderRadius?: number;
  rotation?: number;
  opacity?: number;
  shadow?: boolean;
  frame?: 'none' | 'polaroid' | 'bordered' | 'tape';
  accentColor?: string;
}

export interface BoardElement {
  id: string;
  type: BoardElementType;
  content: string;
  subtext?: string;
  assetId?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  style: BoardElementStyle;
}

export interface VisionBoard {
  id: string;
  userId: string;
  title: string;
  description: string;
  templateId: string;
  background: string;
  texture: CanvasTexture;
  coverImage: string;
  isPublic: boolean;
  elements: BoardElement[];
  createdAt: string;
  updatedAt: string;
}

export interface PublicBoardSnapshot {
  id: string;
  ownerUid: string;
  title: string;
  description: string;
  background: string;
  texture: CanvasTexture;
  elements: BoardElement[];
  updatedAt: string;
}

export interface BoardAsset {
  id: string;
  userId: string;
  name: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
  dataUrl: string;
  createdAt: string;
}

export interface Milestone {
  id: string;
  title: string;
  deadline: string;
  isCompleted: boolean;
}

export interface Goal {
  id: string;
  userId: string;
  boardId: string;
  title: string;
  description: string;
  category: GoalCategory;
  imageUrl: string;
  priority: GoalPriority;
  status: GoalStatus;
  progress: number;
  startDate: string;
  deadline: string;
  notes: string;
  milestones: Milestone[];
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  userId: string;
  goalId: string;
  title: string;
  message: string;
  reminderDate: string;
  reminderTime: string;
  frequency: ReminderFrequency;
  notificationType: NotificationChannel;
  isActive: boolean;
  lastTriggeredKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  relatedId: string;
  createdAt: string;
}

export interface QuoteItem {
  id: string;
  userId: string;
  text: string;
  author: string;
  kind: 'quote' | 'affirmation' | 'note' | 'checkin';
  isFavorite: boolean;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  userId: string;
  activityType: string;
  description: string;
  createdAt: string;
}

export interface VisionTemplate {
  id: string;
  titleKey: string;
  descKey: string;
  category: GoalCategory;
  background: string;
  texture: CanvasTexture;
  accentColor: string;
  previewImage?: string;
  coverMotif: 'photo' | 'finance' | 'luxury' | 'selflove' | 'entrepreneur' | 'minimalist' | 'blank';
  elements: Omit<BoardElement, 'id'>[];
}

export const FIELD_LIMITS = {
  fullName: 120,
  email: 200,
  avatarUrl: 600,
  affirmation: 300,
  boardTitle: 120,
  boardDescription: 400,
  maxElements: 60,
  goalTitle: 140,
  goalDescription: 1500,
  goalNotes: 2000,
  maxMilestones: 30,
  reminderTitle: 140,
  reminderMessage: 500,
  quoteText: 600,
  quoteAuthor: 100,
  activityDesc: 300,
  assetDataUrl: 280000,
} as const;

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
