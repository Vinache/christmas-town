import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { TOWN_CONFIG } from '../src/config/townConfig.js';
import type {
  CourtyardDecor,
  DoorstepAction,
  FootprintCoord,
  GiftBox,
  HouseDoorstepState,
  InviteInfo,
  MemoryItem,
  Resident,
  Town,
  TreeMessage,
  VisitLog,
} from '../src/types/town.js';
import { SERVER_CONFIG } from './config.js';
import {
  type CreateGiftInput,
  type CreateInviteInput,
  type CreateMemoryInput,
  type CreateMessageInput,
  type CreateResidentInput,
  type LogVisitInput,
  type TownStore,
  type UpdateResidentInput,
  type UpdateTownSettingsInput,
  generateId,
  generateInviteToken,
  hashSecret,
} from './store.js';

interface StoredResident extends Resident {
  authTokenHash: string;
  recoveryPinHash: string | null;
}

interface LocalDbSchema {
  town: Town;
  masterInviteToken: string;
  invites: InviteInfo[];
  residents: StoredResident[];
  visits: VisitLog[];
  treeMessages: TreeMessage[];
  gifts: GiftBox[];
  memories: MemoryItem[];
}

function defaultDoorstepState(raw?: Partial<HouseDoorstepState>): HouseDoorstepState {
  return {
    snowSweptAt: raw?.snowSweptAt ?? null,
    firewoodAddedAt: raw?.firewoodAddedAt ?? null,
    footprintsAt: raw?.footprintsAt ?? null,
    footprintCoords: Array.isArray(raw?.footprintCoords) ? raw.footprintCoords : [],
    mailboxNotes: Array.isArray(raw?.mailboxNotes) ? raw.mailboxNotes : [],
  };
}

function stripResident(r: StoredResident): Resident {
  const { authTokenHash: _a, recoveryPinHash: _b, ...publicData } = r;
  return {
    ...publicData,
    realName: typeof publicData.realName === 'string' ? publicData.realName : '',
    posterQuote: typeof publicData.posterQuote === 'string' ? publicData.posterQuote : '',
    showVisitors: publicData.showVisitors !== false,
    doorstepState: defaultDoorstepState(publicData.doorstepState),
  };
}

function buildTreeAnchor(index: number) {
  const goldenAngle = 2.399963229728653;
  const theta = (index * goldenAngle) % (Math.PI * 2);
  const heightRatio = 0.24 + ((index * 0.19) % 0.54);
  return {
    theta,
    heightRatio,
    radiusOffset: 1.0 + ((index % 3) - 1) * 0.04,
  };
}

export class LocalTownStore implements TownStore {
  readonly mode = 'local' as const;
  private dbPath: string;
  private uploadsDir: string;
  private db!: LocalDbSchema;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor() {
    this.dbPath = path.join(SERVER_CONFIG.dataDir, 'town-db.json');
    this.uploadsDir = path.join(SERVER_CONFIG.dataDir, 'uploads');
  }

  async init(): Promise<void> {
    await fs.mkdir(SERVER_CONFIG.dataDir, { recursive: true });
    await fs.mkdir(this.uploadsDir, { recursive: true });

    try {
      const raw = await fs.readFile(this.dbPath, 'utf-8');
      this.db = JSON.parse(raw) as LocalDbSchema;
    } catch {
      const masterToken = generateInviteToken();
      const now = new Date().toISOString();
      this.db = {
        town: {
          id: 'main-town',
          name: SERVER_CONFIG.townName,
          targetResidentCount: SERVER_CONFIG.targetResidents,
          giftPoolDrawnAt: null,
          giftPoolRound: 1,
          announcement: null,
          registrationLocked: false,
          createdAt: now,
        },
        masterInviteToken: masterToken,
        invites: [
          {
            token: masterToken,
            inviterResidentId: null,
            inviterName: '镇长',
            customNote: '我在雪夜圣诞树旁给你留了一盏灯的位置，快来放一栋属于你的小屋吧！',
            maxUses: 30,
            usedCount: 0,
            expiresAt: null,
            createdAt: now,
          },
        ],
        residents: [],
        visits: [],
        treeMessages: [],
        gifts: [],
        memories: [],
      };
      await this.persist();
    }
  }

