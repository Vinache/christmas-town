import type { DoorstepAction, HouseStyle } from '../types/town';

export type HouseRitualFxType =
  | 'auto_broom_sweep'
  | 'chimney_heart_smoke'
  | 'snow_bootprints_walk'
  | 'floating_red_lanterns'
  | 'neon_pulse_show'
  | 'golden_cranes_orbit'
  | 'sakura_snow_petals'
  | 'firecracker_sparkle'
  | 'steaming_tea_aroma'
  | 'shrine_bell_waves'
  | 'golden_koi_pond_ripple'
  | 'azulejo_starlight_tiles'
  | 'green_castle_samurai_sparks'
  | 'musical_notes_melody';

export type HouseRitualIcon =
  | 'sparkles'
  | 'flame'
  | 'footprints'
  | 'lantern'
  | 'zap'
  | 'feather'
  | 'flower'
  | 'party'
  | 'coffee'
  | 'bell'
  | 'fish'
  | 'star'
  | 'shield'
  | 'music'
  | 'snowflake';

export interface HouseRitualDef {
  slot: DoorstepAction;
  label: string;
  playingText: string;
  badge: string;
  visitorActionText: string;
  fxType: HouseRitualFxType;
  icon: HouseRitualIcon;
  accentColor: string;
  durationMs: number;
}

export const HOUSE_STYLES_WITH_CHIMNEY: readonly HouseStyle[] = [
  'shanghai',
  'shandong',
  'sapporo',
  'north_china',
  'europe',
  'north_america',
];

export function houseHasChimney(style: HouseStyle): boolean {
  return HOUSE_STYLES_WITH_CHIMNEY.includes(style);
}

