import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { TOWN_CONFIG, getTreeStage } from '../src/config/townConfig.js';
import type {
  BoxStyle,
  DoorDecor,
  DoorstepAction,
  GiftBox,
  GiftPayload,
  GiftType,
  HouseStyle,
  LocationInfo,
  OrnamentType,
  Resident,
  TownSnapshot,
} from '../src/types/town.js';
import { SERVER_CONFIG } from './config.js';
import { computeTownGeoStats, normalizeCity, resolveLocationByCoords, resolveLocationByIp, searchPlaces } from './geo.js';
import { realtimeHub } from './realtime.js';
import type { TownStore } from './store.js';

const COOKIE_NAME = 'xmas_town_token';
const ADMIN_COOKIE_NAME = 'xmas_town_admin';

function adminHmacKey(): Buffer {
  return crypto
    .createHash('sha256')
    .update(`christmas-town-admin-v1:${SERVER_CONFIG.adminPassword}`)
    .digest();
}

function issueAdminToken(): string {
  const payload = Buffer.from(
    JSON.stringify({ role: 'mayor', exp: Date.now() + 30 * 24 * 60 * 60 * 1000 }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', adminHmacKey()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', adminHmacKey()).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf-8');
  const b = Buffer.from(expectedSig, 'utf-8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return parsed.role === 'mayor' && typeof parsed.exp === 'number' && parsed.exp > Date.now();
  } catch {
    return false;
  }
}

function verifyAdminPassword(input: string): boolean {
  const a = crypto.createHash('sha256').update(input.trim()).digest();
  const b = crypto.createHash('sha256').update(SERVER_CONFIG.adminPassword).digest();
  return crypto.timingSafeEqual(a, b);
}

function extractAdminToken(req: Request): string {
  const header = req.headers['x-admin-token'];
  if (typeof header === 'string' && header.trim()) return header.trim();
  const cookieToken = req.cookies?.[ADMIN_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) return cookieToken.trim();
  return '';
}

function isAdminRequest(req: Request): boolean {
  return verifyAdminToken(extractAdminToken(req));
}

function requireAdmin(req: Request, res: Response): boolean {
  if (isAdminRequest(req)) return true;
  res.status(401).json({ error: '请先输入镇长管理密码登录' });
  return false;
}

function extractAuthToken(req: Request): string {
  const header = req.headers['x-resident-token'];
  if (typeof header === 'string' && header.trim()) return header.trim();
  const cookieToken = req.cookies?.[COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) return cookieToken.trim();
  return '';
}

function buildGuessCandidates(gift: GiftBox, residents: Resident[]) {
  if (!gift.isAnonymous || !gift.openedAt || gift.guessResult) return undefined;
  const sender = residents.find((r) => r.id === gift.senderId);
  const others = residents.filter(
    (r) => r.id !== gift.senderId && r.id !== gift.claimedById
  );
  // Deterministic shuffle based on gift.id so candidates don't jump on reload
  let seed = 0;
  for (let i = 0; i < gift.id.length; i++) seed = (seed * 31 + gift.id.charCodeAt(i)) >>> 0;
  const shuffled = [...others].sort((a, b) => {
    const ha = (seed ^ a.id.charCodeAt(a.id.length - 1)) % 97;
    const hb = (seed ^ b.id.charCodeAt(b.id.length - 1)) % 97;
    return ha - hb;
  });
  const pool: Resident[] = [];
  if (sender) pool.push(sender);
  for (const r of shuffled) {
    if (pool.length >= 3) break;
    pool.push(r);
  }
  pool.sort((a, b) => a.nickname.localeCompare(b.nickname, 'zh-CN'));
  return pool.map((r) => ({
    id: r.id,
    nickname: r.nickname,
    avatarUrl: r.avatarUrl,
    checkinCity: r.checkinCity,
  }));
}

function sanitizeGift(gift: GiftBox, viewerId: string | null, residents: Resident[]): GiftBox {
  const isSender = Boolean(viewerId && gift.senderId === viewerId);
  const isRevealed = Boolean(gift.guessResult);
  if (gift.isAnonymous && !isSender && !isRevealed) {
    return {
      ...gift,
      senderId: null,
      senderName: '神秘圣诞老人',
      guessCandidates: buildGuessCandidates(gift, residents),
    };
  }
  return gift;
}

const VALID_STYLES = new Set<HouseStyle>(TOWN_CONFIG.houseStyles.map((s) => s.id));

const MIME_EXT_MAP: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'audio/webm': 'webm',
  'audio/mp4': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/ogg': 'ogg',
};

