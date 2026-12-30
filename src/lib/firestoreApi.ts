import {
  FIELD_LIMITS,
  type ActivityItem,
  type AppNotification,
  type BoardAsset,
  type BoardElement,
  type Goal,
  type LanguageCode,
  type PublicBoardSnapshot,
  type QuoteItem,
  type Reminder,
  type ThemeMode,
  type UserProfile,
  type VisionBoard,
} from '../types/models.ts';

const WORKSPACE_ID_KEY = 'dreavique_workspace_id';
const KEY_PREFIX = 'dreavique_ws_';
const IDB_NAME = 'dreavique_assets_db';
const IDB_STORE = 'assets';
const IDB_VERSION = 1;

const memoryStore = new Map<string, string>();
const assetMemory = new Map<string, BoardAsset>();

function uid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 20);
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

export function createId(prefix = ''): string {
  const raw = uid();
  return prefix ? `${prefix}_${raw}` : raw;
}

export function clampStr(value: string | undefined | null, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

export function isSafeMediaUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/images/')) return true;
  if (url.startsWith('data:image/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function getOrCreateWorkspaceId(): string {
  try {
    const existing = window.localStorage.getItem(WORKSPACE_ID_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
    const created = createId('ws');
    window.localStorage.setItem(WORKSPACE_ID_KEY, created);
    return created;
  } catch {
    const fallback = memoryStore.get(WORKSPACE_ID_KEY) || createId('ws');
    memoryStore.set(WORKSPACE_ID_KEY, fallback);
    return fallback;
  }
}

function storageKey(userId: string, collectionName: string): string {
  return `${KEY_PREFIX}${userId}_${collectionName}`;
}

function readJson<T>(userId: string, collectionName: string, fallback: T): T {
  const key = storageKey(userId, collectionName);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    const mem = memoryStore.get(key);
    if (!mem) return fallback;
    try {
      return JSON.parse(mem) as T;
    } catch {
      return fallback;
    }
  }
}

function writeJson<T>(userId: string, collectionName: string, value: T): void {
  const key = storageKey(userId, collectionName);
  const serialized = JSON.stringify(value);
  memoryStore.set(key, serialized);
  try {
    window.localStorage.setItem(key, serialized);
  } catch {
    throw new Error('Browser storage quota reached. Export a backup and remove unused items.');
  }
}

// ---------- IndexedDB helper for uploaded compressed images ----------
function openAssetsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPutAsset(asset: BoardAsset): Promise<void> {
  assetMemory.set(asset.id, asset);
  const db = await openAssetsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(asset);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbListAssets(userId: string): Promise<BoardAsset[]> {
  const db = await openAssetsDb();
  if (!db) {
    return Array.from(assetMemory.values()).filter((a) => a.userId === userId);
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).getAll();
      req.onsuccess = () => {
        const list = (req.result as BoardAsset[] | undefined) ?? [];
        const filtered = list.filter((a) => a.userId === userId);
        for (const a of filtered) assetMemory.set(a.id, a);
        resolve(filtered);
      };
      req.onerror = () => {
        resolve(Array.from(assetMemory.values()).filter((a) => a.userId === userId));
      };
    } catch {
      resolve(Array.from(assetMemory.values()).filter((a) => a.userId === userId));
    }
  });
}