export const HOUSE_RITUALS: Record<HouseStyle, [HouseRitualDef, HouseRitualDef, HouseRitualDef]> = {
  // 1. 广东 · 西关镬耳屋 (No chimney)
  guangdong: [
    {
      slot: 'sweep_snow',
      label: '趟拢门挂红灯笼',
      playingText: '红灯笼正从趟拢门前冉冉升起',
      badge: '门前红灯高照',
      visitorActionText: '在趟拢门前放飞了红灯笼',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#E55A44',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '醒狮迎新放金花',
      playingText: '喜庆鞭炮金花正在门前绽放',
      badge: '门口金花齐放',
      visitorActionText: '在镬耳屋前燃放了醒狮金花',
      fxType: 'firecracker_sparkle',
      icon: 'party',
      accentColor: '#F5B94E',
      durationMs: 2700,
    },
    {
      slot: 'footprints',
      label: '敬一盅广式早茶',
      playingText: '一盅滚烫茗茶正升起暖香',
      badge: '茶香满屋迎客',
      visitorActionText: '送来了一盅暖呼呼的早茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#E6B87A',
      durationMs: 2800,
    },
  ],

  // 2. 湖南 · 湘西吊脚楼 (No chimney)
  hunan: [
    {
      slot: 'sweep_snow',
      label: '廊檐放飞苗家灯',
      playingText: '吊脚楼飞檐升起暖红祈愿灯',
      badge: '飞檐灯火成河',
      visitorActionText: '在吊脚楼廊檐放飞了祈愿灯',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#D9643A',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '木廊敲响铜鼓波',
      playingText: '湘西铜鼓声波正在山风中荡开',
      badge: '铜鼓回声悠扬',
      visitorActionText: '敲响了吊脚楼的迎宾铜鼓',
      fxType: 'shrine_bell_waves',
      icon: 'bell',
      accentColor: '#F2BE5C',
      durationMs: 2750,
    },
    {
      slot: 'footprints',
      label: '飞扬一曲湘音符',
      playingText: '欢快的芦笙旋律正绕梁起舞',
      badge: '木廊琴韵绕梁',
      visitorActionText: '在吊脚楼前奏响了湘西小调',
      fxType: 'musical_notes_melody',
      icon: 'music',
      accentColor: '#FFCB7D',
      durationMs: 2800,
    },
  ],

  // 3. 江苏 · 苏式园林阁 (No chimney)
  jiangsu: [
    {
      slot: 'sweep_snow',
      label: '寒池跃起锦鲤波',
      playingText: '苏式水池泛起碧波，金鲤跃水',
      badge: '月洞寒池鲤跃',
      visitorActionText: '在园林寒池唤起了金鲤水波',
      fxType: 'golden_koi_pond_ripple',
      icon: 'fish',
      accentColor: '#56C8C4',
      durationMs: 2850,
    },
    {
      slot: 'add_firewood',
      label: '花窗外飘冬樱雪',
      playingText: '粉白梅樱花瓣正掠过月洞花窗',
      badge: '花窗落瓣如诗',
      visitorActionText: '为园林月洞窗撒下满庭落花',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F5B5C8',
      durationMs: 2900,
    },
    {
      slot: 'footprints',
      label: '亭前泡壶碧螺春',
      playingText: '新沏的碧螺春茶烟正袅袅盘旋',
      badge: '清茗幽香绕亭',
      visitorActionText: '在园林亭前沏了壶碧螺春',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#8ED1B2',
      durationMs: 2800,
    },
  ],

  // 4. 上海 · 石库门洋房 (HAS chimney)
  shanghai: [
    {
      slot: 'sweep_snow',
      label: '自动扫净洋房雪',
      playingText: '扫帚正在石库门屋顶轻快扫雪',
      badge: '门前雪已扫净',
      visitorActionText: '帮洋房扫净了屋顶与门前雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '壁炉添柴冒暖烟',
      playingText: '壁炉正冒出暖烟与爱心火花',
      badge: '壁炉暖烟袅袅',
      visitorActionText: '给老洋房壁炉添了暖柴',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF9B6A',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '奏响老唱片爵士',
      playingText: '海派留声机音符正绕着阳台飞舞',
      badge: '夜上海爵士飘扬',
      visitorActionText: '在石库门前放了一曲圣诞爵士',
      fxType: 'musical_notes_melody',
      icon: 'music',
      accentColor: '#F6D07A',
      durationMs: 2850,
    },
  ],

  // 5. 山东 · 青岛红瓦尖塔楼 (HAS chimney)
  shandong: [
    {
      slot: 'sweep_snow',
      label: '自动扫净红瓦雪',
      playingText: '扫帚正在德式红瓦尖顶自动扫雪',
      badge: '红瓦积雪已清',
      visitorActionText: '帮红瓦尖塔楼扫净了厚雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '尖楼烟囱冒爱心',
      playingText: '尖塔壁炉正升起温暖烟雾与爱心',
      badge: '塔楼壁炉生暖',
      visitorActionText: '给红瓦塔楼壁炉添了柴火',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF9364',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '海边放飞圣诞乐',
      playingText: '清脆海风铃与音符正环绕尖塔',
      badge: '钟塔乐音回荡',
      visitorActionText: '在红瓦塔楼前吹响海风旋律',
      fxType: 'musical_notes_melody',
      icon: 'music',
      accentColor: '#F6D07A',
      durationMs: 2850,
    },
  ],

  // 6. 武汉 · 黄鹤重阁 (No chimney)
  wuhan: [
    {
      slot: 'sweep_snow',
      label: '放飞金色祈愿鹤',
      playingText: '金色黄鹤正振翅环绕重阁飞升',
      badge: '金鹤绕阁飞翔',
      visitorActionText: '在黄鹤楼前放飞了金色祈愿鹤',
      fxType: 'golden_cranes_orbit',
      icon: 'feather',
      accentColor: '#F6C85A',
      durationMs: 2950,
    },
    {
      slot: 'add_firewood',
      label: '三层金檐放天灯',
      playingText: '盏盏天灯正自金黄琉璃檐升空',
      badge: '重阁天灯熠熠',
      visitorActionText: '在三层金檐下放飞了孔明灯',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#F26B46',
      durationMs: 2900,
    },
    {
      slot: 'footprints',
      label: '撞响江畔祝愿钟',
      playingText: '江畔钟声正荡开圈圈金色涟漪',
      badge: '祝愿钟声悠长',
      visitorActionText: '撞响了黄鹤重阁的祈愿钟',
      fxType: 'shrine_bell_waves',
      icon: 'bell',
      accentColor: '#FFD67A',
      durationMs: 2750,
    },
  ],

  // 7. 北京 · 京味四合院 (No chimney)
  beijing: [
    {
      slot: 'sweep_snow',
      label: '朱门前放红灯阵',
      playingText: '大红宫灯正沿朱红门廊徐徐升空',
      badge: '朱门宫灯耀夜',
      visitorActionText: '在四合院朱门前放飞了宫灯',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#E0423F',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '石墩前点喜庆炮',
      playingText: '红金爆竹星火正在石鼓门墩绽放',
      badge: '院前鞭炮迎春',
      visitorActionText: '在四合院门口放了喜庆星火',
      fxType: 'firecracker_sparkle',
      icon: 'party',
      accentColor: '#F7BE52',
      durationMs: 2700,
    },
    {
      slot: 'footprints',
      label: '递杯热乎茉莉茶',
      playingText: '大碗茉莉花茶正飘起袅袅热气',
      badge: '茶香暖遍院落',
      visitorActionText: '端来了一碗京味热茉莉茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#E6CC8C',
      durationMs: 2800,
    },
  ],

  // 8. 香港 · 港风唐楼 (No chimney)
  hongkong: [
    {
      slot: 'sweep_snow',
      label: '点亮双色霓虹牌',
      playingText: '赛博青粉霓虹灯牌正在唐楼闪耀',
      badge: '霓虹灯牌闪耀',
      visitorActionText: '点亮了港风唐楼的双色霓虹',
      fxType: 'neon_pulse_show',
      icon: 'zap',
      accentColor: '#FF5AA5',
      durationMs: 2850,
    },
    {
      slot: 'add_firewood',
      label: '冰室送热丝袜奶茶',
      playingText: '香浓丝袜奶茶热气正悠悠升起',
      badge: '冰室奶茶飘香',
      visitorActionText: '在骑楼下递了杯热丝袜奶茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#E0A86E',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '维港夜空放星火',
      playingText: '维港璀璨礼花正于露台前绽放',
      badge: '维港星火灿烂',
      visitorActionText: '在唐楼露台点燃了维港星火',
      fxType: 'firecracker_sparkle',
      icon: 'party',
      accentColor: '#66E3EC',
      durationMs: 2750,
    },
  ],

  // 9. 澳门 · 葡式彩墙屋 (No chimney)
  macau: [
    {
      slot: 'sweep_snow',
      label: '点亮蓝白花砖光',
      playingText: '葡国蓝白花砖星光正拂过彩墙',
      badge: '花砖星光流转',
      visitorActionText: '点亮了葡式小屋的蓝白花砖',
      fxType: 'azulejo_starlight_tiles',
      icon: 'star',
      accentColor: '#6AC4E8',
      durationMs: 2850,
    },
    {
      slot: 'add_firewood',
      label: '奏响议事亭乐章',
      playingText: '欧风吉他与圣诞音符正环绕山墙',
      badge: '街头乐韵悠扬',
      visitorActionText: '在葡式彩墙前弹奏了圣诞乐章',
      fxType: 'musical_notes_melody',
      icon: 'music',
      accentColor: '#F6D07A',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '放飞金红祝福灯',
      playingText: '澳门大三巴暖红灯笼正缓缓升空',
      badge: '彩墙灯火盈门',
      visitorActionText: '在葡式小屋前放飞了红灯笼',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#EE6852',
      durationMs: 2900,
    },
  ],

  // 10. 台湾 · 九份茶楼 (No chimney)
  taiwan: [
    {
      slot: 'sweep_snow',
      label: '九份放飞祈愿天灯',
      playingText: '满满红天灯正从山城阶梯升入夜空',
      badge: '山城天灯升空',
      visitorActionText: '在九份茶楼放飞了祈愿天灯',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#F05642',
      durationMs: 2950,
    },
    {
      slot: 'add_firewood',
      label: '山城泡壶阿里山茶',
      playingText: '高山乌龙茶雾正萦绕黑瓦飞檐',
      badge: '茶楼雾霭生香',
      visitorActionText: '在茶楼泡了壶暖身阿里山茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#8AD0A6',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '石阶飘落山樱雪',
      playingText: '粉嫩山樱花瓣正伴随雪光轻舞',
      badge: '山城落樱缤纷',
      visitorActionText: '为九份山城撒下冬日落樱',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F6B2C6',
      durationMs: 2900,
    },
  ],

  // 11. 东京 · 浅草町屋 (No chimney)
  tokyo: [
    {
      slot: 'sweep_snow',
      label: '雷门飘落东京冬樱',
      playingText: '冬日樱花与微雪正拂过浅草雷门',
      badge: '雷门冬樱翩跹',
      visitorActionText: '在雷门町屋洒下冬樱雪瓣',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F7AFC7',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '敲响浅草许愿钟',
      playingText: '金色许愿铃波正在朱门前荡开',
      badge: '许愿钟声萦绕',
      visitorActionText: '敲响了浅草门前的许愿铜铃',
      fxType: 'shrine_bell_waves',
      icon: 'bell',
      accentColor: '#F6CD6E',
      durationMs: 2750,
    },
    {
      slot: 'footprints',
      label: '点亮下町霓虹夜',
      playingText: '东京街头粉青光影正在门前跃动',
      badge: '下町霓虹闪亮',
      visitorActionText: '点亮了浅草夜色霓虹灯光',
      fxType: 'neon_pulse_show',
      icon: 'zap',
      accentColor: '#FF6CB5',
      durationMs: 2800,
    },
  ],

  // 12. 大阪 · 大阪天守阁 (No chimney)
  osaka: [
    {
      slot: 'sweep_snow',
      label: '绽放翡翠金鯱花火',
      playingText: '碧绿与金色庆典花火正环绕天守阁',
      badge: '金鯱花火盛放',
      visitorActionText: '在天守阁前绽放了翡翠金花火',
      fxType: 'green_castle_samurai_sparks',
      icon: 'shield',
      accentColor: '#56D6A8',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '护城河跃起祝福鲤',
      playingText: '城垣下泛起碧波，金鲤接连跃起',
      badge: '城池金鲤跃波',
      visitorActionText: '在天守阁池畔唤起金鲤祥瑞',
      fxType: 'golden_koi_pond_ripple',
      icon: 'fish',
      accentColor: '#4FC6BE',
      durationMs: 2850,
    },
    {
      slot: 'footprints',
      label: '城垣飘满樱吹雪',
      playingText: '漫天粉樱花瓣正绕着绿瓦飞舞',
      badge: '天守樱雪纷飞',
      visitorActionText: '为大阪天守阁撒下樱吹雪',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F8B6C8',
      durationMs: 2900,
    },
  ],

  // 13. 京都 · 京都町家 (No chimney)
  kyoto: [
    {
      slot: 'sweep_snow',
      label: '鸟居前飘冬樱雨',
      playingText: '冬樱花瓣与微雪正环绕朱红鸟居',
      badge: '鸟居冬樱翩跹',
      visitorActionText: '在鸟居前洒下冬樱雪雨',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F7A8C2',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '摇响鸟居祈愿铃',
      playingText: '祈愿铃正荡出圈圈金色光波',
      badge: '祈愿铃声清越',
      visitorActionText: '摇响了朱红鸟居前的祈愿铃',
      fxType: 'shrine_bell_waves',
      icon: 'bell',
      accentColor: '#F6CD6E',
      durationMs: 2750,
    },
    {
      slot: 'footprints',
      label: '町家捧一碗热抹茶',
      playingText: '一碗温润京都抹茶正飘出碧香',
      badge: '抹茶暖香盈门',
      visitorActionText: '在町家门前捧上热抹茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#7CCB93',
      durationMs: 2800,
    },
  ],

  // 14. 札幌 · 札幌红砖楼 (HAS chimney)
  sapporo: [
    {
      slot: 'sweep_snow',
      label: '自动扫净钟楼雪',
      playingText: '扫帚正沿着红砖尖顶自动扫雪',
      badge: '钟楼积雪扫净',
      visitorActionText: '帮札幌红砖钟楼扫净了雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '暖炉添柴冒爱心',
      playingText: '北海道红砖炉火正升起爱心暖烟',
      badge: '红砖暖炉生烟',
      visitorActionText: '给札幌红砖楼暖炉添了柴火',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF8F66',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '雪径自动踩脚印',
      playingText: '门前厚雪正一步步印出可爱脚印',
      badge: '门口留有雪脚印',
      visitorActionText: '在札幌雪地踩了一串脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C5E4FF',
      durationMs: 2650,
    },
  ],

  // 15. 中国南方 · 闽南骑楼 (No chimney)
  south_china: [
    {
      slot: 'sweep_snow',
      label: '骑楼下挂满红灯',
      playingText: '闽南暖红灯笼正从骑楼缓缓升起',
      badge: '骑楼灯火璀璨',
      visitorActionText: '在闽南骑楼放飞了红灯笼',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#E55A44',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '燕尾脊放喜庆花',
      playingText: '燕尾脊前正绽放金红喜庆星火',
      badge: '骑楼金花报喜',
      visitorActionText: '在骑楼门口点燃了喜庆星火',
      fxType: 'firecracker_sparkle',
      icon: 'party',
      accentColor: '#F5BA52',
      durationMs: 2700,
    },
    {
      slot: 'footprints',
      label: '泡一壶工夫乌龙',
      playingText: '工夫茶香正自拱廊袅袅飘升',
      badge: '茶香萦绕骑楼',
      visitorActionText: '在骑楼下泡了壶工夫乌龙',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#DFB072',
      durationMs: 2800,
    },
  ],

  // 16. 中国江南 · 徽派马头墙 (No chimney)
  jiangnan: [
    {
      slot: 'sweep_snow',
      label: '青石畔唤起金鲤',
      playingText: '水墨石阶旁正泛起涟漪与跃水金鲤',
      badge: '水墨池畔鲤跃',
      visitorActionText: '在徽派院前唤起了金鲤水波',
      fxType: 'golden_koi_pond_ripple',
      icon: 'fish',
      accentColor: '#56C8C4',
      durationMs: 2850,
    },
    {
      slot: 'add_firewood',
      label: '马头墙放飞纸灯',
      playingText: '温润暖黄纸灯笼正飞过马头墙',
      badge: '徽墙灯影如画',
      visitorActionText: '在马头墙前放飞了暖纸灯笼',
      fxType: 'floating_red_lanterns',
      icon: 'lantern',
      accentColor: '#F0B65E',
      durationMs: 2900,
    },
    {
      slot: 'footprints',
      label: '雪径自动踩脚印',
      playingText: '青石小径正一步步落下访客脚印',
      badge: '门前留有雪脚印',
      visitorActionText: '在青石雪径踩了一串脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#B8D6EE',
      durationMs: 2650,
    },
  ],

  // 17. 中国北方 · 东北雪乡 (HAS chimney)
  north_china: [
    {
      slot: 'sweep_snow',
      label: '自动扫开雪蘑菇',
      playingText: '扫帚正在雪蘑菇厚顶上欢快扫雪',
      badge: '门前雪已扫净',
      visitorActionText: '帮雪乡小屋扫净了厚雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '火炕添柴冒爱心',
      playingText: '大红烟囱正呼呼冒出爱心暖烟',
      badge: '火炕暖烟袅袅',
      visitorActionText: '给雪乡火炕添足了暖柴',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF8559',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '厚雪自动踩脚印',
      playingText: '松软厚雪上正咔嚓咔嚓出现脚印',
      badge: '门口留有雪脚印',
      visitorActionText: '在雪乡厚雪踩了一串脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C8E6FF',
      durationMs: 2650,
    },
  ],

  // 18. 日本 · 白川乡合掌造 (No chimney)
  japan: [
    {
      slot: 'sweep_snow',
      label: '自动扫下人字雪',
      playingText: '扫帚正顺着巨型合掌人字顶扫雪',
      badge: '茅顶积雪扫净',
      visitorActionText: '帮合掌造扫下了厚重积雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '雪见灯飘落冬樱',
      playingText: '冬樱花瓣正伴着暖灯轻柔飘落',
      badge: '合掌落樱如梦',
      visitorActionText: '在石灯笼前洒下冬樱雪雨',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F7B0C6',
      durationMs: 2900,
    },
    {
      slot: 'footprints',
      label: '雪径自动踩脚印',
      playingText: '合掌造门口雪地正排出一串脚印',
      badge: '门口留有雪脚印',
      visitorActionText: '在合掌造门前踩出雪脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C8E6FF',
      durationMs: 2650,
    },
  ],

  // 19. 韩国 · 北村韩屋 (No chimney)
  korea: [
    {
      slot: 'sweep_snow',
      label: '飞檐下飘落春樱',
      playingText: '粉白花瓣正拂过青瓦韩屋飞檐',
      badge: '青瓦落花缤纷',
      visitorActionText: '在韩屋飞檐前洒下樱花雪',
      fxType: 'sakura_snow_petals',
      icon: 'flower',
      accentColor: '#F7B2C8',
      durationMs: 2900,
    },
    {
      slot: 'add_firewood',
      label: '廊下递杯柚子茶',
      playingText: '热腾腾的蜂蜜柚子茶正散发甜香',
      badge: '柚茶暖意融融',
      visitorActionText: '在木廊台送上热蜂蜜柚子茶',
      fxType: 'steaming_tea_aroma',
      icon: 'coffee',
      accentColor: '#F6CC6B',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '雪地自动踩脚印',
      playingText: '花岗岩阶前雪地正浮现暖心脚印',
      badge: '阶前留有雪脚印',
      visitorActionText: '在韩屋阶前踩了一串雪脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C5E4FF',
      durationMs: 2650,
    },
  ],

  // 20. 欧洲 · 阿尔卑斯木屋 (HAS chimney)
  europe: [
    {
      slot: 'sweep_snow',
      label: '自动扫净尖顶雪',
      playingText: '扫帚正在阿尔卑斯木屋尖顶扫雪',
      badge: '门前雪已扫净',
      visitorActionText: '帮阿尔卑斯木屋扫净了雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '壁炉添柴冒爱心',
      playingText: '红砖烟囱正呼呼冒出爱心暖烟',
      badge: '壁炉暖烟袅袅',
      visitorActionText: '给阿尔卑斯壁炉添了柴火',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF9166',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '门口自动踩脚印',
      playingText: '门前雪地正一步步出现清晰脚印',
      badge: '门口留有雪脚印',
      visitorActionText: '在木屋门口踩了一串雪脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C8E6FF',
      durationMs: 2650,
    },
  ],

  // 21. 北美 · 北美前廊木屋 (HAS chimney)
  north_america: [
    {
      slot: 'sweep_snow',
      label: '自动扫净前廊雪',
      playingText: '扫帚正在北美木屋前廊与屋顶扫雪',
      badge: '前廊雪已扫净',
      visitorActionText: '帮北美木屋扫净了前廊积雪',
      fxType: 'auto_broom_sweep',
      icon: 'snowflake',
      accentColor: '#9CE2EA',
      durationMs: 2700,
    },
    {
      slot: 'add_firewood',
      label: '红囱添柴冒爱心',
      playingText: '壁炉正冒出满满暖烟与粉色爱心',
      badge: '壁炉暖烟袅袅',
      visitorActionText: '给北美木屋壁炉添了柴火',
      fxType: 'chimney_heart_smoke',
      icon: 'flame',
      accentColor: '#FF8A60',
      durationMs: 2800,
    },
    {
      slot: 'footprints',
      label: '拐杖糖径踩脚印',
      playingText: '白色前廊外正踩出一串欢快脚印',
      badge: '门口留有雪脚印',
      visitorActionText: '在北美前廊踩了一串雪脚印',
      fxType: 'snow_bootprints_walk',
      icon: 'footprints',
      accentColor: '#C8E6FF',
      durationMs: 2650,
    },
  ],
};

export function getHouseRituals(style: HouseStyle): [HouseRitualDef, HouseRitualDef, HouseRitualDef] {
  return HOUSE_RITUALS[style] ?? HOUSE_RITUALS.europe;
}

export function getHouseRitualBySlot(style: HouseStyle, slot: DoorstepAction): HouseRitualDef {
  const list = getHouseRituals(style);
  return list.find((r) => r.slot === slot) ?? list[0];
}
