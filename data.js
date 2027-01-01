'use strict';

/* ================= 基础常量 ================= */
const ATTR_KEYS = ['str', 'agi', 'con', 'int', 'luk', 'cha', 'ding'];
const ATTR_NAMES = { str: '臂力', agi: '身法', con: '根骨', int: '悟性', luk: '福缘', cha: '魅力', ding: '定力' };

/* 四系兵刃熟练度 */
const PROF_KEYS = ['quan', 'jian', 'dao', 'qi'];
const PROF_NAMES = { quan: '拳掌', jian: '剑法', dao: '刀法', qi: '奇门' };

/* 难度（周目） */
const DIFFICULTY = {
  easy: { id: 'easy', name: '简单', desc: '初入江湖，敌人较弱，奖励较少。', enemyMul: 0.85, dropMul: 0.7 },
  normal: { id: 'normal', name: '进阶', desc: '标准江湖，剧情与奖励完整。', enemyMul: 1.0, dropMul: 1.0 },
  hard: { id: 'hard', name: '炼狱', desc: '敌人凶悍，残章与神器掉率提升。', enemyMul: 1.25, dropMul: 1.4 },
};
const MAX_SKILLS = 8;      // 武学栏位上限
const MAX_SKILL_LV = 10;   // 武学等级上限
const MAX_PARTY = 5;       // 队伍人数上限

/* ================= 出身 ================= */
const ORIGINS = {
  wanderer: { id: 'wanderer', name: '江湖浪子', desc: '自幼流落江湖，见惯人情冷暖，福缘深厚。', bonus: { luk: 3, cha: 2 }, silver: 150, items: { jinchuang: 2, shaoya: 2 } },
  noble: { id: 'noble', name: '名门之后', desc: '家学渊源，自幼饱读诗书，兼修武艺。', bonus: { int: 3, con: 2 }, silver: 120, items: { jinchuang: 2, neilidan: 1 } },
  farmer: { id: 'farmer', name: '农家少年', desc: '耕读传家，筋骨强健，力大过人。', bonus: { str: 3, con: 3 }, silver: 60, items: { shaoya: 3, jinchuang: 1 } },
  scholar: { id: 'scholar', name: '书香门第', desc: '悟性过人，过目不忘，于武学一道别有心得。', bonus: { int: 4, cha: 2 }, silver: 90, items: { jinchuang: 2, neilidan: 1 } },
  hunter: { id: 'hunter', name: '山中猎户', desc: '常年与野兽搏斗，身手敏捷，眼力毒辣。', bonus: { agi: 3, str: 2 }, silver: 70, items: { shaoya: 2, jiedu: 1 } },
};

/* ================= 门派 ================= */
const SECTS = {
  shaolin: {
    id: 'shaolin', name: '少林派', loc: 'shaolin', color: '#c9971c',
    desc: '天下武功出少林。禅武合一，内外兼修，以刚猛沉稳见长。',
    bonus: { con: 4, str: 2 },
    skills: ['luohanquan', 'yijinjing', 'feiyan'],
    master: 'master_shaolin',
    library: [
      { skill: 'shizihou', cost: 25, attr: { int: 18 } },
      { skill: 'weidu', cost: 30, attr: { agi: 20 } },
      { skill: 'jiuyang', cost: 50, attr: { con: 24 } },
    ],
    quest: { name: '护送香客下山', desc: '山道上有山贼劫道，护送香客平安下山。', enemies: ['bandit', 'bandit'], days: 2, reward: 12 },
  },
  wudang: {
    id: 'wudang', name: '武当派', loc: 'wudang', color: '#4a7fb5',
    desc: '以柔克刚，后发制人。太极拳剑名动天下。',
    bonus: { int: 4, agi: 2 },
    skills: ['taijiquan', 'chunyang', 'tiyun'],
    master: 'master_wudang',
    library: [
      { skill: 'taijijian', cost: 25, attr: { int: 18 } },
      { skill: 'huichun', cost: 20, attr: { int: 16 } },
      { skill: 'jiuyin', cost: 50, attr: { int: 26 } },
    ],
    quest: { name: '下山除妖', desc: '有采花贼流窜山下，为民除害。', enemies: ['thug', 'thug'], days: 2, reward: 12 },
  },
  huashan: {
    id: 'huashan', name: '华山派', loc: 'huashan', color: '#5f9a4a',
    desc: '剑法精妙，气宗剑宗之争由来已久。',
    bonus: { agi: 4, int: 2 },
    skills: ['huashanjian', 'zixia', 'feiyan'],
    master: 'master_huashan',
    library: [
      { skill: 'dujiu', cost: 40, attr: { agi: 24 } },
      { skill: 'pixie', cost: 35, attr: { agi: 22 } },
      { skill: 'huichun', cost: 20, attr: { int: 16 } },
    ],
    quest: { name: '巡查山门', desc: '有江湖游侠在山门口挑衅，出手教训。', enemies: ['rogue', 'rogue'], days: 2, reward: 12 },
  },
  emei: {
    id: 'emei', name: '峨眉派', loc: 'emei', color: '#b95c94',
    desc: '女子门派，剑法轻灵，兼修医术佛法。',
    bonus: { int: 3, agi: 3 },
    skills: ['emeijian', 'shenzhao', 'feiyan'],
    master: 'master_emei',
    library: [
      { skill: 'miejian', cost: 30, attr: { int: 22 } },
      { skill: 'huichun', cost: 18, attr: { int: 16 } },
      { skill: 'yiyang', cost: 40, attr: { int: 24 } },
    ],
    quest: { name: '施药济民', desc: '山下瘟疫流行，护送药材并驱赶恶徒。', enemies: ['thug', 'wudu_disciple'], days: 2, reward: 12 },
  },
  gaibang: {
    id: 'gaibang', name: '丐帮', loc: 'junshan', color: '#a8763f',
    desc: '天下第一大帮，弟子遍布江湖。降龙十八掌、打狗棒法威震武林。',
    bonus: { str: 4, con: 2 },
    skills: ['dagoubang', 'hunyuan', 'feiyan'],
    master: 'master_junshan',
    library: [
      { skill: 'xianglong', cost: 45, attr: { str: 25 } },
      { skill: 'huichun', cost: 18, attr: { int: 16 } },
      { skill: 'jiuyang', cost: 50, attr: { con: 24 } },
    ],
    quest: { name: '清理门户', desc: '有丐帮弟子投靠恶人，在山下作乱。', enemies: ['gaibang_disciple', 'gaibang_disciple'], days: 2, reward: 12 },
  },
  gumu: {
    id: 'gumu', name: '古墓派', loc: 'zhongnan', color: '#7f7fc0',
    desc: '终南山下活死人墓。玉女心经、九阴真经，轻功卓绝。',
    bonus: { agi: 4, int: 2 },
    skills: ['yunvjian', 'jiuyin', 'feiyan'],
    master: 'master_zhongnan',
    library: [
      { skill: 'xuantie', cost: 40, attr: { str: 22 } },
      { skill: 'huichun', cost: 20, attr: { int: 16 } },
      { skill: 'baigu', cost: 30, attr: { agi: 20 } },
    ],
    quest: { name: '守墓驱敌', desc: '有盗墓贼夜探古墓，将其击退。', enemies: ['rogue', 'bandit_chief'], days: 2, reward: 12 },
  },
  xiaoyao: {
    id: 'xiaoyao', name: '逍遥派', loc: 'leigu', color: '#3f9f9f',
    desc: '逍遥自在，武学博杂。北冥神功、凌波微步独步天下。',
    bonus: { int: 4, luk: 2 },
    skills: ['tianshan', 'beiming', 'lingbo'],
    master: 'master_leigu',
    library: [
      { skill: 'shengsi', cost: 30, attr: { int: 20 } },
      { skill: 'xiaowuxiang', cost: 45, attr: { int: 26 } },
      { skill: 'liuyang', cost: 55, attr: { int: 28 } },
    ],
    quest: { name: '采药擂鼓山', desc: '山中草药被恶徒强占，夺回药田。', enemies: ['bandit', 'rogue'], days: 2, reward: 12 },
  },
  mingjiao: {
    id: 'mingjiao', name: '明教', loc: 'guangming', color: '#c4522f',
    desc: '光明顶圣火不灭。乾坤大挪移、九阳神功，行事亦正亦邪。',
    bonus: { str: 3, con: 3 },
    skills: ['yingzhao', 'jiuyang', 'shenxing'],
    master: 'master_guangming',
    library: [
      { skill: 'qiankun', cost: 35, attr: { con: 22 } },
      { skill: 'shenghuoling', cost: 35, attr: { agi: 22 } },
      { skill: 'xixing', cost: 45, attr: { str: 24 } },
    ],
    quest: { name: '击退来犯之敌', desc: '有番僧上山挑衅，将其击退。', enemies: ['xiyu_monk'], days: 2, reward: 14 },
  },
};