  private persist(): Promise<void> {
    const task = async () => {
      const tmpPath = `${this.dbPath}.tmp`;
      await fs.writeFile(tmpPath, JSON.stringify(this.db, null, 2), 'utf-8');
      await fs.rename(tmpPath, this.dbPath);
    };
    this.writeQueue = this.writeQueue.then(task, task);
    return this.writeQueue;
  }

  async getTown(): Promise<Town> {
    return {
      ...this.db.town,
      giftPoolDrawnAt: this.db.town.giftPoolDrawnAt ?? null,
      giftPoolRound: this.db.town.giftPoolRound ?? 1,
      announcement: this.db.town.announcement ?? null,
      registrationLocked: Boolean(this.db.town.registrationLocked),
    };
  }

  async getMasterInviteToken(): Promise<string> {
    return this.db.masterInviteToken;
  }

  async listResidents(): Promise<Resident[]> {
    return this.db.residents.map(stripResident);
  }

  async getResidentById(id: string): Promise<Resident | null> {
    const found = this.db.residents.find((r) => r.id === id);
    return found ? stripResident(found) : null;
  }

  async getResidentByAuthToken(token: string): Promise<Resident | null> {
    if (!token) return null;
    const hash = hashSecret(token);
    const found = this.db.residents.find((r) => r.authTokenHash === hash);
    return found ? stripResident(found) : null;
  }

  async recoverResidentByPin(
    nickname: string,
    pin: string
  ): Promise<{ resident: Resident; authToken: string } | null> {
    const cleanName = nickname.trim().toLowerCase();
    const pinHash = hashSecret(pin.trim());
    const found = this.db.residents.find(
      (r) => r.nickname.trim().toLowerCase() === cleanName && r.recoveryPinHash === pinHash
    );
    if (!found) return null;
    const newToken = crypto.randomBytes(24).toString('base64url');
    found.authTokenHash = hashSecret(newToken);
    await this.persist();
    return { resident: stripResident(found), authToken: newToken };
  }

  async createResident(input: CreateResidentInput): Promise<{ resident: Resident; authToken: string }> {
    if (this.db.residents.length >= TOWN_CONFIG.maxResidents) {
      throw new Error('圣诞小镇 20 栋小屋已全部住满啦，欢迎继续逛逛小镇与树下互动！');
    }
    if (input.ringIndex !== 0 && input.ringIndex !== 1) {
      throw new Error('地块环数无效');
    }
    const occupied = this.db.residents.some(
      (r) => r.ringIndex === input.ringIndex && r.slotIndex === input.slotIndex
    );
    if (occupied) {
      throw new Error('这个地块已经被朋友先一步占领啦，请换一个空位！');
    }
    const maxSlots =
      input.ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
    if (input.slotIndex < 0 || input.slotIndex >= maxSlots) {
      throw new Error('地块编号无效');
    }

    const authToken = crypto.randomBytes(24).toString('base64url');
    const resident: StoredResident = {
      id: generateId('res'),
      authTokenHash: hashSecret(authToken),
      recoveryPinHash: input.recoveryPin ? hashSecret(input.recoveryPin.trim()) : null,
      nickname: input.nickname.trim().slice(0, 20),
      realName: (input.realName || '').trim().slice(0, 24),
      avatarUrl: input.avatarUrl ?? null,
      inviterId: input.inviterId ?? null,
      inviterName: input.inviterName ?? (this.db.residents.length === 0 ? '小镇第一位点灯人' : '镇长'),
      houseStyle: input.houseStyle,
      ringIndex: input.ringIndex,
      slotIndex: input.slotIndex,
      frontDecor: input.frontDecor,
      courtyardDecors: [],
      photoUrl: input.photoUrl ?? null,
      photoCaption: (input.photoCaption || '').trim().slice(0, 60),
      bioMessage: (input.bioMessage || '').trim().slice(0, 240),
      posterQuote: (input.posterQuote || '').trim().slice(0, 80),
      checkinCountry: input.location.country,
      checkinProvince: input.location.province,
      checkinCity: input.location.city,
      cityLat: input.location.cityLat,
      cityLng: input.location.cityLng,
      locationSource: input.location.source,
      residentNumber: this.db.residents.length + 1,
      showVisitors: input.showVisitors !== false,
      doorstepState: defaultDoorstepState(),
      createdAt: new Date().toISOString(),
    };

    this.db.residents.push(resident);
    await this.persist();
    return { resident: stripResident(resident), authToken };
  }

