import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
import { TOWN_CONFIG } from '../src/config/townConfig.js';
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

function defaultDoorstepState(raw?: Partial<HouseDoorstepState> | null): HouseDoorstepState {
  return {
    snowSweptAt: raw?.snowSweptAt ?? null,
    firewoodAddedAt: raw?.firewoodAddedAt ?? null,
    footprintsAt: raw?.footprintsAt ?? null,
    footprintCoords: Array.isArray(raw?.footprintCoords) ? raw.footprintCoords : [],
    mailboxNotes: Array.isArray(raw?.mailboxNotes) ? raw.mailboxNotes : [],
  };
}

function mapResidentRow(row: Record<string, unknown>): Resident {
  return {
    id: String(row.id),
    nickname: String(row.nickname),
    realName: String(row.real_name || ''),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    inviterId: (row.inviter_id as string | null) ?? null,
    inviterName: (row.inviter_name as string | null) ?? null,
    houseStyle: row.house_style as Resident['houseStyle'],
    ringIndex: Number(row.ring_index || 0),
    slotIndex: Number(row.slot_index || 0),
    frontDecor: (row.front_decor || 'snowman') as Resident['frontDecor'],
    courtyardDecors: Array.isArray(row.courtyard_decors) ? (row.courtyard_decors as Resident['courtyardDecors']) : [],
    photoUrl: (row.photo_url as string | null) ?? null,
    photoCaption: String(row.photo_caption || ''),
    bioMessage: String(row.bio_message || ''),
    posterQuote: String(row.poster_quote || ''),
    checkinCountry: String(row.checkin_country || ''),
    checkinProvince: String(row.checkin_province || ''),
    checkinCity: String(row.checkin_city || ''),
    cityLat: Number(row.city_lat || 0),
    cityLng: Number(row.city_lng || 0),
    locationSource: (row.location_source || 'ip') as Resident['locationSource'],
    residentNumber: Number(row.resident_number || 1),
    showVisitors: row.show_visitors !== false,
    doorstepState: defaultDoorstepState(row.doorstep_state as Partial<HouseDoorstepState> | null),
    createdAt: String(row.created_at),
  };
}

function mapGiftRow(row: Record<string, unknown>): GiftBox {
  return {
    id: String(row.id),
    senderId: (row.sender_id as string | null) ?? null,
    senderName: String(row.sender_name || ''),
    recipientId: (row.recipient_id as string | null) ?? null,
    recipientName: (row.recipient_name as string | null) ?? null,
    isAnonymous: Boolean(row.is_anonymous),
    secretHint: (row.secret_hint as string | null) ?? null,
    boxStyle: (row.box_style || 'crimson') as GiftBox['boxStyle'],
    giftType: row.gift_type as GiftBox['giftType'],
    payload: (row.payload_json || {}) as GiftBox['payload'],
    claimedById: (row.claimed_by_id as string | null) ?? null,
    claimedByName: (row.claimed_by_name as string | null) ?? null,
    openedAt: (row.opened_at as string | null) ?? null,
    guessResult: (row.guess_result_json as GiftBox['guessResult']) ?? null,
    createdAt: String(row.created_at),
  };
}

function buildTreeAnchor(index: number) {
  const goldenAngle = 2.399963229728653;
  return {
    theta: (index * goldenAngle) % (Math.PI * 2),
    heightRatio: 0.24 + ((index * 0.19) % 0.54),
    radiusOffset: 1.0 + ((index % 3) - 1) * 0.04,
  };
}

export class SupabaseTownStore implements TownStore {
  readonly mode = 'supabase' as const;
  private sb: SupabaseClient;
  private masterInviteToken = '';

  constructor() {
    this.sb = createClient(SERVER_CONFIG.supabaseUrl, SERVER_CONFIG.supabaseServiceRoleKey, {
      auth: { persistSession: false },
    });
  }

  async init(): Promise<void> {
    const { data: town } = await this.sb.from('towns').select('*').eq('id', 'main-town').maybeSingle();
    if (!town) {
      await this.sb.from('towns').insert({
        id: 'main-town',
        name: SERVER_CONFIG.townName,
        target_resident_count: SERVER_CONFIG.targetResidents,
      });
    }
    const { data: invites } = await this.sb
      .from('invites')
      .select('token')
      .order('created_at', { ascending: true })
      .limit(1);
    if (invites && invites.length > 0) {
      this.masterInviteToken = String(invites[0].token);
    } else {
      const token = generateInviteToken();
      await this.sb.from('invites').insert({
        token,
        inviter_name: '镇长',
        custom_note: '我在雪夜圣诞树旁给你留了一盏灯的位置，快来放一栋属于你的小屋吧！',
        max_uses: 30,
        used_count: 0,
      });
      this.masterInviteToken = token;
    }
  }

