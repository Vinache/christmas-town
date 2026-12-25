export type HouseRegionGroup = 'china_mainland' | 'hkmotw' | 'japan' | 'global';

export type HouseStyle =
  | 'guangdong'
  | 'hunan'
  | 'jiangsu'
  | 'shanghai'
  | 'shandong'
  | 'wuhan'
  | 'beijing'
  | 'hongkong'
  | 'macau'
  | 'taiwan'
  | 'tokyo'
  | 'osaka'
  | 'kyoto'
  | 'sapporo'
  | 'south_china'
  | 'jiangnan'
  | 'north_china'
  | 'japan'
  | 'korea'
  | 'europe'
  | 'north_america';

export type DoorDecor = 'snowman' | 'lantern' | 'mailbox' | 'mulled_wine' | 'pine_wreath';

export type CourtyardDecor =
  | 'mulled_wine_cart'
  | 'mini_hotpot'
  | 'daydream_snowman'
  | 'glowing_reindeer'
  | 'lucky_cat'
  | 'guitar_campfire';

export type OrnamentType =
  | 'snow_globe'
  | 'gingerbread'
  | 'vintage_ticket'
  | 'star_wish'
  | 'mini_polaroid'
  | 'christmas_bell'
  | 'candy_cane'
  | 'crystal_snowflake'
  | 'mini_gift_box'
  | 'warm_lantern';

export type GiftType = 'coupon' | 'memory_capsule' | 'courtyard_decor';

export type BoxStyle = 'crimson' | 'emerald' | 'champagne' | 'ice_blue' | 'rose_gold';

export type DoorstepAction = 'sweep_snow' | 'add_firewood' | 'footprints';

export type LocationSource = 'ip' | 'browser' | 'manual';

export interface LocationInfo {
  country: string;
  province: string;
  city: string;
  cityLat: number;
  cityLng: number;
  source: LocationSource;
}

export interface Town {
  id: string;
  name: string;
  targetResidentCount: number;
  giftPoolDrawnAt: string | null;
  giftPoolRound: number;
  announcement?: string | null;
  registrationLocked?: boolean;
  createdAt: string;
}

export interface InviteInfo {
  token: string;
  inviterResidentId: string | null;
  inviterName: string;
  customNote: string;
  maxUses: number;
  usedCount: number;
  expiresAt: string | null;
  createdAt: string;
  // Returned on preview endpoint
  townName?: string;
  residentCount?: number;
  targetResidentCount?: number;
  treeStageName?: string;
}

export interface MailboxNote {
  id: string;
  authorName: string;
  note: string;
  createdAt: string;
  read: boolean;
}

export interface FootprintCoord {
  x: number;
  z: number;
  angle: number;
  isLeft: boolean;
}

export interface HouseDoorstepState {
  snowSweptAt: string | null;
  firewoodAddedAt: string | null;
  footprintsAt: string | null;
  footprintCoords: FootprintCoord[];
  mailboxNotes: MailboxNote[];
}

export interface Resident {
  id: string;
  nickname: string;
  realName: string;
  avatarUrl: string | null;
  inviterId: string | null;
  inviterName: string | null;
  houseStyle: HouseStyle;
  ringIndex: number;
  slotIndex: number;
  frontDecor: DoorDecor;
  courtyardDecors: Array<{
    type: CourtyardDecor;
    fromName: string;
    giftId: string;
  }>;
  photoUrl: string | null;
  photoCaption: string;
  bioMessage: string;
  posterQuote: string;
  checkinCountry: string;
  checkinProvince: string;
  checkinCity: string;
  cityLat: number;
  cityLng: number;
  locationSource: LocationSource;
  residentNumber: number;
  showVisitors: boolean;
  doorstepState: HouseDoorstepState;
  createdAt: string;
}

export interface VisitLog {
  id: string;
  houseResidentId: string;
  visitorResidentId: string | null;
  visitorName: string;
  visitorAvatar: string | null;
  visitorCity: string | null;
  visitCount: number;
  doorstepAction: DoorstepAction | null;
  doorstepNote: string | null;
  lastVisitedAt: string;
}

export interface TreeAnchor {
  theta: number;
  heightRatio: number;
  radiusOffset: number;
}

export interface TreeMessage {
  id: string;
  authorId: string | null;
  authorName: string;
  authorAvatar: string | null;
  ornamentType: OrnamentType;
  memoryTag: string;
  content: string;
  imageUrl: string | null;
  unlockAt: string | null;
  reactions: Record<string, number>;
  treeAnchor: TreeAnchor;
  createdAt: string;
}

export interface GiftPayload {
  // coupon
  couponTitle?: string;
  couponRule?: string;
  couponCode?: string;
  // memory_capsule
  note?: string;
  imageUrl?: string | null;
  audioUrl?: string | null;
  songTitle?: string;
  clue?: string;
  // courtyard_decor
  decorType?: CourtyardDecor;
  decorNote?: string;
}

export interface GuessResult {
  guessedResidentId: string;
  guessedName: string;
  correct: boolean;
  revealedSenderId: string | null;
  revealedSenderName: string;
  guessedAt: string;
}

export interface GiftBox {
  id: string;
  senderId: string | null;
  senderName: string;
  recipientId: string | null;
  recipientName: string | null;
  isAnonymous: boolean;
  secretHint: string | null;
  boxStyle: BoxStyle;
  giftType: GiftType;
  payload: GiftPayload;
  claimedById: string | null;
  claimedByName: string | null;
  openedAt: string | null;
  guessResult: GuessResult | null;
  guessCandidates?: Array<{ id: string; nickname: string; avatarUrl: string | null; checkinCity: string }>;
  createdAt: string;
}

export interface PlaceSearchResult {
  name: string;
  city: string;
  country: string;
  fullLabel: string;
  lat: number;
  lng: number;
}

export interface MemoryLocation {
  locationName: string;
  locationCity: string;
  locationLat: number | null;
  locationLng: number | null;
}

export interface MemoryItem {
  id: string;
  authorId: string | null;
  authorName: string;
  memoryDate: string;
  title: string;
  story: string;
  imageUrl: string | null;
  locationName?: string | null;
  locationCity?: string | null;
  locationLat?: number | null;
  locationLng?: number | null;
  createdAt: string;
}

export interface GeoStats {
  uniqueCities: number;
  cities: string[];
  totalSpanKm: number;
}

export interface GalaxyPhotoItem {
  id: string;
  imageUrl: string;
  title: string;
  caption: string;
  authorName: string;
  authorRealName?: string;
  city?: string;
  date: string;
  sourceLabel: string;
}

export interface TownSnapshot {
  town: Town;
  residents: Resident[];
  visits: VisitLog[];
  treeMessages: TreeMessage[];
  gifts: GiftBox[];
  memories: MemoryItem[];
  geoStats: GeoStats;
  storageMode: 'local' | 'supabase';
  masterInviteToken: string;
}

export type RealtimeEventType =
  | 'connected'
  | 'resident_joined'
  | 'resident_updated'
  | 'visit_logged'
  | 'house_effect'
  | 'mailbox_read'
  | 'message_added'
  | 'message_reacted'
  | 'gift_added'
  | 'gift_opened'
  | 'gift_guessed'
  | 'pool_drawn'
  | 'pool_reset'
  | 'memory_added'
  | 'town_updated'
  | 'resident_removed'
  | 'content_deleted'
  | 'admin_celebrate';

export interface RealtimeEvent {
  type: RealtimeEventType;
  payload: Record<string, unknown>;
  timestamp: string;
}

export interface PhotoScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
  rotateDeg: number;
}