/* ================= 门派天赋 ================= */
const SECT_TALENTS = {
  shaolin: { name: '金刚', desc: '随等级提升防御（每级 +1.5%）。', type: 'def' },
  wudang: { name: '太极', desc: '每回合回复 4% 内力，防御随根骨提升。', type: 'mpRegen' },
  huashan: { name: '紫霞', desc: '暴击率随等级提升（每级 +0.6%）。', type: 'crit' },
  emei: { name: '清心', desc: '每回合解除负面状态的概率随等级提升。', type: 'cure' },
  gaibang: { name: '豪气', desc: '集气速度提升 20%，怒气获取更快。', type: 'qi' },
  gumu: { name: '玉女', desc: '闪避随等级提升（每级 +0.5）。', type: 'dodge' },
  xiaoyao: { name: '逍遥游', desc: '行动速度提升 15%，轻功效果更强。', type: 'spd' },
  mingjiao: { name: '圣火', desc: '攻击附带灼烧概率，血量越低伤害越高。', type: 'burn' },
};

/* 门派每日修炼：每天一次，消耗 1 天与 5 两，提升属性与对应武学熟练度 */
const SECT_TRAIN = {
  shaolin: [
    { name: '晨钟暮鼓', desc: '根骨 +1，臂力 +1', attr: { con: 1, str: 1 } },
    { name: '禅定课', desc: '定力 +2，内力上限 +20', attr: { ding: 2 } },
  ],
  wudang: [
    { name: '吐纳术', desc: '根骨 +1，悟性 +1', attr: { con: 1, int: 1 } },
    { name: '太极桩', desc: '定力 +2，根骨 +1', attr: { ding: 2, con: 1 } },
  ],
  huashan: [
    { name: '华山剑法', desc: '身法 +1，剑法熟练度 +1', attr: { agi: 1 }, prof: 'jian' },
    { name: '练气', desc: '悟性 +2，内力上限 +15', attr: { int: 2 } },
  ],
  emei: [
    { name: '峨眉剑术', desc: '身法 +1，剑法熟练度 +1', attr: { agi: 1 }, prof: 'jian' },
    { name: '佛前诵经', desc: '定力 +2，福缘 +1', attr: { ding: 2, luk: 1 } },
  ],
  gaibang: [
    { name: '棒法操练', desc: '臂力 +1，奇门熟练度 +1', attr: { str: 1 }, prof: 'qi' },
    { name: '游历江湖', desc: '身法 +1，福缘 +1', attr: { agi: 1, luk: 1 } },
  ],
  gumu: [
    { name: '玉女心经', desc: '身法 +1，悟性 +1', attr: { agi: 1, int: 1 } },
    { name: '寒玉床', desc: '根骨 +2，定力 +1', attr: { con: 2, ding: 1 } },
  ],
  xiaoyao: [
    { name: '导引术', desc: '悟性 +2，内力上限 +20', attr: { int: 2 } },
    { name: '逍遥步法', desc: '身法 +2，轻功熟练度 +1', attr: { agi: 2 } },
  ],
  mingjiao: [
    { name: '圣火心法', desc: '臂力 +1，根骨 +1', attr: { str: 1, con: 1 } },
    { name: '光明顶巡防', desc: '臂力 +2，拳掌熟练度 +1', attr: { str: 2 }, prof: 'quan' },
  ],
};

/* 武学所属兵刃类别 */
const PROF_OF = {
  luohanquan: 'quan', taijiquan: 'quan', tianshan: 'quan', yingzhao: 'quan',
  yiyang: 'quan', xianglong: 'quan', baigu: 'quan', xuanming: 'quan', hama: 'quan',
  huashanjian: 'jian', taijijian: 'jian', emeijian: 'jian', miejian: 'jian', yunvjian: 'jian',
  dujiu: 'jian', liuyang: 'jian', pixie: 'jian', kuihua: 'jian', xuantie: 'dao',
  dagoubang: 'qi', shenghuoling: 'qi', longxiang: 'qi', shizihou: 'qi', shengsi: 'qi',
};

/* ================= 武学 ================= */
const SKILLS = {
  /* ---- 内功（被动，只能运转一门；决定“内功值”，加成招式伤害） ---- */
  yijinjing: { name: '易筋经', type: '内功', innerBase: 14, desc: '少林至高内功，脱胎换骨，气血雄浑。', passive: { hpPct: 30, defPct: 25, mpPct: 15 } },
  chunyang: { name: '纯阳无极功', type: '内功', innerBase: 12, desc: '武当镇派内功，绵绵不绝，护体无双。', passive: { hpPct: 20, defPct: 35, mpPct: 20 } },
  zixia: { name: '紫霞神功', type: '内功', innerBase: 12, desc: '华山气宗不传之秘，内力紫气东来。', passive: { atkPct: 22, mpPct: 25, crit: 3 } },
  shenzhao: { name: '神照经', type: '内功', innerBase: 11, desc: '峨眉内功，疗伤续命，生生不息。', passive: { hpPct: 25, mpPct: 15, regen: 6 } },
  hunyuan: { name: '混元功', type: '内功', innerBase: 11, desc: '丐帮内功，刚柔并济。', passive: { hpPct: 25, atkPct: 12, defPct: 12 } },
  jiuyin: { name: '九阴真经', type: '内功', innerBase: 15, desc: '天下武学总纲，博大精深。', passive: { atkPct: 25, mpPct: 30, crit: 5 } },
  beiming: { name: '北冥神功', type: '内功', innerBase: 16, desc: '逍遥派神功，化他人内力为己用。', passive: { atkPct: 12, mpPct: 50, drain: 0.12 } },
  jiuyang: { name: '九阳神功', type: '内功', innerBase: 16, desc: '至阳至刚，百毒不侵，愈战愈勇。', passive: { hpPct: 35, atkPct: 15, regen: 8 } },
  xixing: { name: '吸星大法', type: '内功', innerBase: 15, desc: '日月神教邪功，吸人内力。', passive: { atkPct: 18, mpPct: 40, drain: 0.15 } },
  xiaowuxiang: { name: '小无相功', type: '内功', innerBase: 14, desc: '逍遥派绝学，无形无相，可摹天下武学。', passive: { atkPct: 16, mpPct: 45, defPct: 10 } },

  /* ---- 外功（主动招式；外功威力 + 内功加成） ---- */
  luohanquan: { name: '罗汉拳', type: '外功', attr: 'str', power: 78, outCoef: 1.0, inCoef: 0.5, mp: 8, cd: 0, desc: '少林入门拳法，大开大合。' },
  taijiquan: { name: '太极拳', type: '外功', attr: 'int', power: 95, outCoef: 0.9, inCoef: 0.8, mp: 18, cd: 0, effect: { defDown: [0.2, 2] }, desc: '以柔克刚，四两拨千斤。' },
  taijijian: { name: '太极剑', type: '外功', attr: 'int', power: 108, outCoef: 0.9, inCoef: 0.85, mp: 22, cd: 1, desc: '太极剑意，圆转如意，绵绵不绝。' },
  huashanjian: { name: '华山剑法', type: '外功', attr: 'agi', power: 92, outCoef: 1.1, inCoef: 0.5, mp: 14, cd: 0, crit: 5, desc: '华山剑法，轻灵迅捷。' },
  emeijian: { name: '峨眉剑法', type: '外功', attr: 'int', power: 92, outCoef: 1.0, inCoef: 0.7, mp: 14, cd: 0, healSelf: 0.06, desc: '峨眉剑法，绵密如雨。' },
  miejian: { name: '灭剑', type: '外功', attr: 'int', power: 125, outCoef: 1.0, inCoef: 0.8, mp: 28, cd: 2, effect: { ignoreDef: 0.25 }, desc: '峨眉镇派剑法，剑出无情。' },
  dagoubang: { name: '打狗棒法', type: '外功', attr: 'agi', power: 98, outCoef: 1.1, inCoef: 0.5, mp: 16, cd: 0, effect: { stun: 0.15 }, desc: '丐帮镇帮棒法，变化精微。' },
  yunvjian: { name: '玉女素心剑', type: '外功', attr: 'agi', power: 108, outCoef: 1.1, inCoef: 0.6, mp: 20, cd: 1, hits: 2, desc: '古墓双剑合璧，剑光如织。' },
  tianshan: { name: '天山六阳掌', type: '外功', attr: 'str', power: 102, outCoef: 1.1, inCoef: 0.7, mp: 20, cd: 0, desc: '逍遥派掌法，阳刚炽烈。' },
  yingzhao: { name: '鹰爪功', type: '外功', attr: 'str', power: 82, outCoef: 1.0, inCoef: 0.45, mp: 10, cd: 0, desc: '明教入门爪功，刚猛凌厉。' },
  shenghuoling: { name: '圣火令', type: '外功', attr: 'agi', power: 118, outCoef: 1.1, inCoef: 0.6, mp: 24, cd: 1, hits: 2, desc: '明教圣火令武学，招式诡奇。' },
  yiyang: { name: '一阳指', type: '外功', attr: 'int', power: 110, outCoef: 1.0, inCoef: 0.85, mp: 22, cd: 0, effect: { ignoreDef: 0.2 }, desc: '大理段氏绝学，一指点穴。' },
  xianglong: { name: '降龙十八掌', type: '外功', attr: 'str', power: 138, outCoef: 1.2, inCoef: 0.6, mp: 32, cd: 1, effect: { stun: 0.2 }, desc: '天下第一刚猛掌法，亢龙有悔。' },
  dujiu: { name: '独孤九剑', type: '外功', attr: 'agi', power: 128, outCoef: 1.2, inCoef: 0.6, mp: 28, cd: 1, crit: 25, desc: '无招胜有招，破尽天下武功。' },
  liuyang: { name: '六脉神剑', type: '外功', attr: 'int', power: 132, outCoef: 1.1, inCoef: 0.95, mp: 36, cd: 2, effect: { ignoreDef: 0.35 }, desc: '六脉齐发，剑气纵横。' },
  kuihua: { name: '葵花宝典', type: '外功', attr: 'agi', power: 145, outCoef: 1.2, inCoef: 0.6, mp: 36, cd: 2, crit: 30, desc: '天下武功，唯快不破。' },
  pixie: { name: '辟邪剑法', type: '外功', attr: 'agi', power: 118, outCoef: 1.15, inCoef: 0.5, mp: 22, cd: 1, hits: 2, desc: '剑走偏锋，迅捷如鬼魅。' },
  baigu: { name: '九阴白骨爪', type: '外功', attr: 'agi', power: 120, outCoef: 1.1, inCoef: 0.6, mp: 24, cd: 1, effect: { poison: [12, 3] }, desc: '阴毒爪功，爪到见血。' },
  xuanming: { name: '玄冥神掌', type: '外功', attr: 'str', power: 122, outCoef: 1.1, inCoef: 0.65, mp: 26, cd: 1, effect: { poison: [10, 3], defDown: [0.2, 2] }, desc: '寒毒入体，阴寒刺骨。' },
  hama: { name: '蛤蟆功', type: '外功', attr: 'str', power: 132, outCoef: 1.15, inCoef: 0.55, mp: 30, cd: 1, desc: '西毒成名绝技，蓄势而发。' },
  xuantie: { name: '玄铁剑法', type: '外功', attr: 'str', power: 148, outCoef: 1.25, inCoef: 0.5, mp: 34, cd: 1, desc: '重剑无锋，大巧不工。' },
  longxiang: { name: '龙象般若功', type: '外功', attr: 'str', power: 150, outCoef: 1.25, inCoef: 0.5, mp: 36, cd: 2, desc: '密宗神功，十龙十象之力。' },

  /* ---- 特技 ---- */
  qiankun: { name: '乾坤大挪移', type: '特技', special: 'buff', mp: 30, cd: 3, buff: { atkUp: [0.3, 3], defUp: [0.3, 3] }, desc: '明教护教神功，激发潜力，攻防大增。' },
  shizihou: { name: '狮子吼', type: '特技', special: 'aoe', attr: 'int', power: 88, outCoef: 0.9, inCoef: 0.7, mp: 30, cd: 2, desc: '少林绝技，声震四方，群伤敌人。' },
  shengsi: { name: '生死符', type: '特技', special: 'debuff', mp: 28, cd: 2, effect: { poison: [14, 3], stun: 0.3 }, desc: '逍遥派暗器，中者生不如死。' },
  huichun: { name: '回春术', type: '特技', special: 'heal', mp: 25, cd: 2, heal: 0.4, desc: '运功疗伤，恢复大量气血。' },

  /* ---- 轻功 ---- */
  lingbo: { name: '凌波微步', type: '轻功', desc: '逍遥派绝顶轻功，踏凌波而行。', passive: { spd: 18, dodge: 18 } },
  shenxing: { name: '神行百变', type: '轻功', desc: '明教轻功，身形飘忽不定。', passive: { spd: 14, dodge: 12 } },
  tiyun: { name: '梯云纵', type: '轻功', desc: '武当轻功，纵身如登云梯。', passive: { spd: 12, dodge: 14 } },
  feiyan: { name: '飞檐走壁', type: '轻功', desc: '江湖常见轻功，翻墙越脊。', passive: { spd: 10, dodge: 10 } },
  weidu: { name: '一苇渡江', type: '轻功', desc: '少林轻功，身轻如燕，踏水无痕。', passive: { spd: 16, dodge: 15 } },
};