  async getTown(): Promise<Town> {
    const { data, error } = await this.sb.from('towns').select('*').eq('id', 'main-town').single();
    if (error) throw error;
    return {
      id: String(data.id),
      name: String(data.name),
      targetResidentCount: Number(data.target_resident_count || 20),
      giftPoolDrawnAt: (data.gift_pool_drawn_at as string | null) ?? null,
      giftPoolRound: Number(data.gift_pool_round || 1),
      announcement: (data.announcement as string | null) ?? null,
      registrationLocked: Boolean(data.registration_locked),
      createdAt: String(data.created_at),
    };
  }

  async getMasterInviteToken(): Promise<string> {
    return this.masterInviteToken;
  }

  async listResidents(): Promise<Resident[]> {
    const { data, error } = await this.sb.from('residents').select('*').order('resident_number', { ascending: true });
    if (error) throw error;
    return (data || []).map((r) => mapResidentRow(r as Record<string, unknown>));
  }

  async getResidentById(id: string): Promise<Resident | null> {
    const { data } = await this.sb.from('residents').select('*').eq('id', id).maybeSingle();
    return data ? mapResidentRow(data as Record<string, unknown>) : null;
  }

  async getResidentByAuthToken(token: string): Promise<Resident | null> {
    if (!token) return null;
    const { data } = await this.sb
      .from('residents')
      .select('*')
      .eq('auth_token_hash', hashSecret(token))
      .maybeSingle();
    return data ? mapResidentRow(data as Record<string, unknown>) : null;
  }

  async recoverResidentByPin(
    nickname: string,
    pin: string
  ): Promise<{ resident: Resident; authToken: string } | null> {
    const { data } = await this.sb
      .from('residents')
      .select('*')
      .ilike('nickname', nickname.trim())
      .eq('recovery_pin_hash', hashSecret(pin.trim()))
      .maybeSingle();
    if (!data) return null;
    const newToken = crypto.randomBytes(24).toString('base64url');
    const { data: updated, error } = await this.sb
      .from('residents')
      .update({ auth_token_hash: hashSecret(newToken) })
      .eq('id', data.id)
      .select('*')
      .single();
    if (error) throw error;
    return { resident: mapResidentRow(updated as Record<string, unknown>), authToken: newToken };
  }

  async createResident(input: CreateResidentInput): Promise<{ resident: Resident; authToken: string }> {
    const existingList = await this.listResidents();
    if (existingList.length >= TOWN_CONFIG.maxResidents) {
      throw new Error('圣诞小镇 20 栋小屋已全部住满啦，欢迎继续逛逛小镇与树下互动！');
    }
    if (input.ringIndex !== 0 && input.ringIndex !== 1) {
      throw new Error('地块环数无效');
    }
    const maxSlots =
      input.ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
    if (input.slotIndex < 0 || input.slotIndex >= maxSlots) {
      throw new Error('地块编号无效');
    }
    if (existingList.some((r) => r.ringIndex === input.ringIndex && r.slotIndex === input.slotIndex)) {
      throw new Error('这个地块已经被朋友先一步占领啦，请换一个空位！');
    }
    const authToken = crypto.randomBytes(24).toString('base64url');
    const row = {
      id: generateId('res'),
      auth_token_hash: hashSecret(authToken),
      recovery_pin_hash: input.recoveryPin ? hashSecret(input.recoveryPin.trim()) : null,
      nickname: input.nickname.trim().slice(0, 20),
      real_name: (input.realName || '').trim().slice(0, 24),
      avatar_url: input.avatarUrl ?? null,
      inviter_id: input.inviterId ?? null,
      inviter_name: input.inviterName ?? (existingList.length === 0 ? '小镇第一位点灯人' : '镇长'),
      house_style: input.houseStyle,
      ring_index: input.ringIndex,
      slot_index: input.slotIndex,
      front_decor: input.frontDecor,
      courtyard_decors: [],
      photo_url: input.photoUrl ?? null,
      photo_caption: (input.photoCaption || '').trim().slice(0, 60),
      bio_message: (input.bioMessage || '').trim().slice(0, 240),
      poster_quote: (input.posterQuote || '').trim().slice(0, 80),
      checkin_country: input.location.country,
      checkin_province: input.location.province,
      checkin_city: input.location.city,
      city_lat: input.location.cityLat,
      city_lng: input.location.cityLng,
      location_source: input.location.source,
      resident_number: existingList.length + 1,
      show_visitors: input.showVisitors !== false,
      doorstep_state: defaultDoorstepState(),
    };
    const { data, error } = await this.sb.from('residents').insert(row).select('*').single();
    if (error) throw error;
    return { resident: mapResidentRow(data as Record<string, unknown>), authToken };
  }