async function idbClearUserAssets(userId: string): Promise<void> {
  const current = await idbListAssets(userId);
  for (const item of current) assetMemory.delete(item.id);
  const db = await openAssetsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      for (const item of current) store.delete(item.id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export function sanitizeElements(elements: BoardElement[]): BoardElement[] {
  return elements.slice(0, FIELD_LIMITS.maxElements).map((el, index) => {
    const cleanStyle = Object.fromEntries(
      Object.entries(el.style ?? {}).filter(([, value]) => value !== undefined),
    ) as BoardElement['style'];
    const base: BoardElement = {
      id: el.id || createId('el'),
      type: el.type,
      content:
        el.type === 'image'
          ? (el.assetId ? '' : isSafeMediaUrl(el.content) ? el.content.slice(0, 600) : '')
          : String(el.content ?? '').slice(0, 800),
      x: Number.isFinite(el.x) ? Math.round(el.x) : 40,
      y: Number.isFinite(el.y) ? Math.round(el.y) : 40,
      width: Number.isFinite(el.width) ? Math.max(48, Math.min(920, Math.round(el.width))) : 220,
      height: Number.isFinite(el.height) ? Math.max(40, Math.min(680, Math.round(el.height))) : 120,
      zIndex: Number.isFinite(el.zIndex) ? Math.round(el.zIndex) : index + 1,
      style: cleanStyle,
    };
    if (el.subtext) {
      base.subtext = String(el.subtext).slice(0, 180);
    }
    if (el.assetId) {
      base.assetId = String(el.assetId).slice(0, 80);
    }
    return base;
  });
}

// ---------- Profile ----------
export async function fetchOrCreateProfile(params: {
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  defaultLang: LanguageCode;
  defaultTheme: ThemeMode;
}): Promise<UserProfile> {
  const existing = readJson<UserProfile | null>(params.uid, 'profile', null);
  if (existing) return existing;
  const now = new Date().toISOString();
  const profile: UserProfile = {
    uid: params.uid,
    fullName: clampStr(params.fullName || 'Dreamer', FIELD_LIMITS.fullName),
    email: '',
    avatarUrl: '',
    preferredLanguage: params.defaultLang,
    theme: params.defaultTheme,
    dailyAffirmation: 'I am building a calm, meaningful, and purposeful life step by step.',
    notificationPrefs: {
      inApp: true,
      push: false,
      email: false,
      dailyDigestTime: '09:00',
    },
    createdAt: now,
    updatedAt: now,
  };
  writeJson(params.uid, 'profile', profile);
  return profile;
}

export async function updateProfileDoc(userId: string, patch: Partial<UserProfile>): Promise<void> {
  const current =
    readJson<UserProfile | null>(userId, 'profile', null) ??
    (await fetchOrCreateProfile({
      uid: userId,
      email: '',
      fullName: 'Dreamer',
      avatarUrl: '',
      defaultLang: 'en',
      defaultTheme: 'light',
    }));
  const updated: UserProfile = {
    ...current,
    ...(patch.fullName !== undefined ? { fullName: clampStr(patch.fullName, FIELD_LIMITS.fullName) } : {}),
    ...(patch.preferredLanguage !== undefined ? { preferredLanguage: patch.preferredLanguage } : {}),
    ...(patch.theme !== undefined ? { theme: patch.theme } : {}),
    ...(patch.dailyAffirmation !== undefined
      ? { dailyAffirmation: clampStr(patch.dailyAffirmation, FIELD_LIMITS.affirmation) }
      : {}),
    ...(patch.notificationPrefs !== undefined ? { notificationPrefs: patch.notificationPrefs } : {}),
    updatedAt: new Date().toISOString(),
  };
  writeJson(userId, 'profile', updated);
}

// ---------- Activity Log ----------
export async function logActivity(userId: string, activityType: string, description: string): Promise<void> {
  try {
    const items = readJson<ActivityItem[]>(userId, 'activities', []);
    const item: ActivityItem = {
      id: createId('act'),
      userId,
      activityType: clampStr(activityType, 60),
      description: clampStr(description, FIELD_LIMITS.activityDesc),
      createdAt: new Date().toISOString(),
    };
    writeJson(userId, 'activities', [item, ...items].slice(0, 40));
  } catch {
    // Non-blocking activity log
  }
}

export async function listActivities(userId: string): Promise<ActivityItem[]> {
  return readJson<ActivityItem[]>(userId, 'activities', [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 20);
}

// ---------- Vision Boards ----------
export async function listBoards(userId: string): Promise<VisionBoard[]> {
  return readJson<VisionBoard[]>(userId, 'boards', [])
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 200);
}

export async function getBoard(userId: string, boardId: string): Promise<VisionBoard | null> {
  const boards = readJson<VisionBoard[]>(userId, 'boards', []);
  return boards.find((b) => b.id === boardId) ?? null;
}

export async function createBoard(
  userId: string,
  input: Omit<VisionBoard, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<VisionBoard> {
  const id = createId('brd');
  const now = new Date().toISOString();
  const board: VisionBoard = {
    id,
    userId,
    title: clampStr(input.title || 'Untitled Board', FIELD_LIMITS.boardTitle),
    description: clampStr(input.description, FIELD_LIMITS.boardDescription),
    templateId: clampStr(input.templateId || 'blank', 80),
    background: clampStr(input.background || '#FFF9F0', 120),
    texture: input.texture ?? 'dots',
    coverImage: isSafeMediaUrl(input.coverImage) ? clampStr(input.coverImage, 500) : '',
    isPublic: false,
    elements: sanitizeElements(input.elements),
    createdAt: now,
    updatedAt: now,
  };
  const boards = readJson<VisionBoard[]>(userId, 'boards', []);
  writeJson(userId, 'boards', [board, ...boards]);
  await logActivity(userId, 'board_created', `Created vision board "${board.title}"`);
  return board;
}

export async function saveBoard(userId: string, boardId: string, patch: Partial<VisionBoard>): Promise<void> {
  const boards = readJson<VisionBoard[]>(userId, 'boards', []);
  const now = new Date().toISOString();
  const next = boards.map((b) => {
    if (b.id !== boardId) return b;
    return {
      ...b,
      ...(patch.title !== undefined ? { title: clampStr(patch.title || 'Untitled Board', FIELD_LIMITS.boardTitle) } : {}),
      ...(patch.description !== undefined ? { description: clampStr(patch.description, FIELD_LIMITS.boardDescription) } : {}),
      ...(patch.background !== undefined ? { background: clampStr(patch.background, 120) } : {}),
      ...(patch.texture !== undefined ? { texture: patch.texture } : {}),
      ...(patch.coverImage !== undefined
        ? { coverImage: isSafeMediaUrl(patch.coverImage) ? clampStr(patch.coverImage, 500) : '' }
        : {}),
      ...(patch.isPublic !== undefined ? { isPublic: Boolean(patch.isPublic) } : {}),
      ...(patch.elements !== undefined ? { elements: sanitizeElements(patch.elements) } : {}),
      updatedAt: now,
    };
  });
  writeJson(userId, 'boards', next);
}

export async function deleteBoardDoc(userId: string, boardId: string): Promise<void> {
  const boards = readJson<VisionBoard[]>(userId, 'boards', []);
  writeJson(userId, 'boards', boards.filter((b) => b.id !== boardId));
  const pubs = readJson<Record<string, PublicBoardSnapshot>>(userId, 'publicBoards', {});
  if (pubs[boardId]) {
    delete pubs[boardId];
    writeJson(userId, 'publicBoards', pubs);
  }
  await logActivity(userId, 'board_deleted', 'Deleted a vision board');
}

export async function syncPublicBoard(
  userId: string,
  board: VisionBoard,
  makePublic: boolean,
  _resolvedAssets?: Record<string, string>,
): Promise<void> {
  const pubs = readJson<Record<string, PublicBoardSnapshot>>(userId, 'publicBoards', {});
  if (!makePublic) {
    delete pubs[board.id];
    writeJson(userId, 'publicBoards', pubs);
    await saveBoard(userId, board.id, { isPublic: false });
    return;
  }
  const publicElements = sanitizeElements(board.elements).map((el) => {
    if (el.type === 'image' && el.assetId) {
      const rest = { ...el };
      delete rest.assetId;
      rest.content = '';
      return rest;
    }
    return el;
  });
  pubs[board.id] = {
    id: board.id,
    ownerUid: userId,
    title: clampStr(board.title, FIELD_LIMITS.boardTitle),
    description: clampStr(board.description, FIELD_LIMITS.boardDescription),
    background: clampStr(board.background, 120),
    texture: board.texture ?? 'dots',
    elements: publicElements,
    updatedAt: new Date().toISOString(),
  };
  writeJson(userId, 'publicBoards', pubs);
  await saveBoard(userId, board.id, { isPublic: true });
  await logActivity(userId, 'board_shared', `Enabled share preview for "${board.title}"`);
}

export async function getPublicBoard(boardId: string): Promise<PublicBoardSnapshot | null> {
  const wsId = getOrCreateWorkspaceId();
  const pubs = readJson<Record<string, PublicBoardSnapshot>>(wsId, 'publicBoards', {});
  if (pubs[boardId]) return pubs[boardId];
  const board = await getBoard(wsId, boardId);
  if (board && board.isPublic) {
    return {
      id: board.id,
      ownerUid: board.userId,
      title: board.title,
      description: board.description,
      background: board.background,
      texture: board.texture,
      elements: board.elements,
      updatedAt: board.updatedAt,
    };
  }
  return null;
}

// ---------- Uploaded Compressed Image Assets (IndexedDB) ----------
export async function compressImageFile(
  file: File,
): Promise<{ mimeType: 'image/jpeg' | 'image/webp'; dataUrl: string; name: string }> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please upload a JPG, PNG, or WebP image.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Image must be smaller than 10 MB.');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const maxDim = 900;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        resolve({
          mimeType: 'image/jpeg',
          dataUrl,
          name: clampStr(file.name.replace(/\.[^.]+$/, ''), 100) || 'Uploaded Image',
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadBoardAsset(userId: string, file: File): Promise<BoardAsset> {
  const compressed = await compressImageFile(file);
  const asset: BoardAsset = {
    id: createId('img'),
    userId,
    name: compressed.name,
    mimeType: compressed.mimeType,
    dataUrl: compressed.dataUrl,
    createdAt: new Date().toISOString(),
  };
  await idbPutAsset(asset);
  return asset;
}

export async function listBoardAssets(userId: string): Promise<BoardAsset[]> {
  return idbListAssets(userId);
}

// ---------- Goals ----------
export async function listGoals(userId: string): Promise<Goal[]> {
  return readJson<Goal[]>(userId, 'goals', [])
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
    .slice(0, 300);
}

export async function createGoal(
  userId: string,
  input: Omit<Goal, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<Goal> {
  const now = new Date().toISOString();
  const goal: Goal = {
    id: createId('goal'),
    userId,
    boardId: clampStr(input.boardId, 128),
    title: clampStr(input.title, FIELD_LIMITS.goalTitle),
    description: clampStr(input.description, FIELD_LIMITS.goalDescription),
    category: input.category,
    imageUrl: isSafeMediaUrl(input.imageUrl) ? clampStr(input.imageUrl, 600) : '',
    priority: input.priority,
    status: input.status,
    progress: Math.max(0, Math.min(100, Math.round(input.progress))),
    startDate: input.startDate,
    deadline: input.deadline,
    notes: clampStr(input.notes, FIELD_LIMITS.goalNotes),
    milestones: (input.milestones ?? []).slice(0, FIELD_LIMITS.maxMilestones).map((m) => ({
      id: m.id || createId('ms'),
      title: clampStr(m.title, 120),
      deadline: m.deadline || input.deadline,
      isCompleted: Boolean(m.isCompleted),
    })),
    createdAt: now,
    updatedAt: now,
  };
  const goals = readJson<Goal[]>(userId, 'goals', []);
  writeJson(userId, 'goals', [goal, ...goals]);
  await logActivity(userId, 'goal_created', `Added goal "${goal.title}"`);
  return goal;
}

export async function updateGoalDoc(userId: string, goalId: string, patch: Partial<Goal>): Promise<void> {
  const goals = readJson<Goal[]>(userId, 'goals', []);
  const now = new Date().toISOString();
  const next = goals.map((g) => {
    if (g.id !== goalId) return g;
    return {
      ...g,
      ...(patch.boardId !== undefined ? { boardId: clampStr(patch.boardId, 128) } : {}),
      ...(patch.title !== undefined ? { title: clampStr(patch.title, FIELD_LIMITS.goalTitle) } : {}),
      ...(patch.description !== undefined ? { description: clampStr(patch.description, FIELD_LIMITS.goalDescription) } : {}),
      ...(patch.category !== undefined ? { category: patch.category } : {}),
      ...(patch.imageUrl !== undefined
        ? { imageUrl: isSafeMediaUrl(patch.imageUrl) ? clampStr(patch.imageUrl, 600) : '' }
        : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.progress !== undefined ? { progress: Math.max(0, Math.min(100, Math.round(patch.progress))) } : {}),
      ...(patch.startDate !== undefined ? { startDate: patch.startDate } : {}),
      ...(patch.deadline !== undefined ? { deadline: patch.deadline } : {}),
      ...(patch.notes !== undefined ? { notes: clampStr(patch.notes, FIELD_LIMITS.goalNotes) } : {}),
      ...(patch.milestones !== undefined
        ? {
            milestones: patch.milestones.slice(0, FIELD_LIMITS.maxMilestones).map((m) => ({
              id: m.id || createId('ms'),
              title: clampStr(m.title, 120),
              deadline: m.deadline,
              isCompleted: Boolean(m.isCompleted),
            })),
          }
        : {}),
      updatedAt: now,
    };
  });
  writeJson(userId, 'goals', next);
  if (patch.status === 'completed') {
    await logActivity(userId, 'goal_completed', `Completed goal "${patch.title ?? ''}"`);
  }
}

export async function deleteGoalDoc(userId: string, goalId: string): Promise<void> {
  const goals = readJson<Goal[]>(userId, 'goals', []);
  writeJson(userId, 'goals', goals.filter((g) => g.id !== goalId));
  await logActivity(userId, 'goal_deleted', 'Removed a goal');
}

// ---------- Reminders ----------
export async function listReminders(userId: string): Promise<Reminder[]> {
  return readJson<Reminder[]>(userId, 'reminders', [])
    .map((r) => ({
      ...r,
      notificationType: (r.notificationType === 'push' ? 'push' : 'in_app') as Reminder['notificationType'],
    }))
    .sort((a, b) =>
      `${a.reminderDate} ${a.reminderTime}`.localeCompare(`${b.reminderDate} ${b.reminderTime}`),
    );
}

export async function createReminder(
  userId: string,
  input: Omit<Reminder, 'id' | 'userId' | 'lastTriggeredKey' | 'createdAt' | 'updatedAt'>,
): Promise<Reminder> {
  const now = new Date().toISOString();
  const rem: Reminder = {
    id: createId('rem'),
    userId,
    goalId: clampStr(input.goalId, 128),
    title: clampStr(input.title, FIELD_LIMITS.reminderTitle),
    message: clampStr(input.message, FIELD_LIMITS.reminderMessage),
    reminderDate: input.reminderDate,
    reminderTime: input.reminderTime,
    frequency: input.frequency,
    notificationType: input.notificationType,
    isActive: Boolean(input.isActive),
    lastTriggeredKey: '',
    createdAt: now,
    updatedAt: now,
  };
  const list = readJson<Reminder[]>(userId, 'reminders', []);
  writeJson(userId, 'reminders', [rem, ...list]);
  await logActivity(userId, 'reminder_created', `Scheduled reminder "${rem.title}"`);
  return rem;
}

export async function updateReminderDoc(userId: string, remId: string, patch: Partial<Reminder>): Promise<void> {
  const list = readJson<Reminder[]>(userId, 'reminders', []);
  const now = new Date().toISOString();
  writeJson(
    userId,
    'reminders',
    list.map((r) => (r.id === remId ? { ...r, ...patch, updatedAt: now } : r)),
  );
}

export async function deleteReminderDoc(userId: string, remId: string): Promise<void> {
  const list = readJson<Reminder[]>(userId, 'reminders', []);
  writeJson(userId, 'reminders', list.filter((r) => r.id !== remId));
}

// ---------- Notifications ----------
export async function listNotifications(userId: string): Promise<AppNotification[]> {
  return readJson<AppNotification[]>(userId, 'notifications', [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);
}

export async function createNotification(
  userId: string,
  input: Omit<AppNotification, 'id' | 'userId' | 'createdAt'>,
): Promise<AppNotification> {
  const item: AppNotification = {
    id: createId('ntf'),
    userId,
    title: clampStr(input.title, 140),
    message: clampStr(input.message, 500),
    type: input.type,
    isRead: Boolean(input.isRead),
    relatedId: clampStr(input.relatedId, 128),
    createdAt: new Date().toISOString(),
  };
  const list = readJson<AppNotification[]>(userId, 'notifications', []);
  writeJson(userId, 'notifications', [item, ...list].slice(0, 100));
  return item;
}

export async function markNotificationRead(userId: string, notifId: string): Promise<void> {
  const list = readJson<AppNotification[]>(userId, 'notifications', []);
  writeJson(
    userId,
    'notifications',
    list.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)),
  );
}

export async function deleteNotificationDoc(userId: string, notifId: string): Promise<void> {
  const list = readJson<AppNotification[]>(userId, 'notifications', []);
  writeJson(userId, 'notifications', list.filter((n) => n.id !== notifId));
}

// ---------- Quotes & Check-ins ----------
export async function listQuotes(userId: string): Promise<QuoteItem[]> {
  return readJson<QuoteItem[]>(userId, 'quotes', [])
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 150);
}

export async function createQuote(
  userId: string,
  input: Omit<QuoteItem, 'id' | 'userId' | 'createdAt'>,
): Promise<QuoteItem> {
  const item: QuoteItem = {
    id: createId('qt'),
    userId,
    text: clampStr(input.text, FIELD_LIMITS.quoteText),
    author: clampStr(input.author, FIELD_LIMITS.quoteAuthor),
    kind: input.kind,
    isFavorite: Boolean(input.isFavorite),
    createdAt: new Date().toISOString(),
  };
  const list = readJson<QuoteItem[]>(userId, 'quotes', []);
  writeJson(userId, 'quotes', [item, ...list]);
  return item;
}

export async function toggleQuoteFavorite(userId: string, quoteId: string, isFavorite: boolean): Promise<void> {
  const list = readJson<QuoteItem[]>(userId, 'quotes', []);
  writeJson(
    userId,
    'quotes',
    list.map((q) => (q.id === quoteId ? { ...q, isFavorite } : q)),
  );
}

export async function deleteQuoteDoc(userId: string, quoteId: string): Promise<void> {
  const list = readJson<QuoteItem[]>(userId, 'quotes', []);
  writeJson(userId, 'quotes', list.filter((q) => q.id !== quoteId));
}

// ---------- Workspace Backup Export / Import / Reset ----------
export interface WorkspaceBackup {
  app: 'DREAVIQUE';
  version: 1;
  exportedAt: string;
  profile: UserProfile | null;
  boards: VisionBoard[];
  assets: BoardAsset[];
  goals: Goal[];
  reminders: Reminder[];
  notifications: AppNotification[];
  quotes: QuoteItem[];
  activities: ActivityItem[];
}

export async function exportWorkspaceBackup(userId: string): Promise<WorkspaceBackup> {
  const [profile, boards, assets, goals, reminders, notifications, quotes, activities] =
    await Promise.all([
      Promise.resolve(readJson<UserProfile | null>(userId, 'profile', null)),
      listBoards(userId),
      idbListAssets(userId),
      listGoals(userId),
      listReminders(userId),
      listNotifications(userId),
      listQuotes(userId),
      listActivities(userId),
    ]);
  return {
    app: 'DREAVIQUE',
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    boards,
    assets,
    goals,
    reminders,
    notifications,
    quotes,
    activities,
  };
}

export async function importWorkspaceBackup(userId: string, rawJson: string): Promise<{ boards: number; goals: number }> {
  const parsed = JSON.parse(rawJson) as Partial<WorkspaceBackup>;
  if (parsed.app !== 'DREAVIQUE' || !Array.isArray(parsed.boards) || !Array.isArray(parsed.goals)) {
    throw new Error('Invalid DREAVIQUE backup file.');
  }
  if (parsed.profile) {
    writeJson(userId, 'profile', { ...parsed.profile, uid: userId, updatedAt: new Date().toISOString() });
  }
  writeJson(
    userId,
    'boards',
    parsed.boards.map((b) => ({ ...b, userId, elements: sanitizeElements(b.elements ?? []) })),
  );
  writeJson(userId, 'goals', parsed.goals.map((g) => ({ ...g, userId })));
  if (Array.isArray(parsed.reminders)) {
    writeJson(userId, 'reminders', parsed.reminders.map((r) => ({ ...r, userId })));
  }
  if (Array.isArray(parsed.notifications)) {
    writeJson(userId, 'notifications', parsed.notifications.map((n) => ({ ...n, userId })));
  }
  if (Array.isArray(parsed.quotes)) {
    writeJson(userId, 'quotes', parsed.quotes.map((q) => ({ ...q, userId })));
  }
  if (Array.isArray(parsed.activities)) {
    writeJson(userId, 'activities', parsed.activities.map((a) => ({ ...a, userId })));
  }
  if (Array.isArray(parsed.assets)) {
    for (const asset of parsed.assets) {
      if (asset && asset.id && typeof asset.dataUrl === 'string' && asset.dataUrl.startsWith('data:image/')) {
        await idbPutAsset({ ...asset, userId });
      }
    }
  }
  return { boards: parsed.boards.length, goals: parsed.goals.length };
}

export async function resetWorkspaceData(userId: string): Promise<void> {
  const collections = ['boards', 'goals', 'reminders', 'notifications', 'quotes', 'activities', 'publicBoards'];
  for (const name of collections) {
    const key = storageKey(userId, name);
    memoryStore.delete(key);
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
  await idbClearUserAssets(userId);
}