  async updateResident(id: string, input: UpdateResidentInput): Promise<Resident> {
    const found = this.db.residents.find((r) => r.id === id);
    if (!found) throw new Error('居民不存在');
    if (input.nickname !== undefined) found.nickname = input.nickname.trim().slice(0, 20) || found.nickname;
    if (input.realName !== undefined) found.realName = input.realName.trim().slice(0, 24);
    if (input.avatarUrl !== undefined) found.avatarUrl = input.avatarUrl;
    if (input.houseStyle !== undefined) found.houseStyle = input.houseStyle;
    if (input.frontDecor !== undefined) found.frontDecor = input.frontDecor;
    if (input.photoUrl !== undefined) found.photoUrl = input.photoUrl;
    if (input.photoCaption !== undefined) found.photoCaption = input.photoCaption.trim().slice(0, 60);
    if (input.bioMessage !== undefined) found.bioMessage = input.bioMessage.trim().slice(0, 240);
    if (input.posterQuote !== undefined) found.posterQuote = input.posterQuote.trim().slice(0, 80);
    if (input.showVisitors !== undefined) found.showVisitors = Boolean(input.showVisitors);
    await this.persist();
    return stripResident(found);
  }

  async addCourtyardDecor(
    residentId: string,
    decor: { type: CourtyardDecor; fromName: string; giftId: string }
  ): Promise<Resident | null> {
    const found = this.db.residents.find((r) => r.id === residentId);
    if (!found) return null;
    if (!found.courtyardDecors.some((d) => d.giftId === decor.giftId)) {
      found.courtyardDecors.push(decor);
      await this.persist();
    }
    return stripResident(found);
  }

  async applyDoorstepEffect(
    residentId: string,
    action: DoorstepAction | null,
    note: string | null,
    authorName: string,
    footprintCoords?: FootprintCoord[]
  ): Promise<Resident | null> {
    const found = this.db.residents.find((r) => r.id === residentId);
    if (!found) return null;
    const state = defaultDoorstepState(found.doorstepState);
    const now = new Date().toISOString();
    if (action === 'sweep_snow') state.snowSweptAt = now;
    if (action === 'add_firewood') state.firewoodAddedAt = now;
    if (action === 'footprints') {
      state.footprintsAt = now;
      if (Array.isArray(footprintCoords) && footprintCoords.length > 0) {
        const sanitized = footprintCoords
          .filter((c) => Number.isFinite(c.x) && Number.isFinite(c.z))
          .slice(-28)
          .map((c) => ({
            x: Math.max(-1.35, Math.min(1.35, Number(c.x))),
            z: Math.max(-1.35, Math.min(1.45, Number(c.z))),
            angle: Number.isFinite(c.angle) ? Number(c.angle) : 0,
            isLeft: Boolean(c.isLeft),
          }));
        state.footprintCoords = sanitized;
      }
    }
    if (note && note.trim()) {
      state.mailboxNotes.unshift({
        id: generateId('mail'),
        authorName: authorName || '路过的朋友',
        note: note.trim().slice(0, 60),
        createdAt: now,
        read: false,
      });
      state.mailboxNotes = state.mailboxNotes.slice(0, 30);
    }
    found.doorstepState = state;
    await this.persist();
    return stripResident(found);
  }

