import type {
  BoxStyle,
  DoorDecor,
  DoorstepAction,
  GiftBox,
  GiftPayload,
  GiftType,
  HouseStyle,
  InviteInfo,
  LocationInfo,
  MemoryItem,
  OrnamentType,
  PlaceSearchResult,
  RealtimeEvent,
  Resident,
  Town,
  TownSnapshot,
  TreeMessage,
  VisitLog,
} from '../types/town';

const TOKEN_STORAGE_KEY = 'christmas_town_resident_token';
const ADMIN_TOKEN_STORAGE_KEY = 'christmas_town_admin_token';

export function getStoredToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token: string) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getStoredAdminToken(): string {
  try {
    return localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredAdminToken(token: string) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const adminToken = getStoredAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers['x-resident-token'] = token;
  if (adminToken) headers['x-admin-token'] = adminToken;

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export const townApi = {
  getTown: () => apiFetch<TownSnapshot>('/api/town'),

  getMe: () => apiFetch<{ resident: Resident | null }>('/api/me'),

  recoverByPin: (nickname: string, pin: string) =>
    apiFetch<{ resident: Resident; authToken: string }>('/api/auth/recover', {
      method: 'POST',
      body: JSON.stringify({ nickname, pin }),
    }),

  resolveLocationByIp: () =>
    apiFetch<{ location: LocationInfo }>('/api/location/resolve', {
      method: 'POST',
      body: JSON.stringify({ mode: 'ip' }),
    }),

  resolveLocationByCoords: (lat: number, lng: number) =>
    apiFetch<{ location: LocationInfo }>('/api/location/resolve', {
      method: 'POST',
      body: JSON.stringify({ mode: 'browser', lat, lng }),
    }),

  searchPlaces: (q: string) =>
    apiFetch<{ results: PlaceSearchResult[] }>(
      `/api/location/search?q=${encodeURIComponent(q)}`
    ),

  getInvite: (token: string) => apiFetch<InviteInfo>(`/api/invites/${encodeURIComponent(token)}`),

  createInvite: (customNote: string) =>
    apiFetch<{ invite: InviteInfo }>('/api/invites', {
      method: 'POST',
      body: JSON.stringify({ customNote }),
    }),

  uploadDataUrl: (dataUrl: string) =>
    apiFetch<{ url: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ dataUrl }),
    }),

  createResident: (payload: {
    nickname: string;
    realName: string;
    houseStyle: HouseStyle;
    ringIndex: number;
    slotIndex: number;
    frontDecor: DoorDecor;
    photoUrl?: string | null;
    photoCaption?: string;
    bioMessage: string;
    posterQuote?: string;
    location: LocationInfo;
    recoveryPin?: string;
    inviteToken?: string;
    showVisitors?: boolean;
  }) =>
    apiFetch<{ resident: Resident; authToken: string }>('/api/residents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateMe: (payload: {
    nickname?: string;
    realName?: string;
    houseStyle?: HouseStyle;
    frontDecor?: DoorDecor;
    photoUrl?: string | null;
    photoCaption?: string;
    bioMessage?: string;
    posterQuote?: string;
    showVisitors?: boolean;
  }) =>
    apiFetch<{ resident: Resident }>('/api/residents/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  markMailboxRead: () =>
    apiFetch<{ resident: Resident }>('/api/residents/me/mailbox/read', {
      method: 'POST',
    }),

  logVisit: (payload: {
    houseResidentId: string;
    visitorName?: string;
    visitorCity?: string;
    doorstepAction?: DoorstepAction;
    doorstepNote?: string;
    footprintCoords?: Array<{ x: number; z: number; angle: number; isLeft: boolean }>;
  }) =>
    apiFetch<{ visit: VisitLog | null; resident: Resident }>('/api/visits', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createTreeMessage: (payload: {
    authorName?: string;
    ornamentType: OrnamentType;
    memoryTag: string;
    content: string;
    imageUrl?: string | null;
    unlockAt?: string | null;
  }) =>
    apiFetch<{ message: TreeMessage }>('/api/tree/messages', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reactTreeMessage: (id: string, stickerId: string) =>
    apiFetch<{ message: TreeMessage }>(`/api/tree/messages/${encodeURIComponent(id)}/react`, {
      method: 'POST',
      body: JSON.stringify({ stickerId }),
    }),

  createGift: (payload: {
    senderName?: string;
    recipientId: string | null;
    isAnonymous: boolean;
    secretHint?: string;
    boxStyle: BoxStyle;
    giftType: GiftType;
    payload: GiftPayload;
  }) =>
    apiFetch<{ gift: GiftBox }>('/api/gifts', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  openGift: (id: string, guestName?: string) =>
    apiFetch<{ gift: GiftBox }>(`/api/gifts/${encodeURIComponent(id)}/open`, {
      method: 'POST',
      body: JSON.stringify({ guestName }),
    }),

  guessGiftSender: (id: string, guessedResidentId: string) =>
    apiFetch<{ gift: GiftBox; correct: boolean; revealedSenderName: string; secretHint: string | null }>(
      `/api/gifts/${encodeURIComponent(id)}/guess`,
      {
        method: 'POST',
        body: JSON.stringify({ guessedResidentId }),
      }
    ),

  drawGiftPool: () =>
    apiFetch<{
      drawnCount: number;
      drawnAt: string;
      assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }>;
    }>('/api/gifts/pool/draw', { method: 'POST' }),

  resetGiftPool: () =>
    apiFetch<{ town: { giftPoolDrawnAt: string | null; giftPoolRound: number } }>('/api/gifts/pool/reset', {
      method: 'POST',
    }),

  createMemory: (payload: {
    authorName?: string;
    memoryDate: string;
    title: string;
    story: string;
    imageUrl?: string | null;
    locationName?: string | null;
    locationCity?: string | null;
    locationLat?: number | null;
    locationLng?: number | null;
  }) =>
    apiFetch<{ memory: MemoryItem }>('/api/memories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Mayor independent admin API
  getAdminStatus: () => apiFetch<{ isAdmin: boolean }>('/api/admin/status'),

  adminLogin: (password: string) =>
    apiFetch<{ ok: boolean; adminToken: string }>('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  adminLogout: () => apiFetch<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),

  adminUpdateTown: (payload: {
    name?: string;
    announcement?: string;
    registrationLocked?: boolean;
  }) =>
    apiFetch<{ town: Town }>('/api/admin/town', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  adminCelebrate: (message?: string) =>
    apiFetch<{ ok: boolean }>('/api/admin/celebrate', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }),

  adminResetInvite: (customNote?: string) =>
    apiFetch<{ invite: InviteInfo }>('/api/admin/invites/reset', {
      method: 'POST',
      body: JSON.stringify({ customNote }),
    }),

  adminDeleteResident: (id: string) =>
    apiFetch<{ deleted: Resident }>(`/api/admin/residents/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminResetResidentPin: (id: string, pin: string) =>
    apiFetch<{ resident: Resident }>(`/api/admin/residents/${encodeURIComponent(id)}/reset-pin`, {
      method: 'POST',
      body: JSON.stringify({ pin }),
    }),

  adminMoveResident: (id: string, ringIndex: number, slotIndex: number) =>
    apiFetch<{ resident: Resident }>(`/api/admin/residents/${encodeURIComponent(id)}/move`, {
      method: 'POST',
      body: JSON.stringify({ ringIndex, slotIndex }),
    }),

  adminDeleteMessage: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/messages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminDeleteMemory: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/memories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminDeleteGift: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/admin/gifts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  adminExportBackup: () => apiFetch<Record<string, unknown>>('/api/admin/backup'),
};

export function subscribeTownEvents(onEvent: (ev: RealtimeEvent) => void): () => void {
  let closed = false;
  let es: EventSource | null = null;
  let retryTimer: number | null = null;

  const connect = () => {
    if (closed) return;
    es = new EventSource('/api/events');
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data) as RealtimeEvent;
        onEvent(parsed);
      } catch {
        // ignore malformed heartbeat
      }
    };
    es.onerror = () => {
      es?.close();
      es = null;
      if (!closed) {
        retryTimer = window.setTimeout(connect, 4000);
      }
    };
  };

  connect();
  return () => {
    closed = true;
    if (retryTimer) window.clearTimeout(retryTimer);
    es?.close();
  };
}

export function requestBrowserCoords(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('当前浏览器不支持地理定位'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(new Error('你拒绝了定位权限，可以继续使用 IP 所在城市或手动选择'));
        } else {
          reject(new Error('获取定位超时，请重试或直接选择所在城市'));
        }
      },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 60000 }
    );
  });
}

export async function compressImageFile(file: File, maxDim = 960, quality = 0.82): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('解析图片失败'));
    el.src = dataUrl;
  });

  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width);
      width = maxDim;
    } else {
      width = Math.round((width * maxDim) / height);
      height = maxDim;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('读取音频失败'));
    reader.readAsDataURL(blob);
  });
}