export function createApiRouter(store: TownStore): Router {
  const router = Router();

  const getViewer = async (req: Request) => store.getResidentByAuthToken(extractAuthToken(req));

  router.get('/events', (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    realtimeHub.addClient(res);
    req.on('close', () => realtimeHub.removeClient(res));
  });

  router.get('/town', async (req: Request, res: Response) => {
    try {
      const [town, residents, visits, treeMessages, giftsRaw, memories, masterInviteToken, viewer] =
        await Promise.all([
          store.getTown(),
          store.listResidents(),
          store.listVisits(),
          store.listTreeMessages(),
          store.listGiftsRaw(),
          store.listMemories(),
          store.getMasterInviteToken(),
          getViewer(req),
        ]);

      const viewerId = viewer?.id ?? null;
      const hiddenVisitorHouseIds = new Set(
        residents.filter((r) => r.showVisitors === false && r.id !== viewerId).map((r) => r.id)
      );
      const visibleVisits = visits.filter((v) => !hiddenVisitorHouseIds.has(v.houseResidentId));
      const snapshot: TownSnapshot = {
        town,
        residents,
        visits: visibleVisits,
        treeMessages,
        gifts: giftsRaw.map((g) => sanitizeGift(g, viewerId, residents)),
        memories,
        geoStats: computeTownGeoStats(residents),
        storageMode: store.mode,
        masterInviteToken,
      };
      res.json(snapshot);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || '加载小镇数据失败' });
    }
  });

  router.get('/me', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      res.json({ resident: viewer });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/auth/recover', async (req: Request, res: Response) => {
    try {
      const nickname = String(req.body?.nickname || '').trim();
      const pin = String(req.body?.pin || '').trim();
      if (!nickname || !pin) {
        res.status(400).json({ error: '请输入昵称和4位个人暗号' });
        return;
      }
      const result = await store.recoverResidentByPin(nickname, pin);
      if (!result) {
        res.status(404).json({ error: '未找到匹配的居民或暗号不正确' });
        return;
      }
      res.cookie(COOKIE_NAME, result.authToken, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 * 120,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/location/resolve', async (req: Request, res: Response) => {
    try {
      const mode = req.body?.mode === 'browser' ? 'browser' : 'ip';
      let loc: LocationInfo;
      if (mode === 'browser') {
        loc = await resolveLocationByCoords(Number(req.body?.lat), Number(req.body?.lng));
      } else {
        loc = await resolveLocationByIp(req);
      }
      res.json({ location: loc });
    } catch (err) {
      res.status(503).json({
        error: (err as Error).message || '暂时无法自动定位到城市',
      });
    }
  });

  router.get('/location/search', async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q || '').trim().slice(0, 60);
      const results = await searchPlaces(q);
      res.json({ results });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || '地点搜索失败' });
    }
  });

  router.get('/invites/:token', async (req: Request, res: Response) => {
    try {
      const token = String(req.params.token || '');
      const [invite, town, residents] = await Promise.all([
        store.getInvite(token),
        store.getTown(),
        store.listResidents(),
      ]);
      if (!invite) {
        res.status(404).json({ error: '这封邀请信似乎已经失效或不存在啦' });
        return;
      }
      const stage = getTreeStage(residents.length);
      res.json({
        ...invite,
        townName: town.name,
        residentCount: residents.length,
        targetResidentCount: town.targetResidentCount,
        treeStageName: stage.name,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/invites', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const residents = await store.listResidents();
      if (!viewer && residents.length > 0) {
        res.status(401).json({ error: '先在小镇安家，就可以向更多朋友发送专属邀请信啦' });
        return;
      }
      const customNote = String(req.body?.customNote || '').trim();
      const invite = await store.createInvite({
        inviterResidentId: viewer?.id ?? null,
        inviterName: viewer?.nickname ?? '镇长',
        customNote: customNote || '我在圣诞树旁边给你留了一个暖暖的位置，快来放一栋属于你的小屋吧！',
        maxUses: 20,
      });
      res.status(201).json({ invite });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/upload', async (req: Request, res: Response) => {
    try {
      const dataUrl = String(req.body?.dataUrl || '');
      const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
      if (!match) {
        res.status(400).json({ error: '无效的文件格式' });
        return;
      }
      const mimeType = match[1].toLowerCase().split(';')[0];
      const ext = MIME_EXT_MAP[mimeType];
      if (!ext) {
        res.status(400).json({ error: '不支持的文件类型（支持 JPG/PNG/WebP/GIF 与常见语音）' });
        return;
      }
      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > SERVER_CONFIG.maxUploadBytes) {
        res.status(413).json({ error: '文件太大啦，请上传 3MB 以内的照片或短语音' });
        return;
      }
      const url = await store.saveMedia(buffer, ext, mimeType);
      res.json({ url });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.post('/residents', async (req: Request, res: Response) => {
    try {
      const town = await store.getTown();
      if (town.registrationLocked) {
        res.status(403).json({ error: '镇长已暂时关闭新居民入驻，请联系镇长开启后再来安家哦！' });
        return;
      }
      const body = req.body || {};
      const nickname = String(body.nickname || '').trim();
      if (!nickname) {
        res.status(400).json({ error: '请填写你的昵称' });
        return;
      }
      const realName = String(body.realName || '').trim();
      if (!realName) {
        res.status(400).json({ error: '请填写真实姓名\\昵称（如公子、jjgg、大伟哥...等，乱填会销号！！！）' });
        return;
      }
      const houseStyle = body.houseStyle as HouseStyle;
      if (!VALID_STYLES.has(houseStyle)) {
        res.status(400).json({ error: '请选择一种有效的房屋风格' });
        return;
      }
      const rawLoc = body.location as Partial<LocationInfo> | undefined;
      if (!rawLoc || !rawLoc.city) {
        res.status(400).json({ error: '请先完成城市位置共享再安家哦' });
        return;
      }
      const norm = normalizeCity(rawLoc.country || '中国', rawLoc.province || '', rawLoc.city || '');
      const location: LocationInfo = {
        ...norm,
        cityLat: Math.round(Number(rawLoc.cityLat || 0) * 10) / 10,
        cityLng: Math.round(Number(rawLoc.cityLng || 0) * 10) / 10,
        source: rawLoc.source === 'browser' || rawLoc.source === 'manual' ? rawLoc.source : 'ip',
      };

      let inviterId: string | null = null;
      let inviterName: string | null = null;
      const inviteToken = typeof body.inviteToken === 'string' ? body.inviteToken.trim() : '';
      if (inviteToken) {
        const invite = await store.getInvite(inviteToken);
        if (invite) {
          inviterId = invite.inviterResidentId;
          inviterName = invite.inviterName;
        }
      }

      const { resident, authToken } = await store.createResident({
        nickname,
        realName,
        avatarUrl: body.avatarUrl || body.photoUrl || null,
        inviterId,
        inviterName,
        houseStyle,
        ringIndex: Number(body.ringIndex || 0),
        slotIndex: Number(body.slotIndex || 0),
        frontDecor: (body.frontDecor || 'snowman') as DoorDecor,
        photoUrl: body.photoUrl || null,
        photoCaption: String(body.photoCaption || ''),
        bioMessage: String(body.bioMessage || ''),
        posterQuote: String(body.posterQuote || ''),
        location,
        recoveryPin: body.recoveryPin ? String(body.recoveryPin).trim() : undefined,
        inviteToken,
        showVisitors: body.showVisitors !== false,
      });

      if (inviteToken) await store.consumeInvite(inviteToken);

      res.cookie(COOKIE_NAME, authToken, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 24 * 120,
      });

      realtimeHub.broadcast('resident_joined', {
        residentId: resident.id,
        nickname: resident.nickname,
        checkinCity: resident.checkinCity,
        residentNumber: resident.residentNumber,
      });
      res.status(201).json({ resident, authToken });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.patch('/residents/me', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      if (!viewer) {
        res.status(401).json({ error: '请先登录或入住小镇' });
        return;
      }
      const body = req.body || {};
      const updated = await store.updateResident(viewer.id, {
        nickname: body.nickname,
        realName: body.realName,
        avatarUrl: body.avatarUrl,
        houseStyle: body.houseStyle && VALID_STYLES.has(body.houseStyle) ? body.houseStyle : undefined,
        frontDecor: body.frontDecor,
        photoUrl: body.photoUrl,
        photoCaption: body.photoCaption,
        bioMessage: body.bioMessage,
        posterQuote: body.posterQuote,
        showVisitors: body.showVisitors !== undefined ? Boolean(body.showVisitors) : undefined,
      });
      realtimeHub.broadcast('resident_updated', { residentId: updated.id, nickname: updated.nickname });
      res.json({ resident: updated });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/residents/me/mailbox/read', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      if (!viewer) {
        res.status(401).json({ error: '请先登录或入住小镇' });
        return;
      }
      const updated = await store.markMailboxRead(viewer.id);
      realtimeHub.broadcast('mailbox_read', { residentId: viewer.id });
      res.json({ resident: updated });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/visits', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const houseResidentId = String(req.body?.houseResidentId || '');
      if (!houseResidentId) {
        res.status(400).json({ error: '缺少目标小屋信息' });
        return;
      }
      const target = await store.getResidentById(houseResidentId);
      if (!target) {
        res.status(404).json({ error: '这栋小屋不存在' });
        return;
      }
      const doorstepAction = (req.body?.doorstepAction || null) as DoorstepAction | null;
      const doorstepNote = req.body?.doorstepNote ? String(req.body.doorstepNote).trim() : null;
      const visitorName = viewer?.nickname || String(req.body?.visitorName || '路过的雪夜访客').slice(0, 20);
      const visitorCity = viewer?.checkinCity || (req.body?.visitorCity ? String(req.body.visitorCity) : null);

      let updatedResident = target;
      if (doorstepAction || doorstepNote) {
        const footprintCoords = Array.isArray(req.body?.footprintCoords) ? req.body.footprintCoords : undefined;
        const resAfter = await store.applyDoorstepEffect(
          houseResidentId,
          doorstepAction,
          doorstepNote,
          visitorName,
          footprintCoords
        );
        if (resAfter) updatedResident = resAfter;
        realtimeHub.broadcast('house_effect', {
          houseResidentId,
          houseOwnerName: target.nickname,
          visitorName,
          doorstepAction,
          hasNote: Boolean(doorstepNote),
        });
      }

      const isSelf = Boolean(viewer && viewer.id === houseResidentId);
      const visit = isSelf
        ? null
        : await store.logVisit({
            houseResidentId,
            visitorResidentId: viewer?.id ?? null,
            visitorName,
            visitorAvatar: viewer?.avatarUrl ?? null,
            visitorCity,
            doorstepAction,
            doorstepNote,
          });
      if (visit) {
        realtimeHub.broadcast('visit_logged', {
          houseResidentId,
          houseOwnerName: target.nickname,
          visitorName,
          doorstepAction,
        });
      }
      res.json({ visit, resident: updatedResident });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/tree/messages', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const content = String(req.body?.content || '').trim();
      if (!content) {
        res.status(400).json({ error: '写一句你想挂在圣诞树上的话吧' });
        return;
      }
      const msg = await store.createTreeMessage({
        authorId: viewer?.id ?? null,
        authorName: viewer?.nickname || String(req.body?.authorName || '匿名朋友').slice(0, 20),
        authorAvatar: viewer?.avatarUrl ?? null,
        ornamentType: (req.body?.ornamentType || 'snow_globe') as OrnamentType,
        memoryTag: String(req.body?.memoryTag || ''),
        content,
        imageUrl: req.body?.imageUrl || null,
        unlockAt: req.body?.unlockAt || null,
      });
      realtimeHub.broadcast('message_added', { id: msg.id, authorName: msg.authorName });
      res.status(201).json({ message: msg });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/tree/messages/:id/react', async (req: Request, res: Response) => {
    try {
      const stickerId = String(req.body?.stickerId || '').trim();
      if (!stickerId) {
        res.status(400).json({ error: '缺少贴纸类型' });
        return;
      }
      const msg = await store.reactTreeMessage(String(req.params.id), stickerId);
      if (!msg) {
        res.status(404).json({ error: '留言不存在' });
        return;
      }
      realtimeHub.broadcast('message_reacted', { id: msg.id, stickerId });
      res.json({ message: msg });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/gifts', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const residents = await store.listResidents();
      const body = req.body || {};
      const giftType = body.giftType as GiftType;
      if (!['coupon', 'memory_capsule', 'courtyard_decor'].includes(giftType)) {
        res.status(400).json({ error: '请选择一种礼物类型' });
        return;
      }
      const recipientId = body.recipientId ? String(body.recipientId) : null;
      const recipient = recipientId ? residents.find((r) => r.id === recipientId) : null;

      const rawGift = await store.createGift({
        senderId: viewer?.id ?? null,
        senderName: viewer?.nickname || String(body.senderName || '神秘朋友').slice(0, 20),
        recipientId: recipient?.id ?? null,
        recipientName: recipient?.nickname ?? null,
        isAnonymous: Boolean(body.isAnonymous),
        secretHint: body.secretHint ? String(body.secretHint) : null,
        boxStyle: (body.boxStyle || 'crimson') as BoxStyle,
        giftType,
        payload: (body.payload || {}) as GiftPayload,
      });

      const sanitized = sanitizeGift(rawGift, viewer?.id ?? null, residents);
      realtimeHub.broadcast('gift_added', {
        id: rawGift.id,
        recipientName: rawGift.recipientName,
        isAnonymous: rawGift.isAnonymous,
      });
      res.status(201).json({ gift: sanitized });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/gifts/pool/draw', async (req: Request, res: Response) => {
    try {
      if (!requireAdmin(req, res)) return;
      const result = await store.drawGiftPool();
      realtimeHub.broadcast('pool_drawn', {
        drawnCount: result.drawnCount,
        drawnAt: result.drawnAt,
      });
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/gifts/pool/reset', async (req: Request, res: Response) => {
    try {
      if (!requireAdmin(req, res)) return;
      const town = await store.resetGiftPool();
      realtimeHub.broadcast('pool_reset', { giftPoolRound: town.giftPoolRound });
      res.json({ town });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/gifts/:id/open', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const residents = await store.listResidents();
      const opened = await store.openGift(
        String(req.params.id),
        viewer,
        req.body?.guestName ? String(req.body.guestName) : undefined
      );

      // If it's a courtyard decor gift, actually place it in the recipient's 3D yard!
      if (opened.giftType === 'courtyard_decor' && opened.payload.decorType && opened.claimedById) {
        await store.addCourtyardDecor(opened.claimedById, {
          type: opened.payload.decorType,
          fromName: opened.isAnonymous && !opened.guessResult ? '神秘圣诞老人' : opened.senderName,
          giftId: opened.id,
        });
      }

      const sanitized = sanitizeGift(opened, viewer?.id ?? null, residents);
      realtimeHub.broadcast('gift_opened', {
        id: opened.id,
        claimedByName: opened.claimedByName,
        giftType: opened.giftType,
      });
      res.json({ gift: sanitized });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/gifts/:id/guess', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const guessedResidentId = String(req.body?.guessedResidentId || '');
      const residents = await store.listResidents();
      const guessed = residents.find((r) => r.id === guessedResidentId);
      if (!guessed) {
        res.status(400).json({ error: '请选择一位小镇居民' });
        return;
      }
      const { gift, correct, revealedSenderName } = await store.guessGiftSender(
        String(req.params.id),
        guessedResidentId,
        guessed.nickname
      );
      if (gift.giftType === 'courtyard_decor' && gift.payload.decorType && gift.claimedById) {
        await store.addCourtyardDecor(gift.claimedById, {
          type: gift.payload.decorType,
          fromName: revealedSenderName,
          giftId: gift.id,
        });
      }
      realtimeHub.broadcast('gift_guessed', { id: gift.id, correct, revealedSenderName });
      res.json({
        gift: sanitizeGift(gift, viewer?.id ?? null, residents),
        correct,
        revealedSenderName,
        secretHint: gift.secretHint,
      });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  router.post('/memories', async (req: Request, res: Response) => {
    try {
      const viewer = await getViewer(req);
      const title = String(req.body?.title || '').trim();
      if (!title) {
        res.status(400).json({ error: '请填写回忆标题' });
        return;
      }
      const rawLat = req.body?.locationLat;
      const rawLng = req.body?.locationLng;
      const locationLat =
        rawLat !== null && rawLat !== undefined && rawLat !== '' && Number.isFinite(Number(rawLat))
          ? Math.max(-90, Math.min(90, Number(rawLat)))
          : null;
      const locationLng =
        rawLng !== null && rawLng !== undefined && rawLng !== '' && Number.isFinite(Number(rawLng))
          ? Math.max(-180, Math.min(180, Number(rawLng)))
          : null;
      const locationName = req.body?.locationName ? String(req.body.locationName).trim().slice(0, 80) : null;
      const locationCity = req.body?.locationCity ? String(req.body.locationCity).trim().slice(0, 40) : null;

      const memory = await store.createMemory({
        authorId: viewer?.id ?? null,
        authorName: viewer?.nickname || String(req.body?.authorName || '小镇居民').slice(0, 20),
        memoryDate: String(req.body?.memoryDate || new Date().toISOString().slice(0, 10)),
        title,
        story: String(req.body?.story || ''),
        imageUrl: req.body?.imageUrl || null,
        locationName,
        locationCity,
        locationLat,
        locationLng,
      });
      realtimeHub.broadcast('memory_added', { id: memory.id, authorName: memory.authorName });
      res.status(201).json({ memory });
    } catch (err) {
      const msg = (err as Error).message || '';
      const status = msg.includes('全部住满') || msg.includes('占领') ? 409 : 400;
      res.status(status).json({ error: msg });
    }
  });

  // =====================================================================
  // Independent Mayor Admin Console API (Password-based, unbound from house)
  // =====================================================================
  router.get('/admin/status', (req: Request, res: Response) => {
    res.json({ isAdmin: isAdminRequest(req) });
  });

  router.post('/admin/login', (req: Request, res: Response) => {
    const password = String(req.body?.password || '');
    if (!password.trim() || !verifyAdminPassword(password)) {
      res.status(401).json({ error: '镇长管理密码不正确，请重新输入' });
      return;
    }
    const adminToken = issueAdminToken();
    res.cookie(ADMIN_COOKIE_NAME, adminToken, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 24 * 30,
    });
    res.json({ ok: true, adminToken });
  });

  router.post('/admin/logout', (_req: Request, res: Response) => {
    res.clearCookie(ADMIN_COOKIE_NAME);
    res.json({ ok: true });
  });

  router.patch('/admin/town', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const town = await store.updateTownSettings({
        name: req.body?.name !== undefined ? String(req.body.name) : undefined,
        announcement: req.body?.announcement !== undefined ? String(req.body.announcement || '') : undefined,
        registrationLocked:
          req.body?.registrationLocked !== undefined ? Boolean(req.body.registrationLocked) : undefined,
      });
      realtimeHub.broadcast('town_updated', {
        name: town.name,
        announcement: town.announcement ?? null,
        registrationLocked: Boolean(town.registrationLocked),
      });
      res.json({ town });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/admin/celebrate', (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    const message = String(req.body?.message || '镇长点亮了全镇圣诞烟花庆典！').trim().slice(0, 60);
    realtimeHub.broadcast('admin_celebrate', { message });
    res.json({ ok: true });
  });

  router.post('/admin/invites/reset', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const invite = await store.resetMasterInvite(
        req.body?.customNote ? String(req.body.customNote) : undefined
      );
      realtimeHub.broadcast('town_updated', { inviteReset: true });
      res.json({ invite });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  router.delete('/admin/residents/:id', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const deleted = await store.deleteResident(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: '未找到该居民' });
        return;
      }
      realtimeHub.broadcast('resident_removed', {
        residentId: deleted.id,
        nickname: deleted.nickname,
      });
      res.json({ deleted });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/admin/residents/:id/reset-pin', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const pin = String(req.body?.pin || '').trim();
      if (pin.length < 4 || pin.length > 12) {
        res.status(400).json({ error: '新暗号长度需在 4 到 12 位之间' });
        return;
      }
      const updated = await store.resetResidentPin(String(req.params.id), pin);
      if (!updated) {
        res.status(404).json({ error: '未找到该居民' });
        return;
      }
      res.json({ resident: updated });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.post('/admin/residents/:id/move', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const ringIndex = Number(req.body?.ringIndex);
      const slotIndex = Number(req.body?.slotIndex);
      const updated = await store.moveResidentSlot(String(req.params.id), ringIndex, slotIndex);
      realtimeHub.broadcast('resident_updated', {
        residentId: updated.id,
        nickname: updated.nickname,
      });
      res.json({ resident: updated });
    } catch (err) {
      const msg = (err as Error).message || '';
      res.status(msg.includes('占领') ? 409 : 400).json({ error: msg });
    }
  });

  router.delete('/admin/messages/:id', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const ok = await store.deleteTreeMessage(String(req.params.id));
      if (!ok) {
        res.status(404).json({ error: '未找到该留言' });
        return;
      }
      realtimeHub.broadcast('content_deleted', { kind: 'message', id: req.params.id });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.delete('/admin/memories/:id', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const ok = await store.deleteMemory(String(req.params.id));
      if (!ok) {
        res.status(404).json({ error: '未找到该回忆' });
        return;
      }
      realtimeHub.broadcast('content_deleted', { kind: 'memory', id: req.params.id });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.delete('/admin/gifts/:id', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const ok = await store.deleteGift(String(req.params.id));
      if (!ok) {
        res.status(404).json({ error: '未找到该礼盒' });
        return;
      }
      realtimeHub.broadcast('content_deleted', { kind: 'gift', id: req.params.id });
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: (err as Error).message });
    }
  });

  router.get('/admin/backup', async (req: Request, res: Response) => {
    if (!requireAdmin(req, res)) return;
    try {
      const [town, masterInviteToken, residents, visits, treeMessages, gifts, memories] =
        await Promise.all([
          store.getTown(),
          store.getMasterInviteToken(),
          store.listResidents(),
          store.listVisits(),
          store.listTreeMessages(),
          store.listGiftsRaw(),
          store.listMemories(),
        ]);
      res.json({
        exportedAt: new Date().toISOString(),
        town,
        masterInviteToken,
        residents,
        visits,
        treeMessages,
        gifts,
        memories,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  return router;
}
