import type {
  BoxStyle,
  CourtyardDecor,
  DoorDecor,
  HouseRegionGroup,
  HouseStyle,
  LocationInfo,
  OrnamentType,
} from '../types/town.js';

export interface TreeStageConfig {
  stage: number;
  minResidents: number;
  name: string;
  subtitle: string;
  height: number;
  baseRadius: number;
  tierCount: number;
  fairyLightCount: number;
  starScale: number;
  stardustOpacity: number;
  fireworkIntervalSec: number;
  ambientGlowIntensity: number;
}

export const TOWN_CONFIG = {
  maxResidents: 20,
  targetResidents: 20,
  ring1Slots: 10,
  ring1Radius: 7.45,
  ring2Radius: 12.2,
  ring2SlotsPerRing: 10,
  islandRadius: 14.5,
  islandRadiusExpanded: 18.8,

  palette: {
    skyTop: '#070B16',
    skyMid: '#0F1A30',
    skyHorizon: '#1E3554',
    snowBase: '#DDE9F5',
    snowHighlight: '#F2F7FC',
    snowShadow: '#9AB3CC',
    amberWindow: '#FFB85C',
    amberWarm: '#FFE0A3',
    champagneGold: '#F6D07A',
    champagneSoft: '#FCE9B8',
    crimson: '#A83846',
    roseRed: '#C95B63',
    pineDark: '#1D4A43',
    pineMid: '#2E6B5E',
    iceCyan: '#6ED3D8',
    pearlPink: '#F5A3BE',
    pearlWhite: '#FFF8EE',
  },

  fireworkColorWeights: {
    iceCyan: 0.4,
    pearlPink: 0.3,
    champagneGold: 0.25,
    pearlWhite: 0.05,
  },

  camera: {
    overviewRadius: 21.5,
    overviewRadiusExpanded: 27.0,
    overviewPolar: 1.06,
    overviewTargetY: 1.5,
    minDistance: 6.5,
    maxDistance: 42,
    minPolar: 0.42,
    maxPolar: 1.38,
    autoRotateSpeed: 0.075,
    idleResumeMs: 3600,
    dragThresholdPx: 6,
  },

  treeStages: [
    {
      stage: 1,
      minResidents: 0,
      name: '初雪微光',
      subtitle: '第一盏灯已点亮，等待朋友围坐过来',
      height: 4.5,
      baseRadius: 1.85,
      tierCount: 4,
      fairyLightCount: 46,
      starScale: 0.68,
      stardustOpacity: 0.08,
      fireworkIntervalSec: 0,
      ambientGlowIntensity: 0.8,
    },
    {
      stage: 2,
      minResidents: 3,
      name: '炉火渐暖',
      subtitle: '丝带灯串悄然亮起，小镇开始热闹起来',
      height: 5.2,
      baseRadius: 2.1,
      tierCount: 5,
      fairyLightCount: 84,
      starScale: 0.84,
      stardustOpacity: 0.2,
      fireworkIntervalSec: 9,
      ambientGlowIntensity: 1.05,
    },
    {
      stage: 3,
      minResidents: 5,
      name: '星河满枝',
      subtitle: '小圈过半集结！晶莹挂球与微光烟花点缀夜空',
      height: 5.9,
      baseRadius: 2.35,
      tierCount: 6,
      fairyLightCount: 128,
      starScale: 1.0,
      stardustOpacity: 0.36,
      fireworkIntervalSec: 6,
      ambientGlowIntensity: 1.3,
    },
    {
      stage: 4,
      minResidents: 7,
      name: '绮梦流光',
      subtitle: '极光星尘环绕树冠，暖光映亮四周屋檐',
      height: 6.5,
      baseRadius: 2.55,
      tierCount: 7,
      fairyLightCount: 170,
      starScale: 1.15,
      stardustOpacity: 0.52,
      fireworkIntervalSec: 4.2,
      ambientGlowIntensity: 1.5,
    },
    {
      stage: 5,
      minResidents: 9,
      name: '十全十美 · 永恒圣诞夜',
      subtitle: '奇迹圣诞树完全盛放，愿我们年年岁岁都在这里',
      height: 7.2,
      baseRadius: 2.8,
      tierCount: 8,
      fairyLightCount: 225,
      starScale: 1.3,
      stardustOpacity: 0.72,
      fireworkIntervalSec: 2.9,
      ambientGlowIntensity: 1.75,
    },
    {
      stage: 6,
      minResidents: 15,
      name: '璀璨星城 · 极光圣诞夜',
      subtitle: '双环灯火共映银河，愿这份热闹岁岁相伴',
      height: 7.75,
      baseRadius: 3.0,
      tierCount: 9,
      fairyLightCount: 270,
      starScale: 1.42,
      stardustOpacity: 0.85,
      fireworkIntervalSec: 2.3,
      ambientGlowIntensity: 1.95,
    },
  ] as TreeStageConfig[],

  houseRegionTabs: [
    { id: 'all' as const, label: '全部风格' },
    { id: 'china_mainland' as const, label: '中国大陆' },
    { id: 'hkmotw' as const, label: '港澳台' },
    { id: 'japan' as const, label: '日本' },
    { id: 'global' as const, label: '韩国与欧美' },
  ],

  houseStyles: [
    {
      id: 'guangdong' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '广东',
      subtitle: '西关镬耳屋 · 广府趟拢门',
      detail: '标志性高耸镬耳山墙、青砖满洲窗、红漆趟拢门与红灯笼',
      accent: '#C86446',
      shortTag: '西关镬耳屋',
    },
    {
      id: 'hunan' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '湖南',
      subtitle: '湘西吊脚楼 · 飞檐木廊',
      detail: '高脚木柱台基、悬空美人靠回廊、双层翘角青瓦与暖灯',
      accent: '#B5683C',
      shortTag: '湘西吊脚楼',
    },
    {
      id: 'jiangsu' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '江苏',
      subtitle: '苏州园林亭榭 · 月洞花窗',
      detail: '粉墙黛瓦飞翘亭顶、圆形月洞花窗、美人靠与雪映寒池',
      accent: '#4E7B7D',
      shortTag: '苏式园林阁',
    },
    {
      id: 'shanghai' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '上海',
      subtitle: '老洋房石库门 · 巴洛克门头',
      detail: '青红清水砖墙、石雕半圆门头、黑漆铜环门与法式老虎窗',
      accent: '#B84C42',
      shortTag: '石库门洋房',
    },
    {
      id: 'shandong' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '山东',
      subtitle: '青岛红瓦黄墙 · 德式尖塔楼',
      detail: '鲜红陡坡瓦顶与尖顶角楼、奶油黄墙、花岗岩基座与暖窗',
      accent: '#C7583D',
      shortTag: '红瓦尖塔楼',
    },
    {
      id: 'wuhan' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '武汉',
      subtitle: '黄鹤楼飞檐重阁 · 金瓦朱柱',
      detail: '三层八角金黄琉璃飞檐、朱红廊柱、白玉栏杆与金顶宝刹',
      accent: '#D69838',
      shortTag: '黄鹤重阁',
    },
    {
      id: 'beijing' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '北京',
      subtitle: '京味四合院 · 朱门垂花门',
      detail: '灰砖筒瓦硬山顶、金钉朱红大门、彩绘垂花柱与石鼓门墩',
      accent: '#B83333',
      shortTag: '京味四合院',
    },
    {
      id: 'hongkong' as HouseStyle,
      regionGroup: 'hkmotw' as HouseRegionGroup,
      name: '香港',
      subtitle: '港风转角唐楼 · 霓虹招牌',
      detail: '复古弧形转角唐楼、骑楼铁闸、通花露台与发光双色霓虹牌',
      accent: '#E05286',
      shortTag: '港风唐楼',
    },
    {
      id: 'macau' as HouseStyle,
      regionGroup: 'hkmotw' as HouseRegionGroup,
      name: '澳门',
      subtitle: '葡式彩墙山花 · 蓝白花砖屋',
      detail: '薄荷绿与鹅黄外墙、巴洛克雕花山墙、绿百叶窗与葡国瓷砖',
      accent: '#3D9E8E',
      shortTag: '葡式彩墙屋',
    },
    {
      id: 'taiwan' as HouseStyle,
      regionGroup: 'hkmotw' as HouseRegionGroup,
      name: '台湾',
      subtitle: '九份山城茶楼 · 层叠红灯笼',
      detail: '阶梯石阶山城木楼、错落黑瓦坡顶与垂挂发光大红灯笼阵',
      accent: '#D9483B',
      shortTag: '九份茶楼',
    },
    {
      id: 'tokyo' as HouseStyle,
      regionGroup: 'japan' as HouseRegionGroup,
      name: '东京',
      subtitle: '浅草雷门町屋 · 朱门大灯笼',
      detail: '深木格子门面、朱红门框悬垂大红提灯、暖帘与星光尖饰',
      accent: '#D4403B',
      shortTag: '浅草町屋',
    },
    {
      id: 'osaka' as HouseStyle,
      regionGroup: 'japan' as HouseRegionGroup,
      name: '大阪',
      subtitle: '大阪城天守阁 · 绿瓦金鯱',
      detail: '倾斜巨石城垣、白墙黑漆顶层、碧绿铜瓦飞檐与金色鯱鉾',
      accent: '#4FA389',
      shortTag: '大阪天守阁',
    },
    {
      id: 'kyoto' as HouseStyle,
      regionGroup: 'japan' as HouseRegionGroup,
      name: '京都',
      subtitle: '祗园红壳町家 · 朱红鸟居',
      detail: '红壳格子木窗、桧皮深褐歇山顶、丸提灯与门前迷你朱红鸟居',
      accent: '#C85A32',
      shortTag: '京都町家',
    },
    {
      id: 'sapporo' as HouseStyle,
      regionGroup: 'japan' as HouseRegionGroup,
      name: '札幌',
      subtitle: '北海道红砖钟楼 · 尖顶雪屋',
      detail: '赤炼瓦红砖配白框、八角圆顶尖塔、发光大钟面与垂坠冰凌',
      accent: '#B84A39',
      shortTag: '札幌红砖楼',
    },
    {
      id: 'south_china' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '中国南方',
      subtitle: '闽南燕尾脊 · 岭南骑楼',
      detail: '红砖燕尾飞脊、三拱骑楼廊柱、彩色满洲窗与红灯笼',
      accent: '#C45B4D',
      shortTag: '闽南骑楼',
    },
    {
      id: 'jiangnan' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '中国江南',
      subtitle: '徽派三叠马头墙 · 粉墙黛瓦',
      detail: '阶梯马头墙、水墨黛瓦、月洞花窗与青石阶纸灯笼',
      accent: '#6F869B',
      shortTag: '徽派马头墙',
    },
    {
      id: 'north_china' as HouseStyle,
      regionGroup: 'china_mainland' as HouseRegionGroup,
      name: '中国北方',
      subtitle: '东北雪乡雪蘑菇 · 原木木刻楞',
      detail: '饱满雪蘑菇厚顶、原木榫角墙、冰凌、朱红大门与春联',
      accent: '#B54242',
      shortTag: '雪乡雪蘑菇',
    },
    {
      id: 'japan' as HouseStyle,
      regionGroup: 'japan' as HouseRegionGroup,
      name: '日本（白川乡）',
      subtitle: '白川乡合掌造 · 60°巨型人字顶',
      detail: '陡峭茅草厚雪顶、交错合掌木、障子暖窗与雪见石灯笼',
      accent: '#B98E5C',
      shortTag: '合掌造',
    },
    {
      id: 'korea' as HouseStyle,
      regionGroup: 'global' as HouseRegionGroup,
      name: '韩国',
      subtitle: '北村传统韩屋 · 青瓦飞檐木轩',
      detail: '舒展弧形青瓦歇山顶、花岗岩基台、木廊台与韩纸格栅门',
      accent: '#5C7C7A',
      shortTag: '北村韩屋',
    },
    {
      id: 'europe' as HouseStyle,
      regionGroup: 'global' as HouseRegionGroup,
      name: '欧洲',
      subtitle: '阿尔卑斯半木筋童话屋',
      detail: '二层挑出半木筋木梁、老虎窗、百叶窗、冬青花环与砖囱',
      accent: '#8B5E4A',
      shortTag: '半木筋屋',
    },
    {
      id: 'north_america' as HouseStyle,
      regionGroup: 'global' as HouseRegionGroup,
      name: '北美',
      subtitle: '维多利亚木屋 · 八角尖顶塔楼',
      detail: '八角尖顶塔楼、环绕白栏前廊、凸窗圣诞树与拐杖糖',
      accent: '#587898',
      shortTag: '维多利亚塔楼',
    },
  ],

  doorDecors: [
    { id: 'snowman' as DoorDecor, label: '迷你雪人', emoji: '⛄' },
    { id: 'lantern' as DoorDecor, label: '暖红灯笼', emoji: '🏮' },
    { id: 'mailbox' as DoorDecor, label: '复古邮筒', emoji: '📮' },
    { id: 'mulled_wine' as DoorDecor, label: '热红酒桌', emoji: '🍷' },
    { id: 'pine_wreath' as DoorDecor, label: '松枝花环', emoji: '🎄' },
  ],

  courtyardDecors: [
    { id: 'mulled_wine_cart' as CourtyardDecor, label: '热红酒小推车', desc: '肉桂与橙香在雪夜飘散', emoji: '🍷' },
    { id: 'mini_hotpot' as CourtyardDecor, label: '围炉小火锅', desc: '院子里也要热气腾腾', emoji: '🍲' },
    { id: 'daydream_snowman' as CourtyardDecor, label: '发呆小雪人', desc: '戴着围巾陪你望星星', emoji: '⛄' },
    { id: 'glowing_reindeer' as CourtyardDecor, label: '发光小麋鹿', desc: '替圣诞老人先到一步', emoji: '🦌' },
    { id: 'lucky_cat' as CourtyardDecor, label: '招财小猫咪', desc: '明年好运和暴富都给你', emoji: '🐱' },
    { id: 'guitar_campfire' as CourtyardDecor, label: '吉他小营火', desc: '随时开启深夜围炉夜话', emoji: '🎸' },
  ],

  ornamentTypes: [
    { id: 'snow_globe' as OrnamentType, label: '玻璃雪球', color: '#8EDEE2', emoji: '🔮' },
    { id: 'gingerbread' as OrnamentType, label: '姜饼人', color: '#C98A55', emoji: '🍪' },
    { id: 'vintage_ticket' as OrnamentType, label: '复古车票', color: '#E8C587', emoji: '🎫' },
    { id: 'star_wish' as OrnamentType, label: '星光许愿牌', color: '#F6D07A', emoji: '⭐' },
    { id: 'mini_polaroid' as OrnamentType, label: '迷你拍立得', color: '#F5A3BE', emoji: '📸' },
    { id: 'christmas_bell' as OrnamentType, label: '金铃铛', color: '#F0C05A', emoji: '🔔' },
    { id: 'candy_cane' as OrnamentType, label: '拐杖糖', color: '#E0626E', emoji: '🍬' },
    { id: 'crystal_snowflake' as OrnamentType, label: '冰晶雪花', color: '#AEEAF7', emoji: '❄️' },
    { id: 'mini_gift_box' as OrnamentType, label: '迷你礼盒', color: '#B54858', emoji: '🎁' },
    { id: 'warm_lantern' as OrnamentType, label: '复古提灯', color: '#FFB85C', emoji: '🏮' },
  ],

  memoryTags: [
    '#今年最离谱的共同瞬间',
    '#那次聚会/旅行名场面',
    '#一直没好意思当面夸你的话',
    '#给2027的我们立Flag',
    '#年度封神合影/表情包',
  ],

  reactionStickers: [
    { id: 'laugh', label: '笑死我了' },
    { id: 'touching', label: '狠狠破防' },
    { id: 'next_time', label: '下次必须去' },
    { id: 'screenshot', label: '已截图存证' },
  ],

  couponTemplates: [
    { title: '奶茶 / 咖啡随时报销券', rule: '任意一杯你点的，报销到底，不限糖度与加料。' },
    { title: '下次聚会免单一次券', rule: '凭此电子券在本年度任意一次小圈聚餐中免单一次。' },
    { title: '无条件陪聊 / 开黑通宵券', rule: '不管几点发消息，随叫随到，情绪价值拉满。' },
    { title: '专属摄影修图一条龙券', rule: '包揽一次出门拍照 + 精选精修，保证出片。' },
    { title: '免鸽一次免责金牌', rule: '临时犯懒想改期时出示此牌，免除一切口头吐槽。' },
  ],

  boxStyles: [
    { id: 'crimson' as BoxStyle, label: '复古酒红', body: '#A83846', ribbon: '#F6D07A' },
    { id: 'emerald' as BoxStyle, label: '寒夜松青', body: '#245B50', ribbon: '#FCE9B8' },
    { id: 'champagne' as BoxStyle, label: '香槟奶油', body: '#DFC592', ribbon: '#A83846' },
    { id: 'ice_blue' as BoxStyle, label: '冬夜冰蓝', body: '#4D7FA0', ribbon: '#FFF8EE' },
    { id: 'rose_gold' as BoxStyle, label: '玫瑰豆沙', body: '#B56B7A', ribbon: '#FCE9B8' },
  ],

  fallbackCities: [
    { country: '中国', province: '北京市', city: '北京市', cityLat: 39.9, cityLng: 116.4, source: 'manual' },
    { country: '中国', province: '上海市', city: '上海市', cityLat: 31.2, cityLng: 121.5, source: 'manual' },
    { country: '中国', province: '浙江省', city: '杭州市', cityLat: 30.3, cityLng: 120.2, source: 'manual' },
    { country: '中国', province: '广东省', city: '广州市', cityLat: 23.1, cityLng: 113.3, source: 'manual' },
    { country: '中国', province: '广东省', city: '深圳市', cityLat: 22.5, cityLng: 114.1, source: 'manual' },
    { country: '中国', province: '四川省', city: '成都市', cityLat: 30.6, cityLng: 104.1, source: 'manual' },
    { country: '中国', province: '重庆市', city: '重庆市', cityLat: 29.6, cityLng: 106.5, source: 'manual' },
    { country: '中国', province: '江苏省', city: '南京市', cityLat: 32.1, cityLng: 118.8, source: 'manual' },
    { country: '中国', province: '江苏省', city: '苏州市', cityLat: 31.3, cityLng: 120.6, source: 'manual' },
    { country: '中国', province: '湖北省', city: '武汉市', cityLat: 30.6, cityLng: 114.3, source: 'manual' },
    { country: '中国', province: '陕西省', city: '西安市', cityLat: 34.3, cityLng: 108.9, source: 'manual' },
    { country: '中国', province: '湖南省', city: '长沙市', cityLat: 28.2, cityLng: 112.9, source: 'manual' },
    { country: '中国', province: '福建省', city: '厦门市', cityLat: 24.5, cityLng: 118.1, source: 'manual' },
    { country: '中国', province: '天津市', city: '天津市', cityLat: 39.1, cityLng: 117.2, source: 'manual' },
    { country: '中国', province: '香港特别行政区', city: '香港', cityLat: 22.3, cityLng: 114.2, source: 'manual' },
    { country: '中国', province: '澳门特别行政区', city: '澳门', cityLat: 22.2, cityLng: 113.5, source: 'manual' },
    { country: '中国', province: '台湾省', city: '台北', cityLat: 25.0, cityLng: 121.5, source: 'manual' },
    { country: '中国', province: '山东省', city: '青岛市', cityLat: 36.1, cityLng: 120.4, source: 'manual' },
    { country: '中国', province: '山东省', city: '济南市', cityLat: 36.7, cityLng: 117.0, source: 'manual' },
    { country: '日本', province: '东京都', city: '东京', cityLat: 35.7, cityLng: 139.7, source: 'manual' },
    { country: '日本', province: '大阪府', city: '大阪', cityLat: 34.7, cityLng: 135.5, source: 'manual' },
    { country: '日本', province: '京都府', city: '京都', cityLat: 35.0, cityLng: 135.8, source: 'manual' },
    { country: '日本', province: '北海道', city: '札幌', cityLat: 43.1, cityLng: 141.4, source: 'manual' },
    { country: '韩国', province: '首尔特别市', city: '首尔', cityLat: 37.6, cityLng: 127.0, source: 'manual' },
    { country: '英国', province: '英格兰', city: '伦敦', cityLat: 51.5, cityLng: -0.1, source: 'manual' },
    { country: '加拿大', province: '不列颠哥伦比亚省', city: '温哥华', cityLat: 49.3, cityLng: -123.1, source: 'manual' },
    { country: '美国', province: '纽约州', city: '纽约', cityLat: 40.7, cityLng: -74.0, source: 'manual' },
  ] as LocationInfo[],
};