/* ================= 物品 ================= */
const ITEMS = {
  /* 武器 */
  mujian: { name: '木剑', type: 'weapon', quality: '凡', atk: 4, price: 20, desc: '练剑用的木剑。' },
  tiejian: { name: '铁剑', type: 'weapon', quality: '凡', atk: 10, price: 80, desc: '寻常铁剑，锋利耐用。' },
  qinggangjian: { name: '青钢剑', type: 'weapon', quality: '良', atk: 16, price: 200, desc: '青钢所铸，削铁如泥。' },
  junzijian: { name: '君子剑', type: 'weapon', quality: '良', atk: 20, crit: 5, price: 420, desc: '剑中君子，堂皇正大。' },
  dagoubang_item: { name: '打狗棒', type: 'weapon', quality: '珍', atk: 22, hp: 20, price: 500, desc: '丐帮帮主信物。' },
  xuantiejian: { name: '玄铁重剑', type: 'weapon', quality: '珍', atk: 26, price: 800, desc: '重剑无锋，大巧不工。' },
  yitianjian: { name: '倚天剑', type: 'weapon', quality: '绝', atk: 32, crit: 8, price: 1500, desc: '倚天不出，谁与争锋。' },
  tulongdao: { name: '屠龙刀', type: 'weapon', quality: '绝', atk: 36, price: 1800, desc: '武林至尊，宝刀屠龙。' },
  /* 防具 */
  buyi: { name: '布衣', type: 'armor', quality: '凡', def: 3, price: 10, desc: '粗布衣裳。' },
  pijia: { name: '皮甲', type: 'armor', quality: '凡', def: 8, hp: 15, price: 90, desc: '牛皮所制。' },
  wucanyi: { name: '乌蚕衣', type: 'armor', quality: '良', def: 12, hp: 25, price: 300, desc: '刀枪不入。' },
  ruanweijia: { name: '软猬甲', type: 'armor', quality: '珍', def: 14, hp: 30, price: 700, desc: '桃花岛至宝。' },
  jinsibeixin: { name: '金丝背心', type: 'armor', quality: '绝', def: 16, hp: 40, price: 1200, desc: '金丝编织，坚不可摧。' },
  /* 饰品 */
  yupei: { name: '玉佩', type: 'acc', quality: '凡', hp: 40, price: 100, desc: '温润玉佩，安神养气。' },
  fozi: { name: '佛珠', type: 'acc', quality: '良', def: 6, mp: 25, price: 180, desc: '高僧加持，心静气和。' },
  huya: { name: '虎牙', type: 'acc', quality: '良', atk: 10, price: 220, desc: '猛虎之牙，煞气逼人。' },
  xuantieling: { name: '玄铁令', type: 'acc', quality: '珍', def: 8, hp: 20, price: 350, desc: '侠客岛信物。' },
  /* 消耗品 */
  jinchuang: { name: '金创药', type: 'consumable', quality: '凡', heal: 60, price: 30, desc: '恢复 60 点气血。' },
  dahuan: { name: '大还丹', type: 'consumable', quality: '良', heal: 200, mp: 60, price: 120, desc: '恢复 200 气血与 60 内力。' },
  neilidan: { name: '内力丹', type: 'consumable', quality: '凡', mp: 80, price: 60, desc: '恢复 80 点内力。' },
  jiedu: { name: '解毒丹', type: 'consumable', quality: '凡', cure: true, price: 40, desc: '解除中毒状态。' },
  shaoya: { name: '烧鸡', type: 'consumable', quality: '凡', heal: 35, price: 15, desc: '香喷喷的烧鸡。' },
  jiuhulu: { name: '酒葫芦', type: 'consumable', quality: '凡', mp: 30, atkUp: [0.2, 2], price: 35, desc: '饮酒提气，短暂提升攻击。' },
  /* 秘籍 */
  book_xianglong: { name: '《降龙十八掌》秘籍', type: 'book', quality: '珍', skill: 'xianglong', price: 1000, desc: '丐帮绝学，刚猛无俦。' },
  book_dujiu: { name: '《独孤九剑》秘籍', type: 'book', quality: '珍', skill: 'dujiu', price: 1000, desc: '无招胜有招。' },
  book_jiuyang: { name: '《九阳神功》秘籍', type: 'book', quality: '珍', skill: 'jiuyang', price: 900, desc: '至阳至刚。' },
  book_liuyang: { name: '《六脉神剑》秘籍', type: 'book', quality: '绝', skill: 'liuyang', price: 1200, desc: '大理段氏绝学。' },
  book_huichun: { name: '《回春术》秘籍', type: 'book', quality: '良', skill: 'huichun', price: 300, desc: '疗伤之法。' },
  book_qiankun: { name: '《乾坤大挪移》秘籍', type: 'book', quality: '珍', skill: 'qiankun', price: 900, desc: '明教护教神功。' },
};

