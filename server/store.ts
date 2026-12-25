import crypto from 'node:crypto';
import type {
  BoxStyle,
  CourtyardDecor,
  DoorDecor,
  DoorstepAction,
  FootprintCoord,
  GiftBox,
  GiftPayload,
  GiftType,
  HouseStyle,
  InviteInfo,
  LocationInfo,
  MemoryItem,
  OrnamentType,
  Resident,
  Town,
  TreeMessage,
  VisitLog,
} from '../src/types/town.js';

export function hashSecret(value: string): string {
  return crypto.createHash('sha256').update(`christmas-town:${value}`).digest('hex');
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

export function generateInviteToken(): string {
  return crypto.randomBytes(6).toString('base64url');
}

export interface CreateResidentInput {
  nickname: string;
  realName: string;
  avatarUrl?: string | null;
  inviterId?: string | null;
  inviterName?: string | null;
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
}

export interface UpdateResidentInput {
  nickname?: string;
  realName?: string;
  avatarUrl?: string | null;
  houseStyle?: HouseStyle;
  frontDecor?: DoorDecor;
  photoUrl?: string | null;
  photoCaption?: string;
  bioMessage?: string;
  posterQuote?: string;
  showVisitors?: boolean;
}

export interface CreateInviteInput {
  inviterResidentId: string | null;
  inviterName: string;
  customNote: string;
  maxUses?: number;
}

export interface LogVisitInput {
  houseResidentId: string;
  visitorResidentId: string | null;
  visitorName: string;
  visitorAvatar: string | null;
  visitorCity: string | null;
  doorstepAction?: DoorstepAction | null;
  doorstepNote?: string | null;
}

export interface CreateMessageInput {
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  ornamentType: OrnamentType;
  memoryTag: string;
  content: string;
  imageUrl?: string | null;
  unlockAt?: string | null;
}

export interface CreateGiftInput {
  senderId: string | null;
  senderName: string;
  recipientId: string | null;
  recipientName: string | null;
  isAnonymous: boolean;
  secretHint?: string | null;
  boxStyle: BoxStyle;
  giftType: GiftType;
  payload: GiftPayload;
}

export interface CreateMemoryInput {
  authorId: string | null;
  authorName: string;
  memoryDate: string;
  title: string;
  story: string;
  imageUrl?: string | null;
  locationName?: string | null;
  locationCity?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
}

export interface UpdateTownSettingsInput {
  name?: string;
  announcement?: string | null;
  registrationLocked?: boolean;
}

export interface TownStore {
  readonly mode: 'local' | 'supabase';
  init(): Promise<void>;
  getTown(): Promise<Town>;
  getMasterInviteToken(): Promise<string>;
  listResidents(): Promise<Resident[]>;
  getResidentById(id: string): Promise<Resident | null>;
  getResidentByAuthToken(token: string): Promise<Resident | null>;
  recoverResidentByPin(nickname: string, pin: string): Promise<{ resident: Resident; authToken: string } | null>;
  createResident(input: CreateResidentInput): Promise<{ resident: Resident; authToken: string }>;
  updateResident(id: string, input: UpdateResidentInput): Promise<Resident>;
  addCourtyardDecor(residentId: string, decor: { type: CourtyardDecor; fromName: string; giftId: string }): Promise<Resident | null>;
  applyDoorstepEffect(
    residentId: string,
    action: DoorstepAction | null,
    note: string | null,
    authorName: string,
    footprintCoords?: FootprintCoord[]
  ): Promise<Resident | null>;
  markMailboxRead(residentId: string): Promise<Resident | null>;

  drawGiftPool(): Promise<{
    drawnCount: number;
    drawnAt: string;
    assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }>;
  }>;
  resetGiftPool(): Promise<Town>;

  getInvite(token: string): Promise<InviteInfo | null>;
  createInvite(input: CreateInviteInput): Promise<InviteInfo>;
  consumeInvite(token: string): Promise<void>;

  listVisits(): Promise<VisitLog[]>;
  logVisit(input: LogVisitInput): Promise<VisitLog | null>;

  listTreeMessages(): Promise<TreeMessage[]>;
  createTreeMessage(input: CreateMessageInput): Promise<TreeMessage>;
  reactTreeMessage(id: string, stickerId: string): Promise<TreeMessage | null>;

  listGiftsRaw(): Promise<GiftBox[]>;
  getGiftRaw(id: string): Promise<GiftBox | null>;
  createGift(input: CreateGiftInput): Promise<GiftBox>;
  openGift(id: string, opener: Resident | null, guestName?: string): Promise<GiftBox>;
  guessGiftSender(
    id: string,
    guessedResidentId: string,
    guessedName: string
  ): Promise<{ gift: GiftBox; correct: boolean; revealedSenderName: string }>;

  listMemories(): Promise<MemoryItem[]>;
  createMemory(input: CreateMemoryInput): Promise<MemoryItem>;

  // Mayor independent admin operations
  updateTownSettings(input: UpdateTownSettingsInput): Promise<Town>;
  resetMasterInvite(customNote?: string): Promise<InviteInfo>;
  deleteResident(id: string): Promise<Resident | null>;
  resetResidentPin(id: string, newPin: string): Promise<Resident | null>;
  moveResidentSlot(id: string, ringIndex: number, slotIndex: number): Promise<Resident>;
  deleteTreeMessage(id: string): Promise<boolean>;
  deleteMemory(id: string): Promise<boolean>;
  deleteGift(id: string): Promise<boolean>;

  saveMedia(buffer: Buffer, ext: string, mimeType: string): Promise<string>;
}