  async markMailboxRead(residentId: string): Promise<Resident | null> {
    const found = this.db.residents.find((r) => r.id === residentId);
    if (!found) return null;
    const state = defaultDoorstepState(found.doorstepState);
    state.mailboxNotes = state.mailboxNotes.map((n) => ({ ...n, read: true }));
    found.doorstepState = state;
    await this.persist();
    return stripResident(found);
  }

  async getInvite(token: string): Promise<InviteInfo | null> {
    return this.db.invites.find((i) => i.token === token) ?? null;
  }

  async createInvite(input: CreateInviteInput): Promise<InviteInfo> {
    const invite: InviteInfo = {
      token: generateInviteToken(),
      inviterResidentId: input.inviterResidentId,
      inviterName: input.inviterName,
      customNote: (input.customNote || '我在圣诞树旁给你留了一个暖暖的位置，快来安家吧！').slice(0, 120),
      maxUses: input.maxUses ?? 20,
      usedCount: 0,
      expiresAt: null,
      createdAt: new Date().toISOString(),
    };
    this.db.invites.push(invite);
    await this.persist();
    return invite;
  }

  async consumeInvite(token: string): Promise<void> {
    const found = this.db.invites.find((i) => i.token === token);
    if (found) {
      found.usedCount += 1;
      await this.persist();
    }
  }

  async listVisits(): Promise<VisitLog[]> {
    return this.db.visits
      .filter((v) => !(v.visitorResidentId && v.visitorResidentId === v.houseResidentId))
      .sort((a, b) => new Date(b.lastVisitedAt).getTime() - new Date(a.lastVisitedAt).getTime());
  }

  async logVisit(input: LogVisitInput): Promise<VisitLog | null> {
    // Never record self-visits
    if (input.visitorResidentId && input.visitorResidentId === input.houseResidentId) {
      return null;
    }
    const existing = this.db.visits.find(
      (v) =>
        v.houseResidentId === input.houseResidentId &&
        (input.visitorResidentId
          ? v.visitorResidentId === input.visitorResidentId
          : v.visitorName === input.visitorName && !v.visitorResidentId)
    );
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const ONE_HOUR_MS = 60 * 60 * 1000;

    if (existing) {
      const elapsed = nowMs - new Date(existing.lastVisitedAt).getTime();
      const withinOneHour = Number.isFinite(elapsed) && elapsed < ONE_HOUR_MS;
      if (!withinOneHour) {
        existing.visitCount += 1;
        existing.lastVisitedAt = now;
      }
      existing.visitorName = input.visitorName;
      existing.visitorAvatar = input.visitorAvatar;
      existing.visitorCity = input.visitorCity;
      if (input.doorstepAction) existing.doorstepAction = input.doorstepAction;
      if (input.doorstepNote) existing.doorstepNote = input.doorstepNote.slice(0, 60);
      await this.persist();
      return existing;
    }
    const visit: VisitLog = {
      id: generateId('vis'),
      houseResidentId: input.houseResidentId,
      visitorResidentId: input.visitorResidentId,
      visitorName: input.visitorName,
      visitorAvatar: input.visitorAvatar,
      visitorCity: input.visitorCity,
      visitCount: 1,
      doorstepAction: input.doorstepAction ?? null,
      doorstepNote: input.doorstepNote ? input.doorstepNote.slice(0, 40) : null,
      lastVisitedAt: now,
    };
    this.db.visits.push(visit);
    await this.persist();
    return visit;
  }