/* ================= 绝招（消耗怒气施放） ================= */
const ULTIMATES = {
  xianglong: { name: '亢龙有悔', rage: 3, mul: 2.4, aoe: false, desc: '一掌击出，石破天惊。' },
  dujiu: { name: '破尽万法', rage: 3, mul: 2.3, aoe: false, desc: '无招胜有招，一击破敌。' },
  liuyang: { name: '六脉齐发', rage: 3, mul: 2.2, aoe: true, desc: '六道剑气纵横，群伤敌人。' },
  kuihua: { name: '唯快不破', rage: 3, mul: 2.2, aoe: false, hits: 3, desc: '瞬息三击，防不胜防。' },
  taijiquan: { name: '四两拨千斤', rage: 2, mul: 2.0, aoe: false, desc: '借力打力，反震其身。' },
  dagoubang: { name: '天下无狗', rage: 2, mul: 2.0, aoe: true, desc: '棒影重重，扫荡群敌。' },
  xuantie: { name: '重剑无锋', rage: 3, mul: 2.5, aoe: false, desc: '一力降十会。' },
  hama: { name: '蛤蟆吞天', rage: 3, mul: 2.4, aoe: false, desc: '蓄势而发，势不可挡。' },
  baigu: { name: '白骨森森', rage: 2, mul: 2.1, aoe: false, desc: '阴风阵阵，摄人心魄。' },
  pixie: { name: '鬼魅无踪', rage: 2, mul: 2.0, aoe: false, desc: '剑光如鬼，来去无踪。' },
};

/* ================= 奥义（特定武学组合，几率触发） ================= */
const AOMY = [
  { skill: 'baigu', inner: 'jiuyin', name: '九阴神爪', chance: 0.3, mul: 1.9, desc: '九阴真经催动九阴白骨爪。' },
  { skill: 'taijiquan', inner: 'jiuyang', name: '太极九阳', chance: 0.3, mul: 1.9, desc: '九阳神功融入太极拳意。' },
  { skill: 'huashanjian', inner: 'zixia', name: '紫霞剑意', chance: 0.3, mul: 1.8, desc: '紫霞神功催动华山剑法。' },
  { skill: 'luohanquan', inner: 'yijinjing', name: '金刚伏魔', chance: 0.3, mul: 1.8, desc: '易筋经催动罗汉拳。' },
  { skill: 'xianglong', inner: 'hunyuan', name: '亢龙混元', chance: 0.3, mul: 2.0, desc: '混元功催动降龙十八掌。' },
  { skill: 'yunvjian', inner: 'jiuyin', name: '玉女心经', chance: 0.3, mul: 1.9, desc: '玉女素心剑合九阴真经。' },
  { skill: 'liuyang', inner: 'beiming', name: '六脉北冥', chance: 0.3, mul: 2.0, desc: '北冥神功催动六脉神剑。' },
  { skill: 'kuihua', light: 'shenxing', name: '葵花神行', chance: 0.3, mul: 2.0, desc: '神行百变配合葵花宝典。' },
  { skill: 'taijijian', inner: 'chunyang', name: '纯阳剑意', chance: 0.3, mul: 1.9, desc: '纯阳无极功催动太极剑。' },
  { skill: 'yingzhao', inner: 'jiuyang', name: '圣火鹰爪', chance: 0.3, mul: 1.8, desc: '九阳神功催动鹰爪功。' },
];

/* ================= 残章（提高武学等级上限） ================= */
Object.assign(ITEMS, {
  page_xianglong: { name: '《降龙十八掌》残章', type: 'page', quality: '珍', skill: 'xianglong', price: 600, desc: '研读后「降龙十八掌」等级上限 +1（最多 15 层）。' },
  page_dujiu: { name: '《独孤九剑》残章', type: 'page', quality: '珍', skill: 'dujiu', price: 600, desc: '研读后「独孤九剑」等级上限 +1（最多 15 层）。' },
  page_jiuyin: { name: '《九阴真经》残章', type: 'page', quality: '珍', skill: 'jiuyin', price: 600, desc: '研读后「九阴真经」等级上限 +1（最多 15 层）。' },
  page_jiuyang: { name: '《九阳神功》残章', type: 'page', quality: '珍', skill: 'jiuyang', price: 600, desc: '研读后「九阳神功」等级上限 +1（最多 15 层）。' },
  page_liuyang: { name: '《六脉神剑》残章', type: 'page', quality: '绝', skill: 'liuyang', price: 800, desc: '研读后「六脉神剑」等级上限 +1（最多 15 层）。' },
  page_kuihua: { name: '《葵花宝典》残章', type: 'page', quality: '绝', skill: 'kuihua', price: 800, desc: '研读后「葵花宝典」等级上限 +1（最多 15 层）。' },
  page_yijinjing: { name: '《易筋经》残章', type: 'page', quality: '珍', skill: 'yijinjing', price: 600, desc: '研读后「易筋经」等级上限 +1（最多 15 层）。' },
});

/* ================= 地点 ================= */
const LOCATIONS = {
  xiangyang: {
    id: 'xiangyang', name: '襄阳', x: 330, y: 205, terrain: '城',
    links: ['shaolin', 'wudang', 'junshan', 'yangzhou', 'zhongnan'],
    desc: '中原重镇，兵家必争。城头旌旗猎猎，郭靖黄蓉夫妇镇守于此。',
    inn: true, shop: ['jinchuang', 'shaoya', 'neilidan', 'tiejian', 'pijia', 'mujian'],
    npcs: ['guojing', 'huangrong'],
  },
  shaolin: {
    id: 'shaolin', name: '少林寺', x: 405, y: 150, terrain: '寺',
    links: ['xiangyang', 'leigu', 'dadu'],
    desc: '嵩山少林，千年古刹。晨钟暮鼓，武僧练功之声不绝于耳。',
    sect: 'shaolin', shop: ['jinchuang', 'fozi'], npcs: ['xuzhu'],
  },
  wudang: {
    id: 'wudang', name: '武当山', x: 330, y: 265, terrain: '山',
    links: ['xiangyang', 'emei'],
    desc: '七十二峰朝大顶，道教圣地。张三丰真人坐镇紫霄宫。',
    sect: 'wudang', shop: ['jinchuang', 'neilidan'], npcs: [],
  },
  huashan: {
    id: 'huashan', name: '华山', x: 240, y: 170, terrain: '山',
    links: ['zhongnan', 'emei', 'dali', 'xiyu', 'heimuya'],
    desc: '奇险天下第一山。华山之巅，正是论剑之所。',
    sect: 'huashan', shop: ['tiejian', 'jinchuang'], npcs: ['linghuchong'],
  },
  zhongnan: {
    id: 'zhongnan', name: '终南山', x: 255, y: 218, terrain: '墓',
    links: ['huashan', 'xiangyang'],
    desc: '终南山下，活死人墓。墓门深锁，寒玉床寒气逼人。',
    sect: 'gumu', shop: ['jinchuang'], npcs: ['yangguo', 'xiaolongnv'],
  },
  emei: {
    id: 'emei', name: '峨眉山', x: 215, y: 285, terrain: '山',
    links: ['wudang', 'huashan', 'dali'],
    desc: '峨眉天下秀。金顶佛光普照，女弟子往来其间。',
    sect: 'emei', shop: ['jinchuang', 'jiedu'], npcs: [],
  },
  junshan: {
    id: 'junshan', name: '君山', x: 390, y: 240, terrain: '岛',
    links: ['xiangyang', 'yangzhou'],
    desc: '洞庭湖上君山岛，丐帮总舵所在。',
    sect: 'gaibang', shop: ['shaoya', 'jinchuang'], npcs: ['qiaofeng'],
  },
  yangzhou: {
    id: 'yangzhou', name: '扬州', x: 450, y: 255, terrain: '城',
    links: ['xiangyang', 'junshan', 'taohua'],
    desc: '烟花三月下扬州。市井繁华，三教九流汇聚之地。',
    inn: true, shop: ['jinchuang', 'shaoya', 'jiuhulu', 'yupei', 'junzijian', 'qinggangjian'],
    npcs: ['weixiaobao'],
  },
  taohua: {
    id: 'taohua', name: '桃花岛', x: 520, y: 300, terrain: '岛',
    links: ['yangzhou'],
    desc: '东海桃花岛，桃花影落飞神剑，碧海潮生按玉箫。',
    shop: [], npcs: [],
  },
  dali: {
    id: 'dali', name: '大理', x: 170, y: 320, terrain: '城',
    links: ['emei', 'huashan', 'xiyu'],
    desc: '南疆大理国，段氏皇族以一阳指、六脉神剑闻名天下。',
    shop: ['jinchuang', 'neilidan', 'fozi'], npcs: ['duanyu', 'wangyuyan'],
  },
  xiyu: {
    id: 'xiyu', name: '西域', x: 70, y: 160, terrain: '漠',
    links: ['dali', 'huashan', 'guangming'],
    desc: '黄沙漫天，白驼山庄盘踞于此。西域武学阴狠诡谲。',
    shop: ['dahuan', 'jiedu'], npcs: ['hufei', 'azi'],
  },
  heimuya: {
    id: 'heimuya', name: '黑木崖', x: 300, y: 110, terrain: '崖',
    links: ['huashan', 'dadu'],
    desc: '日月神教总坛，崖高千仞，阴森可怖。',
    shop: [], npcs: [],
  },
  dadu: {
    id: 'dadu', name: '大都', x: 380, y: 90, terrain: '城',
    links: ['heimuya', 'shaolin'],
    desc: '元朝都城，繁华甲于天下，暗流亦汹涌其间。',
    inn: true, shop: ['jinchuang', 'dahuan', 'huya'], npcs: ['zhaomin'],
  },
  leigu: {
    id: 'leigu', name: '擂鼓山', x: 195, y: 110, terrain: '山',
    links: ['shaolin'],
    desc: '擂鼓山巅，无崖子隐居于此，逍遥派武学冠绝当世。',
    sect: 'xiaoyao', shop: [], npcs: [],
  },
  guangming: {
    id: 'guangming', name: '光明顶', x: 300, y: 300, terrain: '顶',
    links: ['xiyu', 'xiangyang'],
    desc: '昆仑山光明顶，明教圣火熊熊不息。',
    sect: 'mingjiao', shop: ['jinchuang'], npcs: ['zhangwuji'],
  },
};