  async updateResident(id: string, input: UpdateResidentInput): Promise<Resident> {
    const patch: Record<string, unknown> = {};
    if (input.nickname !== undefined) patch.nickname = input.nickname.trim().slice(0, 20);
    if (input.realName !== undefined) patch.real_name = input.realName.trim().slice(0, 24);
    if (input.avatarUrl !== undefined) patch.avatar_url = input.avatarUrl;
    if (input.houseStyle !== undefined) patch.house_style = input.houseStyle;
    if (input.frontDecor !== undefined) patch.front_decor = input.frontDecor;
    if (input.photoUrl !== undefined) patch.photo_url = input.photoUrl;
    if (input.photoCaption !== undefined) patch.photo_caption = input.photoCaption.trim().slice(0, 60);
    if (input.bioMessage !== undefined) patch.bio_message = input.bioMessage.trim().slice(0, 240);
    if (input.posterQuote !== undefined) patch.poster_quote = input.posterQuote.trim().slice(0, 80);
    if (input.showVisitors !== undefined) patch.show_visitors = Boolean(input.showVisitors);

    const { data, error } = await this.sb.from('residents').update(patch).eq('id', id).select('*').single();
    if (error) throw error;
    return mapResidentRow(data as Record<string, unknown>);
  }

  async addCourtyardDecor(
    residentId: string,
    decor: { type: CourtyardDecor; fromName: string; giftId: string }
  ): Promise<Resident | null> {
    const current = await this.getResidentById(residentId);
    if (!current) return null;
    if (current.courtyardDecors.some((d) => d.giftId === decor.giftId)) return current;
    const next = [...current.courtyardDecors, decor];
    const { data, error } = await this.sb
      .from('residents')
      .update({ courtyard_decors: next })
      .eq('id', residentId)
      .select('*')
      .single();
    if (error) throw error;
    return mapResidentRow(data as Record<string, unknown>);
  }