  async listTreeMessages(): Promise<TreeMessage[]> {
    return [...this.db.treeMessages].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async createTreeMessage(input: CreateMessageInput): Promise<TreeMessage> {
    const msg: TreeMessage = {
      id: generateId('msg'),
      authorId: input.authorId,
      authorName: input.authorName,
      authorAvatar: input.authorAvatar,
      ornamentType: input.ornamentType,
      memoryTag: input.memoryTag || '',
      content: input.content.trim().slice(0, 300),
      imageUrl: input.imageUrl ?? null,
      unlockAt: input.unlockAt ?? null,
      reactions: {},
      treeAnchor: buildTreeAnchor(this.db.treeMessages.length + 1),
      createdAt: new Date().toISOString(),
    };
    this.db.treeMessages.push(msg);
    await this.persist();
    return msg;
  }

  async reactTreeMessage(id: string, stickerId: string): Promise<TreeMessage | null> {
    const msg = this.db.treeMessages.find((m) => m.id === id);
    if (!msg) return null;
    msg.reactions[stickerId] = (msg.reactions[stickerId] || 0) + 1;
    await this.persist();
    return msg;
  }

  async listGiftsRaw(): Promise<GiftBox[]> {
    return [...this.db.gifts].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getGiftRaw(id: string): Promise<GiftBox | null> {
    return this.db.gifts.find((g) => g.id === id) ?? null;
  }

  async createGift(input: CreateGiftInput): Promise<GiftBox> {
    const payload = { ...input.payload };
    if (input.giftType === 'coupon' && !payload.couponCode) {
      payload.couponCode = `XMAS-2026-${String(this.db.gifts.length + 1).padStart(3, '0')}`;
    }
    const gift: GiftBox = {
      id: generateId('gift'),
      senderId: input.senderId,
      senderName: input.senderName,
      recipientId: input.recipientId,
      recipientName: input.recipientName,
      isAnonymous: input.isAnonymous,
      secretHint: input.secretHint ? input.secretHint.trim().slice(0, 80) : null,
      boxStyle: input.boxStyle,
      giftType: input.giftType,
      payload,
      claimedById: null,
      claimedByName: null,
      openedAt: null,
      guessResult: null,
      createdAt: new Date().toISOString(),
    };
    this.db.gifts.push(gift);
    await this.persist();
    return gift;
  }

  async openGift(id: string, opener: Resident | null, guestName?: string): Promise<GiftBox> {
    const gift = this.db.gifts.find((g) => g.id === id);
    if (!gift) throw new Error('礼盒不存在');

    const openerId = opener?.id ?? null;
    const openerName = opener?.nickname ?? (guestName || '访客');

    if (!gift.recipientId) {
      if (!this.db.town.giftPoolDrawnAt) {
        throw new Error('公共奖池尚未开奖，请等待镇长统一宣布开奖！');
      }
      if (gift.claimedById && openerId && gift.claimedById !== openerId) {
        throw new Error('这份奖池礼物已经被分配给另一位朋友啦');
      }
      if (gift.openedAt) return gift;
    } else {
      if (gift.openedAt) return gift;
      if (openerId && gift.recipientId !== openerId) {
        throw new Error('这份礼物是专门送给另一位朋友的哦');
      }
    }

    gift.claimedById = openerId;
    gift.claimedByName = openerName;
    gift.openedAt = new Date().toISOString();
    await this.persist();
    return gift;
  }

  async drawGiftPool(): Promise<{
    drawnCount: number;
    drawnAt: string;
    assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }>;
  }> {
    const poolGifts = this.db.gifts.filter((g) => !g.recipientId && !g.openedAt);
    if (poolGifts.length === 0) {
      throw new Error('当前公共奖池里还没有未开奖的礼盒哦');
    }
    const residents = this.db.residents.map(stripResident);
    const now = new Date().toISOString();
    const assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }> = [];

    // Fair derangement shuffle avoiding self-gifts whenever >= 2 participants exist
    const candidates = residents.length > 0 ? [...residents] : [];
    const shuffled = [...candidates];
    for (let attempt = 0; attempt < 25; attempt++) {
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const conflict =
        shuffled.length >= 2 &&
        poolGifts.some((g, idx) => g.senderId && shuffled[idx % shuffled.length]?.id === g.senderId);
      if (!conflict) break;
    }

    poolGifts.forEach((gift, idx) => {
      const winner =
        shuffled.length > 0
          ? shuffled[idx % shuffled.length]
          : null;
      gift.claimedById = winner?.id ?? null;
      gift.claimedByName = winner?.nickname ?? '幸运朋友';
      gift.openedAt = now;
      if (gift.giftType === 'courtyard_decor' && gift.payload.decorType && winner) {
        const target = this.db.residents.find((r) => r.id === winner.id);
        if (target && !target.courtyardDecors.some((d) => d.giftId === gift.id)) {
          target.courtyardDecors.push({
            type: gift.payload.decorType,
            fromName: gift.isAnonymous && !gift.guessResult ? '神秘圣诞老人' : gift.senderName,
            giftId: gift.id,
          });
        }
      }
      assignments.push({
        giftId: gift.id,
        recipientId: gift.claimedById,
        recipientName: gift.claimedByName,
      });
    });

    this.db.town.giftPoolDrawnAt = now;
    this.db.town.giftPoolRound = this.db.town.giftPoolRound ?? 1;
    await this.persist();
    return { drawnCount: poolGifts.length, drawnAt: now, assignments };
  }