/* ================= 可招募人物 ================= */
const NPCS = {
  linghuchong: {
    id: 'linghuchong', name: '令狐冲', title: '华山大师兄', loc: 'huashan', sect: 'huashan', level: 5,
    desc: '华山派大弟子，放荡不羁，嗜酒如命，独孤九剑传人。',
    attr: { str: 14, agi: 18, con: 12, int: 14, luk: 10, cha: 12 },
    skills: ['huashanjian', 'dujiu', 'feiyan'], inner: 'zixia', light: 'feiyan', favorNeed: 3,
  },
  guojing: {
    id: 'guojing', name: '郭靖', title: '北侠', loc: 'xiangyang', sect: 'gaibang', level: 6,
    desc: '侠之大者，为国为民。镇守襄阳，降龙十八掌威震天下。',
    attr: { str: 20, agi: 10, con: 18, int: 8, luk: 12, cha: 10 },
    skills: ['xianglong', 'dagoubang', 'feiyan'], inner: 'hunyuan', light: 'feiyan', favorNeed: 3,
  },
  huangrong: {
    id: 'huangrong', name: '黄蓉', title: '桃花岛主之女', loc: 'xiangyang', sect: 'huashan', level: 6,
    desc: '桃花岛主之女，机敏过人，厨艺与奇门遁甲冠绝江湖。',
    attr: { str: 8, agi: 16, con: 10, int: 20, luk: 14, cha: 16 },
    skills: ['yiyang', 'huichun', 'feiyan'], inner: 'shenzhao', light: 'feiyan', favorNeed: 3,
  },
  yangguo: {
    id: 'yangguo', name: '杨过', title: '神雕大侠', loc: 'zhongnan', sect: 'gumu', level: 6,
    desc: '神雕大侠，独臂持玄铁重剑，情深不寿。',
    attr: { str: 18, agi: 16, con: 14, int: 12, luk: 8, cha: 14 },
    skills: ['xuantie', 'baigu', 'feiyan'], inner: 'jiuyin', light: 'feiyan', favorNeed: 3,
  },
  xiaolongnv: {
    id: 'xiaolongnv', name: '小龙女', title: '古墓传人', loc: 'zhongnan', sect: 'gumu', level: 6,
    desc: '古墓传人，清冷绝尘，玉女素心剑法出神入化。',
    attr: { str: 10, agi: 20, con: 12, int: 16, luk: 10, cha: 16 },
    skills: ['yunvjian', 'huichun', 'feiyan'], inner: 'jiuyin', light: 'feiyan', favorNeed: 3,
  },
  zhangwuji: {
    id: 'zhangwuji', name: '张无忌', title: '明教教主', loc: 'guangming', sect: 'mingjiao', level: 7,
    desc: '明教教主，九阳神功与乾坤大挪移集于一身，宅心仁厚。',
    attr: { str: 16, agi: 14, con: 20, int: 16, luk: 12, cha: 12 },
    skills: ['qiankun', 'taijiquan', 'shenxing'], inner: 'jiuyang', light: 'shenxing', favorNeed: 3,
  },
  zhaomin: {
    id: 'zhaomin', name: '赵敏', title: '绍敏郡主', loc: 'dadu', sect: 'huashan', level: 6,
    desc: '元朝郡主，机智果敢，痴心一片。',
    attr: { str: 10, agi: 16, con: 10, int: 18, luk: 12, cha: 18 },
    skills: ['pixie', 'huichun', 'shenxing'], inner: 'zixia', light: 'shenxing', favorNeed: 3,
  },
  qiaofeng: {
    id: 'qiaofeng', name: '乔峰', title: '丐帮帮主', loc: 'junshan', sect: 'gaibang', level: 7,
    desc: '丐帮帮主，豪气干云，降龙十八掌刚猛无俦。',
    attr: { str: 22, agi: 14, con: 18, int: 12, luk: 8, cha: 14 },
    skills: ['xianglong', 'dagoubang', 'feiyan'], inner: 'hunyuan', light: 'feiyan', favorNeed: 3,
  },
  duanyu: {
    id: 'duanyu', name: '段誉', title: '大理世子', loc: 'dali', sect: 'xiaoyao', level: 6,
    desc: '大理世子，凌波微步、六脉神剑皆得奇遇。',
    attr: { str: 8, agi: 18, con: 10, int: 18, luk: 16, cha: 14 },
    skills: ['liuyang', 'yiyang', 'lingbo'], inner: 'beiming', light: 'lingbo', favorNeed: 3,
  },
  wangyuyan: {
    id: 'wangyuyan', name: '王语嫣', title: '曼陀山庄', loc: 'dali', sect: 'xiaoyao', level: 5,
    desc: '过目不忘，通晓天下武学典籍，可惜不会武功。',
    attr: { str: 6, agi: 10, con: 8, int: 22, luk: 12, cha: 18 },
    skills: ['huichun', 'feiyan'], inner: 'shenzhao', light: 'feiyan', favorNeed: 3,
  },
  xuzhu: {
    id: 'xuzhu', name: '虚竹', title: '灵鹫宫主', loc: 'shaolin', sect: 'xiaoyao', level: 6,
    desc: '少林小和尚，误打误撞得逍遥派七十年功力。',
    attr: { str: 14, agi: 10, con: 18, int: 16, luk: 20, cha: 10 },
    skills: ['tianshan', 'shengsi', 'lingbo'], inner: 'beiming', light: 'lingbo', favorNeed: 3,
  },
  weixiaobao: {
    id: 'weixiaobao', name: '韦小宝', title: '天地会香主', loc: 'yangzhou', sect: null, level: 5,
    desc: '扬州丽春院出身，机灵狡黠，福缘深厚。',
    attr: { str: 8, agi: 14, con: 10, int: 14, luk: 20, cha: 20 },
    skills: ['baigu', 'huichun', 'shenxing'], inner: 'xixing', light: 'shenxing', favorNeed: 3,
  },
  hufei: {
    id: 'hufei', name: '胡斐', title: '雪山飞狐', loc: 'xiyu', sect: null, level: 6,
    desc: '辽东大侠胡一刀之子，刀法凌厉，快意恩仇。',
    attr: { str: 16, agi: 18, con: 12, int: 10, luk: 10, cha: 12 },
    skills: ['huashanjian', 'xuantie', 'feiyan'], inner: 'hunyuan', light: 'feiyan', favorNeed: 3,
  },
  azi: {
    id: 'azi', name: '阿紫', title: '星宿派', loc: 'xiyu', sect: null, level: 5,
    desc: '星宿派小师妹，刁蛮任性，用毒手法阴毒。',
    attr: { str: 10, agi: 16, con: 10, int: 12, luk: 8, cha: 10 },
    skills: ['baigu', 'shengsi', 'feiyan'], inner: 'xixing', light: 'feiyan', favorNeed: 3,
  },
};