export function getTreeStage(residentCount: number): TreeStageConfig {
  const stages = TOWN_CONFIG.treeStages;
  let current = stages[0];
  for (const s of stages) {
    if (residentCount >= s.minResidents) {
      current = s;
    }
  }
  return current;
}

export function getHouseStyleMeta(style: HouseStyle) {
  return TOWN_CONFIG.houseStyles.find((s) => s.id === style) ?? TOWN_CONFIG.houseStyles[5];
}

export function getCourtyardDecorMeta(decor: CourtyardDecor) {
  return TOWN_CONFIG.courtyardDecors.find((d) => d.id === decor) ?? TOWN_CONFIG.courtyardDecors[0];
}

export function getOrnamentMeta(type: OrnamentType) {
  return TOWN_CONFIG.ornamentTypes.find((o) => o.id === type) ?? TOWN_CONFIG.ornamentTypes[0];
}

export function getBoxStyleMeta(style: BoxStyle) {
  return TOWN_CONFIG.boxStyles.find((b) => b.id === style) ?? TOWN_CONFIG.boxStyles[0];
}

export function getSlotPosition(ringIndex: number, slotIndex: number): {
  x: number;
  z: number;
  angle: number;
} {
  if (ringIndex === 0) {
    const count = TOWN_CONFIG.ring1Slots;
    const angle = (slotIndex / count) * Math.PI * 2 - Math.PI / 2;
    const r = TOWN_CONFIG.ring1Radius;
    return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, angle };
  }
  const count = TOWN_CONFIG.ring2SlotsPerRing;
  const r = TOWN_CONFIG.ring2Radius + (ringIndex - 1) * 3.6;
  const stagger = Math.PI / count;
  const angle = (slotIndex / count) * Math.PI * 2 - Math.PI / 2 + stagger;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r, angle };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatCityLabel(country: string, city: string): string {
  if (!country) return city || '未知城市';
  if (!city) return country;
  if (country === city) return country;
  return `${country} · ${city}`;
}

export function formatCnDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${y}年${m}月${day}日 ${hh}:${mm}`;
}