  async resetGiftPool(): Promise<Town> {
    this.db.town.giftPoolDrawnAt = null;
    this.db.town.giftPoolRound = (this.db.town.giftPoolRound ?? 1) + 1;
    await this.persist();
    return this.getTown();
  }

  async guessGiftSender(
    id: string,
    guessedResidentId: string,
    guessedName: string
  ): Promise<{ gift: GiftBox; correct: boolean; revealedSenderName: string }> {
    const gift = this.db.gifts.find((g) => g.id === id);
    if (!gift) throw new Error('礼盒不存在');
    const correct = gift.senderId === guessedResidentId;
    gift.guessResult = {
      guessedResidentId,
      guessedName,
      correct,
      revealedSenderId: gift.senderId,
      revealedSenderName: gift.senderName,
      guessedAt: new Date().toISOString(),
    };
    await this.persist();
    return { gift, correct, revealedSenderName: gift.senderName };
  }

  async listMemories(): Promise<MemoryItem[]> {
    return [...this.db.memories]
      .map((m) => ({
        ...m,
        locationName: m.locationName ?? null,
        locationCity: m.locationCity ?? null,
        locationLat: typeof m.locationLat === 'number' && Number.isFinite(m.locationLat) ? m.locationLat : null,
        locationLng: typeof m.locationLng === 'number' && Number.isFinite(m.locationLng) ? m.locationLng : null,
      }))
      .sort((a, b) => b.memoryDate.localeCompare(a.memoryDate));
  }

  async createMemory(input: CreateMemoryInput): Promise<MemoryItem> {
    const cleanName = input.locationName ? input.locationName.trim().slice(0, 80) : '';
    const cleanCity = input.locationCity ? input.locationCity.trim().slice(0, 40) : '';
    const lat =
      typeof input.locationLat === 'number' && Number.isFinite(input.locationLat)
        ? Math.round(Math.max(-90, Math.min(90, input.locationLat)) * 10000) / 10000
        : null;
    const lng =
      typeof input.locationLng === 'number' && Number.isFinite(input.locationLng)
        ? Math.round(Math.max(-180, Math.min(180, input.locationLng)) * 10000) / 10000
        : null;
    const mem: MemoryItem = {
      id: generateId('mem'),
      authorId: input.authorId,
      authorName: input.authorName,
      memoryDate: input.memoryDate,
      title: input.title.trim().slice(0, 60),
      story: input.story.trim().slice(0, 400),
      imageUrl: input.imageUrl ?? null,
      locationName: cleanName || null,
      locationCity: cleanCity || null,
      locationLat: lat,
      locationLng: lng,
      createdAt: new Date().toISOString(),
    };
    this.db.memories.push(mem);
    await this.persist();
    return mem;
  }