/* ================= 敌人 ================= */
const ENEMIES = {
  bandit: { name: '山贼', level: 1, attr: { str: 8, agi: 6, con: 8, int: 4, luk: 4, cha: 4 }, skills: ['luohanquan'], inner: null, light: null, exp: 18, silver: 12, loot: [['jinchuang', 0.25]] },
  rogue: { name: '江湖游侠', level: 2, attr: { str: 12, agi: 12, con: 10, int: 8, luk: 6, cha: 8 }, skills: ['huashanjian'], inner: null, light: 'feiyan', exp: 30, silver: 20, loot: [['shaoya', 0.3]] },
  thug: { name: '采花贼', level: 2, attr: { str: 10, agi: 14, con: 8, int: 6, luk: 4, cha: 6 }, skills: ['baigu'], inner: null, light: 'feiyan', exp: 32, silver: 25, loot: [['jiedu', 0.3]] },
  bandit_chief: { name: '黑风寨主', level: 4, attr: { str: 16, agi: 10, con: 14, int: 6, luk: 6, cha: 6 }, skills: ['hama'], inner: 'hunyuan', light: 'feiyan', exp: 70, silver: 60, loot: [['pijia', 0.3], ['jinchuang', 0.5]] },
  shaolin_monk: { name: '少林武僧', level: 3, attr: { str: 14, agi: 10, con: 14, int: 8, luk: 6, cha: 8 }, skills: ['luohanquan'], inner: 'yijinjing', light: 'feiyan', exp: 45, silver: 30, loot: [['fozi', 0.15]] },
  wudang_taoist: { name: '武当道士', level: 3, attr: { str: 10, agi: 12, con: 12, int: 14, luk: 8, cha: 8 }, skills: ['taijiquan'], inner: 'chunyang', light: 'tiyun', exp: 48, silver: 32, loot: [['jinchuang', 0.35]] },
  emei_disciple: { name: '峨眉弟子', level: 3, attr: { str: 8, agi: 14, con: 10, int: 14, luk: 8, cha: 12 }, skills: ['emeijian'], inner: 'shenzhao', light: 'feiyan', exp: 45, silver: 30, loot: [['jinchuang', 0.35]] },
  gaibang_disciple: { name: '丐帮弟子', level: 3, attr: { str: 14, agi: 12, con: 12, int: 8, luk: 8, cha: 8 }, skills: ['dagoubang'], inner: 'hunyuan', light: 'feiyan', exp: 46, silver: 28, loot: [['shaoya', 0.4]] },
  mingjiao_believer: { name: '明教教徒', level: 4, attr: { str: 14, agi: 12, con: 14, int: 8, luk: 6, cha: 8 }, skills: ['yingzhao'], inner: 'jiuyang', light: 'shenxing', exp: 65, silver: 45, loot: [['neilidan', 0.25]] },
  riyue_cultist: { name: '日月神教教众', level: 5, attr: { str: 14, agi: 16, con: 12, int: 10, luk: 6, cha: 8 }, skills: ['pixie'], inner: 'xixing', light: 'shenxing', exp: 90, silver: 60, loot: [['neilidan', 0.3]] },
  wudu_disciple: { name: '五毒教弟子', level: 5, attr: { str: 12, agi: 14, con: 12, int: 12, luk: 6, cha: 6 }, skills: ['baigu'], inner: 'xixing', light: 'feiyan', exp: 88, silver: 55, loot: [['jiedu', 0.4]] },
  xiyu_monk: { name: '西域番僧', level: 6, attr: { str: 18, agi: 12, con: 16, int: 10, luk: 6, cha: 6 }, skills: ['hama'], inner: 'hunyuan', light: 'feiyan', exp: 130, silver: 80, loot: [['dahuan', 0.2]] },

  /* 门派掌门 */
  master_shaolin: { name: '玄慈方丈', level: 8, attr: { str: 22, agi: 12, con: 22, int: 18, luk: 10, cha: 14 }, skills: ['luohanquan', 'shizihou'], inner: 'yijinjing', light: 'feiyan', exp: 200, silver: 120, loot: [] },
  master_wudang: { name: '张三丰', level: 9, attr: { str: 20, agi: 20, con: 22, int: 26, luk: 16, cha: 18 }, skills: ['taijiquan', 'taijijian'], inner: 'chunyang', light: 'tiyun', exp: 260, silver: 150, loot: [] },
  master_huashan: { name: '岳不群', level: 8, attr: { str: 16, agi: 20, con: 16, int: 18, luk: 10, cha: 14 }, skills: ['huashanjian', 'pixie'], inner: 'zixia', light: 'feiyan', exp: 200, silver: 130, loot: [] },
  master_emei: { name: '灭绝师太', level: 8, attr: { str: 16, agi: 18, con: 16, int: 20, luk: 10, cha: 12 }, skills: ['emeijian', 'miejian'], inner: 'shenzhao', light: 'feiyan', exp: 200, silver: 120, loot: [] },
  master_junshan: { name: '洪七公', level: 9, attr: { str: 24, agi: 18, con: 18, int: 14, luk: 12, cha: 16 }, skills: ['xianglong', 'dagoubang'], inner: 'hunyuan', light: 'feiyan', exp: 260, silver: 150, loot: [] },
  master_zhongnan: { name: '林朝英', level: 8, attr: { str: 14, agi: 22, con: 16, int: 20, luk: 10, cha: 16 }, skills: ['yunvjian'], inner: 'jiuyin', light: 'feiyan', exp: 200, silver: 130, loot: [] },
  master_leigu: { name: '无崖子', level: 9, attr: { str: 16, agi: 18, con: 18, int: 26, luk: 14, cha: 14 }, skills: ['tianshan', 'shengsi'], inner: 'beiming', light: 'lingbo', exp: 260, silver: 150, loot: [] },
  master_guangming: { name: '阳顶天', level: 9, attr: { str: 22, agi: 14, con: 20, int: 18, luk: 10, cha: 14 }, skills: ['yingzhao', 'qiankun'], inner: 'jiuyang', light: 'shenxing', exp: 260, silver: 150, loot: [] },

  /* 十四天书 BOSS */
  tian_guinong: { name: '田归农', level: 6, attr: { str: 16, agi: 16, con: 14, int: 10, luk: 8, cha: 10 }, skills: ['huashanjian'], inner: 'hunyuan', light: 'feiyan', exp: 120, silver: 90, loot: [['jinchuang', 0.5]] },
  walaerqi: { name: '瓦耳拉齐', level: 6, attr: { str: 14, agi: 18, con: 12, int: 10, luk: 8, cha: 8 }, skills: ['baigu'], inner: 'xixing', light: 'feiyan', exp: 120, silver: 90, loot: [] },
  zhuotianxiong: { name: '卓天雄', level: 6, attr: { str: 18, agi: 12, con: 16, int: 8, luk: 6, cha: 8 }, skills: ['luohanquan'], inner: 'yijinjing', light: 'feiyan', exp: 130, silver: 100, loot: [] },
  xuedao: { name: '血刀老祖', level: 7, attr: { str: 20, agi: 16, con: 16, int: 10, luk: 8, cha: 8 }, skills: ['baigu', 'xuantie'], inner: 'xixing', light: 'feiyan', exp: 170, silver: 120, loot: [] },
  aobai: { name: '鳌拜', level: 7, attr: { str: 22, agi: 10, con: 20, int: 8, luk: 6, cha: 8 }, skills: ['luohanquan', 'hama'], inner: 'yijinjing', light: 'feiyan', exp: 160, silver: 140, loot: [] },
  zhangzhaozhong: { name: '张召重', level: 7, attr: { str: 18, agi: 16, con: 16, int: 12, luk: 8, cha: 8 }, skills: ['taijijian'], inner: 'chunyang', light: 'tiyun', exp: 165, silver: 110, loot: [] },
  yuzhenzi: { name: '玉真子', level: 7, attr: { str: 16, agi: 18, con: 14, int: 14, luk: 8, cha: 10 }, skills: ['huashanjian', 'taijijian'], inner: 'zixia', light: 'feiyan', exp: 170, silver: 110, loot: [] },
  miao_renfeng: { name: '苗人凤', level: 8, attr: { str: 20, agi: 20, con: 16, int: 12, luk: 10, cha: 12 }, skills: ['huashanjian', 'dujiu'], inner: 'zixia', light: 'feiyan', exp: 190, silver: 120, loot: [] },
  jiumozhi: { name: '鸠摩智', level: 8, attr: { str: 18, agi: 16, con: 18, int: 22, luk: 10, cha: 10 }, skills: ['yiyang', 'tianshan'], inner: 'yijinjing', light: 'feiyan', exp: 220, silver: 150, loot: [] },
  baizizai: { name: '白自在', level: 8, attr: { str: 22, agi: 14, con: 18, int: 10, luk: 8, cha: 10 }, skills: ['xuantie', 'dagoubang'], inner: 'hunyuan', light: 'feiyan', exp: 220, silver: 150, loot: [] },
  jinlun: { name: '金轮法王', level: 9, attr: { str: 24, agi: 14, con: 22, int: 18, luk: 10, cha: 10 }, skills: ['longxiang', 'hama'], inner: 'yijinjing', light: 'feiyan', exp: 280, silver: 180, loot: [] },
  chengkun: { name: '成昆', level: 9, attr: { str: 18, agi: 18, con: 18, int: 18, luk: 10, cha: 10 }, skills: ['baigu', 'yiyang'], inner: 'jiuyin', light: 'feiyan', exp: 280, silver: 180, loot: [] },
  ouyangfeng: { name: '欧阳锋', level: 10, attr: { str: 26, agi: 18, con: 22, int: 14, luk: 8, cha: 10 }, skills: ['hama', 'xuanming'], inner: 'jiuyin', light: 'feiyan', exp: 340, silver: 220, loot: [] },
  dongfang: { name: '东方不败', level: 11, attr: { str: 20, agi: 30, con: 20, int: 20, luk: 12, cha: 14 }, skills: ['kuihua', 'pixie'], inner: 'xixing', light: 'shenxing', exp: 500, silver: 400, loot: [] },
};