  async applyDoorstepEffect(
    residentId: string,
    action: DoorstepAction | null,
    note: string | null,
    authorName: string,
    footprintCoords?: FootprintCoord[]
  ): Promise<Resident | null> {
    const current = await this.getResidentById(residentId);
    if (!current) return null;
    const state = defaultDoorstepState(current.doorstepState);
    const now = new Date().toISOString();
    if (action === 'sweep_snow') state.snowSweptAt = now;
    if (action === 'add_firewood') state.firewoodAddedAt = now;
    if (action === 'footprints') {
      state.footprintsAt = now;
      if (Array.isArray(footprintCoords) && footprintCoords.length > 0) {
        state.footprintCoords = footprintCoords.slice(-28);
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
    const { data, error } = await this.sb
      .from('residents')
      .update({ doorstep_state: state })
      .eq('id', residentId)
      .select('*')
      .single();
    if (error) throw error;
    return mapResidentRow(data as Record<string, unknown>);
  }

  async markMailboxRead(residentId: string): Promise<Resident | null> {
    const current = await this.getResidentById(residentId);
    if (!current) return null;
    const state = defaultDoorstepState(current.doorstepState);
    state.mailboxNotes = state.mailboxNotes.map((n) => ({ ...n, read: true }));
    const { data, error } = await this.sb
      .from('residents')
      .update({ doorstep_state: state })
      .eq('id', residentId)
      .select('*')
      .single();
    if (error) throw error;
    return mapResidentRow(data as Record<string, unknown>);
  }

  async getInvite(token: string): Promise<InviteInfo | null> {
    const { data } = await this.sb.from('invites').select('*').eq('token', token).maybeSingle();
    if (!data) return null;
    return {
      token: String(data.token),
      inviterResidentId: (data.inviter_resident_id as string | null) ?? null,
      inviterName: String(data.inviter_name || '镇长'),
      customNote: String(data.custom_note || ''),
      maxUses: Number(data.max_uses || 20),
      usedCount: Number(data.used_count || 0),
      expiresAt: (data.expires_at as string | null) ?? null,
      createdAt: String(data.created_at),
    };
  }

  async createInvite(input: CreateInviteInput): Promise<InviteInfo> {
    const token = generateInviteToken();
    const { data, error } = await this.sb
      .from('invites')
      .insert({
        token,
        inviter_resident_id: input.inviterResidentId,
        inviter_name: input.inviterName,
        custom_note: (input.customNote || '我在圣诞树旁给你留了一个暖暖的位置，快来安家吧！').slice(0, 120),
        max_uses: input.maxUses ?? 20,
        used_count: 0,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      token: String(data.token),
      inviterResidentId: (data.inviter_resident_id as string | null) ?? null,
      inviterName: String(data.inviter_name || '镇长'),
      customNote: String(data.custom_note || ''),
      maxUses: Number(data.max_uses || 20),
      usedCount: Number(data.used_count || 0),
      expiresAt: (data.expires_at as string | null) ?? null,
      createdAt: String(data.created_at),
    };
  }

  async consumeInvite(token: string): Promise<void> {
    const inv = await this.getInvite(token);
    if (!inv) return;
    await this.sb
      .from('invites')
      .update({ used_count: inv.usedCount + 1 })
      .eq('token', token);
  }

  async listVisits(): Promise<VisitLog[]> {
    const { data, error } = await this.sb
      .from('visits')
      .select('*')
      .order('last_visited_at', { ascending: false });
    if (error) throw error;
    return (data || [])
      .map((v) => ({
        id: String(v.id),
        houseResidentId: String(v.house_resident_id),
        visitorResidentId: (v.visitor_resident_id as string | null) ?? null,
        visitorName: String(v.visitor_name),
        visitorAvatar: (v.visitor_avatar as string | null) ?? null,
        visitorCity: (v.visitor_city as string | null) ?? null,
        visitCount: Number(v.visit_count || 1),
        doorstepAction: (v.doorstep_action as VisitLog['doorstepAction']) ?? null,
        doorstepNote: (v.doorstep_note as string | null) ?? null,
        lastVisitedAt: String(v.last_visited_at),
      }))
      .filter((v) => !(v.visitorResidentId && v.visitorResidentId === v.houseResidentId));
  }

  async logVisit(input: LogVisitInput): Promise<VisitLog | null> {
    if (input.visitorResidentId && input.visitorResidentId === input.houseResidentId) {
      return null;
    }
    let query = this.sb
      .from('visits')
      .select('*')
      .eq('house_resident_id', input.houseResidentId);
    query = input.visitorResidentId
      ? query.eq('visitor_resident_id', input.visitorResidentId)
      : query.is('visitor_resident_id', null).eq('visitor_name', input.visitorName);

    const { data: existing } = await query.maybeSingle();
    const nowMs = Date.now();
    const now = new Date(nowMs).toISOString();
    const ONE_HOUR_MS = 60 * 60 * 1000;
    if (existing) {
      const elapsed = nowMs - new Date(String(existing.last_visited_at)).getTime();
      const withinOneHour = Number.isFinite(elapsed) && elapsed < ONE_HOUR_MS;
      const { data, error } = await this.sb
        .from('visits')
        .update({
          visit_count: withinOneHour ? Number(existing.visit_count || 1) : Number(existing.visit_count || 1) + 1,
          last_visited_at: withinOneHour ? existing.last_visited_at : now,
          visitor_name: input.visitorName,
          visitor_avatar: input.visitorAvatar,
          visitor_city: input.visitorCity,
          doorstep_action: input.doorstepAction ?? existing.doorstep_action,
          doorstep_note: input.doorstepNote ? input.doorstepNote.slice(0, 60) : existing.doorstep_note,
        })
        .eq('id', existing.id)
        .select('*')
        .single();
      if (error) throw error;
      return {
        id: String(data.id),
        houseResidentId: String(data.house_resident_id),
        visitorResidentId: (data.visitor_resident_id as string | null) ?? null,
        visitorName: String(data.visitor_name),
        visitorAvatar: (data.visitor_avatar as string | null) ?? null,
        visitorCity: (data.visitor_city as string | null) ?? null,
        visitCount: Number(data.visit_count || 1),
        doorstepAction: (data.doorstep_action as VisitLog['doorstepAction']) ?? null,
        doorstepNote: (data.doorstep_note as string | null) ?? null,
        lastVisitedAt: String(data.last_visited_at),
      };
    }

    const { data, error } = await this.sb
      .from('visits')
      .insert({
        id: generateId('vis'),
        house_resident_id: input.houseResidentId,
        visitor_resident_id: input.visitorResidentId,
        visitor_name: input.visitorName,
        visitor_avatar: input.visitorAvatar,
        visitor_city: input.visitorCity,
        visit_count: 1,
        doorstep_action: input.doorstepAction ?? null,
        doorstep_note: input.doorstepNote ? input.doorstepNote.slice(0, 40) : null,
        last_visited_at: now,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      houseResidentId: String(data.house_resident_id),
      visitorResidentId: (data.visitor_resident_id as string | null) ?? null,
      visitorName: String(data.visitor_name),
      visitorAvatar: (data.visitor_avatar as string | null) ?? null,
      visitorCity: (data.visitor_city as string | null) ?? null,
      visitCount: Number(data.visit_count || 1),
      doorstepAction: (data.doorstep_action as VisitLog['doorstepAction']) ?? null,
      doorstepNote: (data.doorstep_note as string | null) ?? null,
      lastVisitedAt: String(data.last_visited_at),
    };
  }

  async listTreeMessages(): Promise<TreeMessage[]> {
    const { data, error } = await this.sb
      .from('tree_messages')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((m) => ({
      id: String(m.id),
      authorId: (m.author_id as string | null) ?? null,
      authorName: String(m.author_name),
      authorAvatar: (m.author_avatar as string | null) ?? null,
      ornamentType: m.ornament_type as TreeMessage['ornamentType'],
      memoryTag: String(m.memory_tag || ''),
      content: String(m.content),
      imageUrl: (m.image_url as string | null) ?? null,
      unlockAt: (m.unlock_at as string | null) ?? null,
      reactions: (m.reactions_json || {}) as Record<string, number>,
      treeAnchor: (m.tree_anchor_json || buildTreeAnchor(1)) as TreeMessage['treeAnchor'],
      createdAt: String(m.created_at),
    }));
  }

  async createTreeMessage(input: CreateMessageInput): Promise<TreeMessage> {
    const list = await this.listTreeMessages();
    const anchor = buildTreeAnchor(list.length + 1);
    const { data, error } = await this.sb
      .from('tree_messages')
      .insert({
        id: generateId('msg'),
        author_id: input.authorId,
        author_name: input.authorName,
        author_avatar: input.authorAvatar,
        ornament_type: input.ornamentType,
        memory_tag: input.memoryTag || '',
        content: input.content.trim().slice(0, 300),
        image_url: input.imageUrl ?? null,
        unlock_at: input.unlockAt ?? null,
        reactions_json: {},
        tree_anchor_json: anchor,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      authorId: (data.author_id as string | null) ?? null,
      authorName: String(data.author_name),
      authorAvatar: (data.author_avatar as string | null) ?? null,
      ornamentType: data.ornament_type as TreeMessage['ornamentType'],
      memoryTag: String(data.memory_tag || ''),
      content: String(data.content),
      imageUrl: (data.image_url as string | null) ?? null,
      unlockAt: (data.unlock_at as string | null) ?? null,
      reactions: (data.reactions_json || {}) as Record<string, number>,
      treeAnchor: (data.tree_anchor_json || anchor) as TreeMessage['treeAnchor'],
      createdAt: String(data.created_at),
    };
  }

  async reactTreeMessage(id: string, stickerId: string): Promise<TreeMessage | null> {
    const { data: current } = await this.sb.from('tree_messages').select('*').eq('id', id).maybeSingle();
    if (!current) return null;
    const next = { ...((current.reactions_json || {}) as Record<string, number>) };
    next[stickerId] = (next[stickerId] || 0) + 1;
    const { data, error } = await this.sb
      .from('tree_messages')
      .update({ reactions_json: next })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      authorId: (data.author_id as string | null) ?? null,
      authorName: String(data.author_name),
      authorAvatar: (data.author_avatar as string | null) ?? null,
      ornamentType: data.ornament_type as TreeMessage['ornamentType'],
      memoryTag: String(data.memory_tag || ''),
      content: String(data.content),
      imageUrl: (data.image_url as string | null) ?? null,
      unlockAt: (data.unlock_at as string | null) ?? null,
      reactions: (data.reactions_json || {}) as Record<string, number>,
      treeAnchor: (data.tree_anchor_json || buildTreeAnchor(1)) as TreeMessage['treeAnchor'],
      createdAt: String(data.created_at),
    };
  }

  async listGiftsRaw(): Promise<GiftBox[]> {
    const { data, error } = await this.sb.from('gifts').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((g) => mapGiftRow(g as Record<string, unknown>));
  }

  async getGiftRaw(id: string): Promise<GiftBox | null> {
    const { data } = await this.sb.from('gifts').select('*').eq('id', id).maybeSingle();
    return data ? mapGiftRow(data as Record<string, unknown>) : null;
  }

  async createGift(input: CreateGiftInput): Promise<GiftBox> {
    const payload = { ...input.payload };
    if (input.giftType === 'coupon' && !payload.couponCode) {
      payload.couponCode = `XMAS-2026-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    }
    const { data, error } = await this.sb
      .from('gifts')
      .insert({
        id: generateId('gift'),
        sender_id: input.senderId,
        sender_name: input.senderName,
        recipient_id: input.recipientId,
        recipient_name: input.recipientName,
        is_anonymous: input.isAnonymous,
        secret_hint: input.secretHint ? input.secretHint.trim().slice(0, 80) : null,
        box_style: input.boxStyle,
        gift_type: input.giftType,
        payload_json: payload,
      })
      .select('*')
      .single();
    if (error) throw error;
    return mapGiftRow(data as Record<string, unknown>);
  }

  async openGift(id: string, opener: Resident | null, guestName?: string): Promise<GiftBox> {
    const gift = await this.getGiftRaw(id);
    if (!gift) throw new Error('礼盒不存在');
    if (gift.openedAt) return gift;
    const openerId = opener?.id ?? null;
    if (!gift.recipientId) {
      const town = await this.getTown();
      if (!town.giftPoolDrawnAt) {
        throw new Error('公共奖池尚未开奖，请等待镇长统一宣布开奖！');
      }
      if (gift.claimedById && openerId && gift.claimedById !== openerId) {
        throw new Error('这份奖池礼物已经被分配给另一位朋友啦');
      }
    } else if (openerId && gift.recipientId !== openerId) {
      throw new Error('这份礼物是专门送给另一位朋友的哦');
    }
    const { data, error } = await this.sb
      .from('gifts')
      .update({
        claimed_by_id: openerId,
        claimed_by_name: opener?.nickname ?? (guestName || '访客'),
        opened_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return mapGiftRow(data as Record<string, unknown>);
  }

  async guessGiftSender(
    id: string,
    guessedResidentId: string,
    guessedName: string
  ): Promise<{ gift: GiftBox; correct: boolean; revealedSenderName: string }> {
    const gift = await this.getGiftRaw(id);
    if (!gift) throw new Error('礼盒不存在');
    const correct = gift.senderId === guessedResidentId;
    const result = {
      guessedResidentId,
      guessedName,
      correct,
      revealedSenderId: gift.senderId,
      revealedSenderName: gift.senderName,
      guessedAt: new Date().toISOString(),
    };
    const { data, error } = await this.sb
      .from('gifts')
      .update({ guess_result_json: result })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return { gift: mapGiftRow(data as Record<string, unknown>), correct, revealedSenderName: gift.senderName };
  }

  async drawGiftPool(): Promise<{
    drawnCount: number;
    drawnAt: string;
    assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }>;
  }> {
    const allGifts = await this.listGiftsRaw();
    const poolGifts = allGifts.filter((g) => !g.recipientId && !g.openedAt);
    if (poolGifts.length === 0) {
      throw new Error('当前公共奖池里还没有未开奖的礼盒哦');
    }
    const residents = await this.listResidents();
    const now = new Date().toISOString();
    const shuffled = [...residents];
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

    const assignments: Array<{ giftId: string; recipientId: string | null; recipientName: string }> = [];
    for (let idx = 0; idx < poolGifts.length; idx++) {
      const gift = poolGifts[idx];
      const winner = shuffled.length > 0 ? shuffled[idx % shuffled.length] : null;
      await this.sb
        .from('gifts')
        .update({
          claimed_by_id: winner?.id ?? null,
          claimed_by_name: winner?.nickname ?? '幸运朋友',
          opened_at: now,
        })
        .eq('id', gift.id);
      if (gift.giftType === 'courtyard_decor' && gift.payload.decorType && winner) {
        await this.addCourtyardDecor(winner.id, {
          type: gift.payload.decorType,
          fromName: gift.isAnonymous && !gift.guessResult ? '神秘圣诞老人' : gift.senderName,
          giftId: gift.id,
        });
      }
      assignments.push({
        giftId: gift.id,
        recipientId: winner?.id ?? null,
        recipientName: winner?.nickname ?? '幸运朋友',
      });
    }

    await this.sb.from('towns').update({ gift_pool_drawn_at: now }).eq('id', 'main-town');
    return { drawnCount: poolGifts.length, drawnAt: now, assignments };
  }

  async resetGiftPool(): Promise<Town> {
    const town = await this.getTown();
    const { data, error } = await this.sb
      .from('towns')
      .update({
        gift_pool_drawn_at: null,
        gift_pool_round: (town.giftPoolRound || 1) + 1,
      })
      .eq('id', 'main-town')
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      name: String(data.name),
      targetResidentCount: Number(data.target_resident_count || 20),
      giftPoolDrawnAt: (data.gift_pool_drawn_at as string | null) ?? null,
      giftPoolRound: Number(data.gift_pool_round || 1),
      announcement: (data.announcement as string | null) ?? null,
      registrationLocked: Boolean(data.registration_locked),
      createdAt: String(data.created_at),
    };
  }

  async listMemories(): Promise<MemoryItem[]> {
    const { data, error } = await this.sb
      .from('memories')
      .select('*')
      .order('memory_date', { ascending: false });
    if (error) throw error;
    return (data || []).map((m) => ({
      id: String(m.id),
      authorId: (m.author_id as string | null) ?? null,
      authorName: String(m.author_name),
      memoryDate: String(m.memory_date),
      title: String(m.title),
      story: String(m.story || ''),
      imageUrl: (m.image_url as string | null) ?? null,
      locationName: (m.location_name as string | null) ?? null,
      locationCity: (m.location_city as string | null) ?? null,
      locationLat: m.location_lat != null && Number.isFinite(Number(m.location_lat)) ? Number(m.location_lat) : null,
      locationLng: m.location_lng != null && Number.isFinite(Number(m.location_lng)) ? Number(m.location_lng) : null,
      createdAt: String(m.created_at),
    }));
  }

  async createMemory(input: CreateMemoryInput): Promise<MemoryItem> {
    const cleanName = input.locationName ? input.locationName.trim().slice(0, 80) : null;
    const cleanCity = input.locationCity ? input.locationCity.trim().slice(0, 40) : null;
    const lat =
      typeof input.locationLat === 'number' && Number.isFinite(input.locationLat)
        ? Math.round(Math.max(-90, Math.min(90, input.locationLat)) * 10000) / 10000
        : null;
    const lng =
      typeof input.locationLng === 'number' && Number.isFinite(input.locationLng)
        ? Math.round(Math.max(-180, Math.min(180, input.locationLng)) * 10000) / 10000
        : null;
    const { data, error } = await this.sb
      .from('memories')
      .insert({
        id: generateId('mem'),
        author_id: input.authorId,
        author_name: input.authorName,
        memory_date: input.memoryDate,
        title: input.title.trim().slice(0, 60),
        story: input.story.trim().slice(0, 400),
        image_url: input.imageUrl ?? null,
        location_name: cleanName,
        location_city: cleanCity,
        location_lat: lat,
        location_lng: lng,
      })
      .select('*')
      .single();
    if (error) throw error;
    return {
      id: String(data.id),
      authorId: (data.author_id as string | null) ?? null,
      authorName: String(data.author_name),
      memoryDate: String(data.memory_date),
      title: String(data.title),
      story: String(data.story || ''),
      imageUrl: (data.image_url as string | null) ?? null,
      locationName: (data.location_name as string | null) ?? null,
      locationCity: (data.location_city as string | null) ?? null,
      locationLat: data.location_lat != null && Number.isFinite(Number(data.location_lat)) ? Number(data.location_lat) : null,
      locationLng: data.location_lng != null && Number.isFinite(Number(data.location_lng)) ? Number(data.location_lng) : null,
      createdAt: String(data.created_at),
    };
  }

  async updateTownSettings(input: UpdateTownSettingsInput): Promise<Town> {
    const patch: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const cleaned = input.name.trim().slice(0, 30);
      if (cleaned) patch.name = cleaned;
    }
    if (input.announcement !== undefined) {
      const cleaned = input.announcement ? input.announcement.trim().slice(0, 120) : '';
      patch.announcement = cleaned || null;
    }
    if (input.registrationLocked !== undefined) {
      patch.registration_locked = Boolean(input.registrationLocked);
    }
    if (Object.keys(patch).length > 0) {
      const { error } = await this.sb.from('towns').update(patch).eq('id', 'main-town');
      if (error) throw error;
    }
    return this.getTown();
  }

  async resetMasterInvite(customNote?: string): Promise<InviteInfo> {
    const token = generateInviteToken();
    const note =
      (customNote && customNote.trim().slice(0, 120)) ||
      '我在雪夜圣诞树旁给你留了一盏灯的位置，快来放一栋属于你的小屋吧！';
    await this.sb.from('invites').delete().neq('token', '');
    const { data, error } = await this.sb
      .from('invites')
      .insert({
        token,
        inviter_name: '镇长',
        custom_note: note,
        max_uses: 30,
        used_count: 0,
      })
      .select('*')
      .single();
    if (error) throw error;
    this.masterInviteToken = token;
    return {
      token: String(data.token),
      inviterResidentId: null,
      inviterName: '镇长',
      customNote: String(data.custom_note || note),
      maxUses: Number(data.max_uses || 30),
      usedCount: Number(data.used_count || 0),
      expiresAt: (data.expires_at as string | null) ?? null,
      createdAt: String(data.created_at),
    };
  }

  async deleteResident(id: string): Promise<Resident | null> {
    const existing = await this.getResidentById(id);
    if (!existing) return null;
    await this.sb.from('gifts').delete().eq('recipient_id', id).is('opened_at', null);
    const { error } = await this.sb.from('residents').delete().eq('id', id);
    if (error) throw error;
    return existing;
  }

  async resetResidentPin(id: string, newPin: string): Promise<Resident | null> {
    const { data, error } = await this.sb
      .from('residents')
      .update({ recovery_pin_hash: hashSecret(newPin.trim()) })
      .eq('id', id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    return data ? mapResidentRow(data as Record<string, unknown>) : null;
  }

  async moveResidentSlot(id: string, ringIndex: number, slotIndex: number): Promise<Resident> {
    const existing = await this.getResidentById(id);
    if (!existing) throw new Error('居民不存在');
    if (ringIndex !== 0 && ringIndex !== 1) throw new Error('地块环数无效');
    const maxSlots = ringIndex === 0 ? TOWN_CONFIG.ring1Slots : TOWN_CONFIG.ring2SlotsPerRing;
    if (slotIndex < 0 || slotIndex >= maxSlots) throw new Error('地块编号无效');
    const list = await this.listResidents();
    if (list.some((r) => r.id !== id && r.ringIndex === ringIndex && r.slotIndex === slotIndex)) {
      throw new Error('目标地块已经被其他朋友占领啦，请换一个空位');
    }
    const { data, error } = await this.sb
      .from('residents')
      .update({ ring_index: ringIndex, slot_index: slotIndex })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return mapResidentRow(data as Record<string, unknown>);
  }

  async deleteTreeMessage(id: string): Promise<boolean> {
    const { error, count } = await this.sb
      .from('tree_messages')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw error;
    return (count ?? 0) > 0;
  }

  async deleteMemory(id: string): Promise<boolean> {
    const { error, count } = await this.sb
      .from('memories')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw error;
    return (count ?? 0) > 0;
  }

  async deleteGift(id: string): Promise<boolean> {
    const { error, count } = await this.sb
      .from('gifts')
      .delete({ count: 'exact' })
      .eq('id', id);
    if (error) throw error;
    return (count ?? 0) > 0;
  }

  async saveMedia(buffer: Buffer, ext: string, mimeType: string): Promise<string> {
    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin';
    const filename = `${crypto.randomBytes(10).toString('hex')}.${safeExt}`;
    const { error } = await this.sb.storage
      .from(SERVER_CONFIG.supabaseBucket)
      .upload(filename, buffer, { contentType: mimeType, upsert: false });
    if (error) throw error;
    const { data } = this.sb.storage.from(SERVER_CONFIG.supabaseBucket).getPublicUrl(filename);
    return data.publicUrl;
  }
}