  async updateTownSettings(input: UpdateTownSettingsInput): Promise<Town> {
    if (input.name !== undefined) {
      const cleaned = input.name.trim().slice(0, 30);
      if (cleaned) this.db.town.name = cleaned;
    }
    if (input.announcement !== undefined) {
      const cleaned = input.announcement ? input.announcement.trim().slice(0, 120) : '';
      this.db.town.announcement = cleaned || null;
    }
    if (input.registrationLocked !== undefined) {
      this.db.town.registrationLocked = Boolean(input.registrationLocked);
    }
    await this.persist();
    return this.getTown();
  }

  async resetMasterInvite(customNote?: string): Promise<InviteInfo> {
    const token = generateInviteToken();
    const now = new Date().toISOString();
    const invite: InviteInfo = {
      token,
      inviterResidentId: null,
      inviterName: '镇长',
      customNote:
        (customNote && customNote.trim().slice(0, 120)) ||
        '我在雪夜圣诞树旁给你留了一盏灯的位置，快来放一栋属于你的小屋吧！',
      maxUses: 30,
      usedCount: 0,
      expiresAt: null,
      createdAt: now,
    };
    this.db.masterInviteToken = token;
    this.db.invites = [invite];
    await this.persist();
    return invite;
  }

  async deleteResident(id: string): Promise<Resident | null> {
    const idx = this.db.residents.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const [removed] = this.db.residents.splice(idx, 1);
    this.db.visits = this.db.visits.filter((v) => v.houseResidentId !== id);
    this.db.gifts = this.db.gifts.filter((g) => {
      if (g.recipientId === id && !g.openedAt) return false;
      return true;
    });
    this.db.gifts.forEach((g) => {
      if (g.recipientId === id) {
        g.recipientId = null;
      }
    });
    await this.persist();
    return stripResident(removed);
  }

  async resetResidentPin(id: string, newPin: string): Promise<Resident | null> {
    const found = this.db.residents.find((r) => r.id === id);
    if (!found) return null;
    found.recoveryPinHash = hashSecret(newPin.trim());
    await this.persist();
    return stripResident(found);
  }

  async moveResidentSlot(id: string, ringIndex: number, slotIndex: number): Promise<Resident> {
    const found = this.db.residents.find((r) => r.id === id);
    if (!found) throw new Error('居民不存在');
    if (ringIndex !== 0 && ringIndex !== 1) throw new Error('地块环数无效');
    const maxSlots = ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
    if (slotIndex < 0 || slotIndex >= maxSlots) throw new Error('地块编号无效');
    const occupied = this.db.residents.some(
      (r) => r.id !== id && r.ringIndex === ringIndex && r.slotIndex === slotIndex
    );
    if (occupied) throw new Error('目标地块已经被其他朋友占领啦，请换一个空位');
    found.ringIndex = ringIndex;
    found.slotIndex = slotIndex;
    await this.persist();
    return stripResident(found);
  }

  async deleteTreeMessage(id: string): Promise<boolean> {
    const before = this.db.treeMessages.length;
    this.db.treeMessages = this.db.treeMessages.filter((m) => m.id !== id);
    if (this.db.treeMessages.length === before) return false;
    await this.persist();
    return true;
  }

  async deleteMemory(id: string): Promise<boolean> {
    const before = this.db.memories.length;
    this.db.memories = this.db.memories.filter((m) => m.id !== id);
    if (this.db.memories.length === before) return false;
    await this.persist();
    return true;
  }

  async deleteGift(id: string): Promise<boolean> {
    const before = this.db.gifts.length;
    this.db.gifts = this.db.gifts.filter((g) => g.id !== id);
    if (this.db.gifts.length === before) return false;
    await this.persist();
    return true;
  }

  async saveMedia(buffer: Buffer, ext: string, _mimeType: string): Promise<string> {
    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const filename = `${crypto.randomBytes(10).toString('hex')}.${safeExt}`;
    await fs.writeFile(path.join(this.uploadsDir, filename), buffer);
    return `/uploads/${filename}`;
  }
}