/* ================= 十四天书（主线） ================= */
const BOOKS = [
  { id: 'feihu', name: '飞狐外传', loc: 'xiyu', boss: 'tian_guinong', req: 5, desc: '雪山之下，一段恩怨情仇。' },
  { id: 'baima', name: '白马啸西风', loc: 'xiyu', boss: 'walaerqi', req: 5, desc: '大漠深处，白马长嘶，西风猎猎。' },
  { id: 'yuanyang', name: '鸳鸯刀', loc: 'yangzhou', boss: 'zhuotianxiong', req: 6, desc: '鸳鸯双刀，仁者无敌。' },
  { id: 'liancheng', name: '连城诀', loc: 'xiangyang', boss: 'xuedao', req: 6, desc: '一座连城宝藏，照见人性之贪。' },
  { id: 'luding', name: '鹿鼎记', loc: 'dadu', boss: 'aobai', req: 6, desc: '朝堂与江湖，权谋与义气。' },
  { id: 'shujian', name: '书剑恩仇录', loc: 'dadu', boss: 'zhangzhaozhong', req: 7, desc: '书剑飘零，家国恩仇。' },
  { id: 'bijian', name: '碧血剑', loc: 'huashan', boss: 'yuzhenzi', req: 7, desc: '碧血丹心，剑指奸邪。' },
  { id: 'xueshan', name: '雪山飞狐', loc: 'xiyu', boss: 'miao_renfeng', req: 7, desc: '雪山之巅，一刀一剑，恩怨难断。' },
  { id: 'tianlong', name: '天龙八部', loc: 'shaolin', boss: 'jiumozhi', req: 8, desc: '众生皆苦，求而不得。' },
  { id: 'xiake', name: '侠客行', loc: 'taohua', boss: 'baizizai', req: 8, desc: '侠客岛上，太玄经图，武功自成。' },
  { id: 'shendiao', name: '神雕侠侣', loc: 'zhongnan', boss: 'jinlun', req: 9, desc: '问世间情为何物，直教生死相许。' },
  { id: 'yitian', name: '倚天屠龙记', loc: 'guangming', boss: 'chengkun', req: 9, desc: '宝刀屠龙，号令天下，莫敢不从。' },
  { id: 'shediao', name: '射雕英雄传', loc: 'huashan', boss: 'ouyangfeng', req: 9, desc: '侠之大者，为国为民。' },
  { id: 'xiaoao', name: '笑傲江湖', loc: 'heimuya', boss: 'dongfang', req: 11, desc: '笑傲江湖，谁与争锋。' },
];

/* ================= 天书剧情对话 ================= */
const BOOK_STORY = {
  feihu: [
    { speaker: '田归农', text: '“《飞狐外传》乃我天龙门镇派之物，识相的快快退去！”' },
    { speaker: '你', text: '“江湖传闻，天书出世，有德者居之。今日便来领教高招。”' },
  ],
  baima: [
    { speaker: '瓦耳拉齐', text: '“大漠孤烟，白马西风。小娃娃，你可知这《白马啸西风》的来历？”' },
    { speaker: '你', text: '“不知。但我知道，它不该落在你手里。”' },
  ],
  yuanyang: [
    { speaker: '卓天雄', text: '“鸳鸯双刀，仁者无敌。你若能胜我，天书自当奉上。”' },
    { speaker: '你', text: '“一言为定。”' },
  ],
  liancheng: [
    { speaker: '血刀老祖', text: '“嘿嘿，连城宝藏的线索就在此书之中，你也想分一杯羹？”' },
    { speaker: '你', text: '“我要的只是天书，不是宝藏。”' },
  ],
  luding: [
    { speaker: '鳌拜', text: '“大胆反贼，竟敢觊觎朝廷之物！来人，拿下！”' },
    { speaker: '你', text: '“《鹿鼎记》在你这等奸臣手里，才是暴殄天物。”' },
  ],
  shujian: [
    { speaker: '张召重', text: '“书剑恩仇，岂是你能插手？我火手判官的剑可不长眼。”' },
    { speaker: '你', text: '“那便看看是谁的剑更快。”' },
  ],
  bijian: [
    { speaker: '玉真子', text: '“碧血丹心，剑指奸邪？可笑，这《碧血剑》的剑谱我早已参透。”' },
    { speaker: '你', text: '“参透了又如何，心不正，剑亦不正。”' },
  ],
  xueshan: [
    { speaker: '苗人凤', text: '“金面佛苗人凤，在此候你多时。胜我，天书归你。”' },
    { speaker: '你', text: '“苗大侠，得罪了！”' },
  ],
  tianlong: [
    { speaker: '鸠摩智', text: '“阿弥陀佛。小施主与我佛有缘，这部《天龙八部》不如交予贫僧供奉。”' },
    { speaker: '你', text: '“大师既知缘法，便该知道强求不得。”' },
  ],
  xiake: [
    { speaker: '白自在', text: '“我白自在纵横江湖数十年，从未服人。就凭你也想取《侠客行》？”' },
    { speaker: '你', text: '“白老前辈，今日之后，或许便要改改这规矩了。”' },
  ],
  shendiao: [
    { speaker: '金轮法王', text: '“问世间情为何物？这《神雕侠侣》的武学，与我国师更是有缘。”' },
    { speaker: '你', text: '“有缘无分，法王还是请回吧。”' },
  ],
  yitian: [
    { speaker: '成昆', text: '“倚天屠龙，号令天下。你当真以为凭武功便能夺去？”' },
    { speaker: '你', text: '“凭的是道理，也是这双拳头。”' },
  ],
  shediao: [
    { speaker: '欧阳锋', text: '“哈哈哈！《射雕英雄传》！得此书者，天下第一！”' },
    { speaker: '你', text: '“西毒前辈，倒行逆施，终究会付出代价。”' },
  ],
  xiaoao: [
    { speaker: '东方不败', text: '“天下武功，无坚不摧，唯快不破。你，也配与我动手？”' },
    { speaker: '你', text: '“配不配，试过才知道。”' },
  ],
};

/* 事件说话人（用于对话头像与名字） */
const EVENT_SPEAKERS = {
  bandit: '山贼', rogue: '江湖游侠', old_beggar: '老乞丐', wounded: '受伤的侠客',
  storyteller: '说书先生', thug: '采花贼', cave: '幽深山洞', peddler: '行脚商人',
  advice: '白发老者', taohua_treasure: '石室木箱', wudu: '五毒教弟子', riyue: '日月神教教众',
  xiaoyao_guest: '逍遥派门人', wine: '虬髯大汉',
};

/* ================= 队友羁绊 ================= */
const BONDS = [
  { id: 'xiakui', name: '侠侣同心', members: ['guojing', 'huangrong'], desc: '郭靖与黄蓉同队：全队气血 +10%、防御 +10%。', effect: { hpPct: 10, defPct: 10 } },
  { id: 'shendiao', name: '神雕侠侣', members: ['yangguo', 'xiaolongnv'], desc: '杨过与小龙女同队：全队暴击 +8%、速度 +6。', effect: { crit: 8, spd: 6 } },
  { id: 'tianlong', name: '天龙双绝', members: ['duanyu', 'wangyuyan'], desc: '段誉与王语嫣同队：全队内力 +15%、集气 +10%。', effect: { mpPct: 15, qiPct: 10 } },
  { id: 'shaolin', name: '少林逍遥', members: ['xuzhu', 'qiaofeng'], desc: '虚竹与乔峰同队：全队外功加成 +12%。', effect: { atkPct: 12 } },
  { id: 'mingjiao', name: '明教双星', members: ['zhangwuji', 'zhaomin'], desc: '张无忌与赵敏同队：全队暴击 +6%、闪避 +6。', effect: { crit: 6, dodge: 6 } },
  { id: 'xingxiu', name: '西域双煞', members: ['hufei', 'azi'], desc: '胡斐与阿紫同队：全队攻击附带中毒几率。', effect: { poisonPct: 15 } },
];

/* ================= 奇遇事件 ================= */
const EVENTS = [
  {
    id: 'bandit', locs: ['*'], weight: 14,
    text: '林间小道忽地窜出几个持刀山贼，拦住去路：“此山是我开，此树是我栽，要想从此过，留下买路财！”',
    options: [
      { label: '拔剑迎战', act: () => { S.event = null; Battle.start(['bandit', 'bandit']); return null; } },
      { label: '破财消灾（-10 两）', act: () => { if (S.silver < 10) return '你囊中羞涩，山贼哈哈大笑，竟放你走了。'; S.silver -= 10; return '你交出十两银子，山贼扬长而去。'; } },
    ],
  },
  {
    id: 'rogue', locs: ['*'], weight: 12,
    text: '一位背着长剑的江湖游侠拦住你，拱手道：“阁下气度不凡，可否切磋一二？”',
    options: [
      { label: '欣然应战', act: () => { S.event = null; Battle.start(['rogue']); return null; } },
      { label: '婉言谢绝', act: () => '游侠哈哈一笑，抱拳离去。' },
    ],
  },
  {
    id: 'old_beggar', locs: ['*'], weight: 8,
    text: '路边一个衣衫褴褛的老乞丐向你伸出手：“行行好吧，给口饭吃……”',
    options: [
      { label: '给十两银子', act: () => {
        if (S.silver < 10) return '你摸了摸空空的钱袋，老乞丐摇摇头走了。';
        S.silver -= 10;
        if (Math.random() < 0.45) {
          const books = ['book_huichun', 'book_xianglong', 'book_dujiu', 'book_jiuyang', 'book_liuyang'];
          const id = books[Math.floor(Math.random() * books.length)];
          giveItem(id, 1);
          return '老乞丐嘿嘿一笑，塞给你一本秘籍：' + ITEMS[id].name + '！';
        }
        return '老乞丐连声道谢，你心里莫名畅快。';
      } },
      { label: '施舍一只烧鸡', act: () => {
        if (!takeItem('shaoya', 1)) return '你身上没有烧鸡，老乞丐悻悻离去。';
        giveItem('jinchuang', 1);
        return '老乞丐啃着烧鸡，随手丢给你一瓶金创药：“小子，有缘！”';
      } },
      { label: '不予理会', act: () => '你径直走过，身后传来一声若有若无的叹息。' },
    ],
  },
  {
    id: 'wounded', locs: ['*'], weight: 8,
    text: '路边草丛中躺着一位身受重伤的侠客，气息微弱，向你投来求救的目光。',
    options: [
      { label: '用金创药救治', act: () => {
        if (!takeItem('jinchuang', 1)) return '你翻遍行囊也没有金创药，只得作罢。';
        S.reputation += 10;
        giveItem('dahuan', 1);
        return '侠客缓过气来，感激地递给你一颗大还丹：“大恩不言谢！”';
      } },
      { label: '帮他包扎伤口', act: () => { advanceDay(1); S.reputation += 5; return '你撕下衣角为他包扎，耽误了半日行程。'; } },
      { label: '事不关己', act: () => '你摇摇头，加快脚步离去。' },
    ],
  },
  {
    id: 'storyteller', locs: ['xiangyang', 'yangzhou', 'dadu', 'dali'], weight: 10,
    text: '茶楼里说书先生正讲到精彩处：“话说当年华山论剑，东邪西毒南帝北丐中神通……”',
    options: [
      { label: '打赏五两听个痛快', act: () => {
        if (S.silver < 5) return '你囊中羞涩，只能站着听了几句。';
        S.silver -= 5;
        S.party.forEach(c => gainExp(c, 15));
        return '你听得入神，对武学之道又多了几分领悟（全队经验 +15）。';
      } },
      { label: '听听就走', act: () => '你听了几句便起身离开。' },
    ],
  },
  {
    id: 'thug', locs: ['*'], weight: 8,
    text: '街角传来女子的惊叫声——一个采花贼正欲行不轨！',
    options: [
      { label: '路见不平', act: () => { S.event = null; Battle.start(['thug']); return null; } },
      { label: '悄悄走开', act: () => '你眉头一皱，终究没有回头。' },
    ],
  },
  {
    id: 'cave', locs: ['*'], weight: 9,
    text: '你在山壁上发现一个隐蔽的山洞，洞口蛛网密布，隐隐透出寒气。',
    options: [
      { label: '举火把进去探个究竟', act: () => {
        const r = Math.random();
        if (r < 0.35) { S.event = null; Battle.start(['bandit_chief']); return null; }
        if (r < 0.7) {
          const loot = ['qinggangjian', 'yupei', 'neilidan', 'dahuan', 'xuantieling'];
          const id = loot[Math.floor(Math.random() * loot.length)];
          giveItem(id, 1);
          return '你在洞中找到一件旧物：' + ITEMS[id].name + '！';
        }
        S.party.forEach(c => gainExp(c, 20));
        return '洞中石壁上刻着前人留下的武学心得，你细细参详，若有所悟（全队经验 +20）。';
      } },
      { label: '不冒这个险', act: () => '你转身离开，山洞依旧黑洞洞地张着口。' },
    ],
  },
  {
    id: 'peddler', locs: ['*'], weight: 7,
    text: '一个挑着担子的行脚商人凑上来：“客官，我这有大还丹、内力丹，便宜卖！”',
    options: [
      { label: '买一颗大还丹（60 两）', act: () => {
        if (S.silver < 60) return '你摸了摸钱袋，商人撇撇嘴走开了。';
        S.silver -= 60; giveItem('dahuan', 1);
        return '你以半价买到一颗大还丹。';
      } },
      { label: '买一瓶内力丹（30 两）', act: () => {
        if (S.silver < 30) return '你摸了摸钱袋，商人撇撇嘴走开了。';
        S.silver -= 30; giveItem('neilidan', 1);
        return '你以半价买到一瓶内力丹。';
      } },
      { label: '摇头离开', act: () => '商人挑起担子，吆喝着走远了。' },
    ],
  },
  {
    id: 'advice', locs: ['*'], weight: 4,
    text: '一位白发老者见你根骨清奇，抚须笑道：“小友，老夫观你面相，是个练武的料子。”',
    options: [
      { label: '恭敬请教', act: () => {
        const k = ATTR_KEYS[Math.floor(Math.random() * ATTR_KEYS.length)];
        S.party[0].attr[k] += 1;
        const st = stats(S.party[0]);
        S.party[0].hp = Math.min(st.hpMax, S.party[0].hp + 20);
        return '老者在你肩上拍了一掌，你只觉一股暖流涌遍全身——' + ATTR_NAMES[k] + ' +1！';
      } },
      { label: '谦虚告辞', act: () => '老者笑而不语，飘然而去。' },
    ],
  },
  {
    id: 'taohua_treasure', locs: ['taohua'], weight: 30, once: true,
    text: '你在桃花岛一处石室中发现一只落满灰尘的木箱，箱上刻着“软猬甲”三字。',
    options: [
      { label: '打开箱子', act: () => {
        giveItem('ruanweijia', 1);
        giveItem('book_jiuyang', 1);
        return '箱中赫然是一件软猬甲，还有一本《九阳神功》秘籍！';
      } },
      { label: '原样放回', act: () => '你恋恋不舍地合上了箱子。' },
    ],
  },
  {
    id: 'wudu', locs: ['dali', 'xiyu', 'emei'], weight: 10,
    text: '一名五毒教弟子正在向路人兜售毒虫，见你走来，阴恻恻地笑道：“试试我的宝贝？”',
    options: [
      { label: '教训他', act: () => { S.event = null; Battle.start(['wudu_disciple']); return null; } },
      { label: '绕道而行', act: () => '你捂着鼻子快步走开。' },
    ],
  },
  {
    id: 'riyue', locs: ['heimuya', 'dadu'], weight: 14,
    text: '几个日月神教教众拦住去路：“奉教主之命，闲杂人等不得靠近黑木崖！”',
    options: [
      { label: '硬闯', act: () => { S.event = null; Battle.start(['riyue_cultist', 'riyue_cultist']); return null; } },
      { label: '暂避锋芒', act: () => '你退后几步，教众冷笑一声不再理会。' },
    ],
  },
  {
    id: 'xiaoyao_guest', locs: ['leigu', 'huashan'], weight: 8,
    text: '一位逍遥派门人见你武功不俗，笑道：“听闻无崖子前辈广收门徒，小友可有意？”',
    options: [
      { label: '求教一二', act: () => {
        if (Math.random() < 0.5) {
          const msg = learnSkill(S.party[0], 'lingbo');
          return '门人指点你几句轻功要诀——' + msg;
        }
        return '门人摇头：“你天资尚浅，再练练吧。”';
      } },
      { label: '婉拒', act: () => '门人稽首而去。' },
    ],
  },
  {
    id: 'wine', locs: ['xiangyang', 'yangzhou', 'dadu', 'junshan'], weight: 8,
    text: '酒肆里一位虬髯大汉拍案大笑：“好酒！小兄弟，可敢与我对饮三碗？”',
    options: [
      { label: '与他痛饮（-5 两）', act: () => {
        if (S.silver < 5) return '你囊中羞涩，大汉摆摆手自顾自喝了。';
        S.silver -= 5;
        S.party[0].attr.cha += 1;
        S.reputation += 5;
        return '三碗烈酒下肚，你与大汉称兄道弟，江湖上又多了一段佳话（魅力 +1，声望 +5）。';
      } },
      { label: '推辞不饮', act: () => '大汉哈哈一笑，也不再强求。' },
    ],
  },
];
