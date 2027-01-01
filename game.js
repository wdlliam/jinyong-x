'use strict';

/* ================= 全局状态 ================= */
let S = null;
const SAVE_KEY = 'jinyongx_save_v3';
const NG_KEY = 'jinyongx_ng';
const MAX_SKILL_CAP = 15;

/* ================= 武学工具 ================= */
function addSkillRaw(c, id, lv) {
  c.skills.push({ id: id, lv: lv || 1, exp: 0, cap: MAX_SKILL_LV });
}

function skillOf(c, id) {
  return c.skills.find(function (s) { return s.id === id; }) || null;
}

function skillLv(c, id) {
  const s = skillOf(c, id);
  return s ? s.lv : 0;
}

function hasSkill(c, id) {
  return !!skillOf(c, id);
}

function skillNeed(lv) {
  return 30 + lv * 25;
}

function skillAddExp(c, id, n) {
  const s = skillOf(c, id);
  if (!s) return '';
  const cap = s.cap || MAX_SKILL_LV;
  if (s.lv >= cap) return '';
  s.exp += n;
  let up = 0;
  while (s.lv < cap && s.exp >= skillNeed(s.lv)) {
    s.exp -= skillNeed(s.lv);
    s.lv++;
    up++;
  }
  if (up > 0) {
    const nm = SKILLS[id].name;
    addLog(c.name + ' 的「' + nm + '」精进至第 ' + s.lv + ' 层！');
    return c.name + ' 的「' + nm + '」精进至第 ' + s.lv + ' 层！';
  }
  return '';
}

/* ================= 队友羁绊 ================= */
function activeBonds() {
  if (typeof S === 'undefined' || !S || !S.party) return [];
  const ids = S.party.map(function (c) { return c.id; });
  return BONDS.filter(function (b) {
    return b.members.every(function (m) { return ids.indexOf(m) >= 0; });
  });
}

/* ================= 属性面板 ================= */
function stats(c) {
  const a = c.attr;
  const L = c.level || 1;
  const inner = c.inner ? SKILLS[c.inner] : null;
  const light = c.light ? SKILLS[c.light] : null;
  const ilv = inner ? (skillLv(c, c.inner) || 1) : 1;
  const llv = light ? (skillLv(c, c.light) || 1) : 1;
  const is = 1 + 0.15 * (ilv - 1);
  const ls = 1 + 0.15 * (llv - 1);
  const ip = (inner && inner.passive) || {};
  const lp = (light && light.passive) || {};

  let hpMax = 60 + a.con * 12 + L * 10;
  let mpMax = 30 + a.int * 8 + L * 5;
  let def = 5 + a.con * 1.2 + L * 1;
  let spd = 5 + a.agi * 2;
  let crit = 5 + a.agi * 0.25 + a.luk * 0.15;
  let dodge = 3 + a.agi * 0.25;
  let atk = 0;

  hpMax *= 1 + (ip.hpPct || 0) * is / 100;
  mpMax *= 1 + (ip.mpPct || 0) * is / 100;
  def *= 1 + (ip.defPct || 0) * is / 100;
  spd += (lp.spd || 0) * ls;
  dodge += (lp.dodge || 0) * ls;
  crit += (ip.crit || 0) * is;

  const innerPower = inner ? ((inner.innerBase || 10) + ilv * 6) * (1 + a.int / 200) : 0;
  const regen = (ip.regen || 0) * is;
  const drain = (ip.drain || 0) * is;

  /* 门派天赋 */
  const t = (c.sect && SECT_TALENTS[c.sect]) || null;
  const ttype = t ? t.type : '';
  if (ttype === 'def') def *= 1 + 0.015 * L;
  if (ttype === 'crit') crit += 0.6 * L;
  if (ttype === 'dodge') dodge += 0.5 * L;
  if (ttype === 'spd') spd *= 1.15;

  /* 队友羁绊加成 */
  const bonds = activeBonds();
  const be = { hpPct: 0, mpPct: 0, defPct: 0, atkPct: 0, crit: 0, spd: 0, dodge: 0, qiPct: 0, poisonPct: 0 };
  bonds.forEach(function (b) {
    const e = b.effect || {};
    Object.keys(be).forEach(function (k) { if (e[k]) be[k] += e[k]; });
  });
  hpMax *= 1 + be.hpPct / 100;
  mpMax *= 1 + be.mpPct / 100;
  def *= 1 + be.defPct / 100;
  crit += be.crit;
  spd += be.spd;
  dodge += be.dodge;

  const qiRate = 1 + (ttype === 'qi' ? 0.2 : 0) + a.ding * 0.01 + be.qiPct / 100;
  const cureRate = (ttype === 'cure' ? 0.12 : 0) + a.ding * 0.004;
  const mpRegenPct = ttype === 'mpRegen' ? 0.04 : 0;
  const burnChance = ttype === 'burn' ? 0.2 : 0;

  const eq = c.equip || {};
  ['weapon', 'armor', 'acc'].forEach(function (slot) {
    const id = eq[slot];
    if (!id || !ITEMS[id]) return;
    const it = ITEMS[id];
    atk += it.atk || 0;
    def += it.def || 0;
    hpMax += it.hp || 0;
    mpMax += it.mp || 0;
    crit += it.crit || 0;
  });

  return {
    hpMax: Math.round(hpMax),
    mpMax: Math.round(mpMax),
    def: Math.round(def),
    atk: Math.round(atk),
    spd: Math.round(spd * 10) / 10,
    crit: Math.round(crit * 10) / 10,
    dodge: Math.round(dodge * 10) / 10,
    innerPower: Math.round(innerPower),
    regen: Math.round(regen),
    drain: drain,
    qiRate: Math.round(qiRate * 100) / 100,
    cureRate: Math.round(cureRate * 100) / 100,
    mpRegenPct: mpRegenPct,
    burnChance: burnChance,
    atkPct: be.atkPct,
    poisonPct: be.poisonPct,
    talent: t,
  };
}

/* 兵刃熟练度加成（每 200 点熟练度 +100% 威力） */
function profBonus(c, skillId) {
  const prof = PROF_OF[skillId];
  if (!prof || !c.prof) return 1;
  return 1 + (c.prof[prof] || 0) / 200;
}

function expNeed(lv) {
  return Math.round(50 * Math.pow(lv, 1.45));
}

/* ================= 角色 ================= */
function createPlayer(name, originId, sectId, attr) {
  const org = ORIGINS[originId];
  const sec = sectId ? SECTS[sectId] : null;
  const finalAttr = {};
  ATTR_KEYS.forEach(function (k) {
    finalAttr[k] = attr[k] + (org.bonus[k] || 0) + (sec ? (sec.bonus[k] || 0) : 0);
  });

  const p = {
    id: 'hero', name: name, origin: originId, sect: sectId || null, isPlayer: true,
    level: 1, exp: 0, points: 0,
    attr: finalAttr,
    skills: [],
    inner: null, light: null,
    equip: { weapon: null, armor: null, acc: null },
    row: 'front',
    prof: { quan: 10, jian: 10, dao: 10, qi: 10 },
  };

  const startSkills = sec ? sec.skills.slice() : ['luohanquan', 'feiyan'];
  startSkills.forEach(function (id) { addSkillRaw(p, id, 1); });
  startSkills.forEach(function (id) {
    const sk = SKILLS[id];
    if (sk.type === '内功' && !p.inner) p.inner = id;
    if (sk.type === '轻功' && !p.light) p.light = id;
  });

  const st = stats(p);
  p.hp = st.hpMax;
  p.mp = st.mpMax;
  return p;
}

function makeNPC(npcId) {
  const n = NPCS[npcId];
  const c = {
    id: npcId, name: n.name, title: n.title || '', sect: n.sect || null, isPlayer: false,
    level: n.level, exp: 0, points: 0,
    attr: Object.assign({}, n.attr),
    skills: [],
    inner: n.inner || null,
    light: n.light || null,
    equip: { weapon: null, armor: null, acc: null },
    row: 'front',
    prof: { quan: 10, jian: 10, dao: 10, qi: 10 },
  };
  const slv = Math.max(1, Math.min(MAX_SKILL_LV, n.level - 2));
  (n.skills || []).forEach(function (id) { addSkillRaw(c, id, slv); });
  const st = stats(c);
  c.hp = st.hpMax;
  c.mp = st.mpMax;
  return c;
}

function newGame(name, originId, sectId, attr, difficulty) {
  const org = ORIGINS[originId];
  const ng = Math.max(1, parseInt(localStorage.getItem(NG_KEY) || '1', 10) || 1);
  S = {
    ng: ng,
    difficulty: DIFFICULTY[difficulty] ? difficulty : 'normal',
    name: name,
    origin: originId,
    sect: sectId || null,
    party: [createPlayer(name, originId, sectId, attr)],
    location: 'xiangyang',
    day: 1,
    silver: org.silver,
    reputation: 0,
    contribution: 0,
    inventory: Object.assign({}, org.items),
    flags: {},
    favor: {},
    recruited: {},
    books: [],
    masters: [],
    log: [],
    event: null,
    tab: 'jianghu',
    sel: 0,
    over: false,
    battleStats: { fights: 0, wins: 0 },
  };
  addLog('你睁开双眼，发现自己置身于襄阳城头。远处金戈铁马，江湖风云，自此而起……');
  addLog('江湖传闻：集齐十四部天书者，可号令天下武林。');
  save();
  render();
}

/* ================= 通用工具 ================= */
function addLog(text) {
  if (!S) return;
  S.log.unshift('第' + S.day + '天 · ' + text);
  if (S.log.length > 150) S.log.length = 150;
}

function advanceDay(n) {
  S.day += (n || 1);
}

function giveItem(id, n) {
  if (!ITEMS[id]) return;
  S.inventory[id] = (S.inventory[id] || 0) + (n || 1);
}

function takeItem(id, n) {
  n = n || 1;
  if ((S.inventory[id] || 0) < n) return false;
  S.inventory[id] -= n;
  if (S.inventory[id] <= 0) delete S.inventory[id];
  return true;
}

function itemCount(id) {
  return S.inventory[id] || 0;
}

function gainExp(c, amount) {
  if (!c || amount <= 0) return 0;
  c.exp += amount;
  let ups = 0;
  while (c.exp >= expNeed(c.level)) {
    c.exp -= expNeed(c.level);
    c.level++;
    c.points += 3;
    ups++;
  }
  if (ups > 0) {
    const st = stats(c);
    c.hp = st.hpMax;
    c.mp = st.mpMax;
    addLog(c.name + ' 升至 ' + c.level + ' 级，获得 ' + (ups * 3) + ' 点属性点！');
    if (typeof sfx === 'function') sfx('lvl');
  }
  return ups;
}

function healAll() {
  S.party.forEach(function (c) {
    const st = stats(c);
    c.hp = st.hpMax;
    c.mp = st.mpMax;
  });
}

/* ================= 武学 / 装备 / 物品 ================= */
function learnSkill(c, id) {
  if (!SKILLS[id]) return '';
  if (hasSkill(c, id)) return c.name + ' 早已学会「' + SKILLS[id].name + '」。';
  if (c.skills.length >= MAX_SKILLS) {
    return '武学栏位已满（' + MAX_SKILLS + '/' + MAX_SKILLS + '），需先遗忘一门武学。';
  }
  addSkillRaw(c, id, 1);
  const sk = SKILLS[id];
  if (sk.type === '内功' && !c.inner) c.inner = id;
  if (sk.type === '轻功' && !c.light) c.light = id;
  addLog(c.name + ' 学会了「' + sk.name + '」！');
  return c.name + ' 学会了「' + sk.name + '」！';
}

function forgetSkill(c, id) {
  const i = c.skills.findIndex(function (s) { return s.id === id; });
  if (i < 0) return '';
  if (c.skills.length <= 1) return '至少需保留一门武学。';
  c.skills.splice(i, 1);
  if (c.inner === id) c.inner = null;
  if (c.light === id) c.light = null;
  addLog(c.name + ' 遗忘了「' + SKILLS[id].name + '」。');
  return c.name + ' 遗忘了「' + SKILLS[id].name + '」。';
}

function trainSkill(c, id) {
  const s = skillOf(c, id);
  if (!s) return '尚未学会该武学。';
  if (s.lv >= MAX_SKILL_LV) return '「' + SKILLS[id].name + '」已臻大成。';
  if (S.silver < 5) return '需 5 两银子打点闭关事宜。';
  S.silver -= 5;
  advanceDay(1);
  const up = skillAddExp(c, id, 25);
  const msg = c.name + ' 闭关一日，参研「' + SKILLS[id].name + '」（熟练度 +25）。';
  addLog(msg);
  return msg + (up ? ' ' + up : '');
}

function equipItem(c, itemId) {
  const it = ITEMS[itemId];
  if (!it || ['weapon', 'armor', 'acc'].indexOf(it.type) < 0) return '这不是装备。';
  if (itemCount(itemId) <= 0) return '背包里没有这件装备。';
  const slot = it.type;
  const old = c.equip[slot];
  takeItem(itemId, 1);
  if (old) giveItem(old, 1);
  c.equip[slot] = itemId;
  const st = stats(c);
  c.hp = Math.min(c.hp, st.hpMax);
  c.mp = Math.min(c.mp, st.mpMax);
  addLog(c.name + ' 装备了「' + it.name + '」。');
  return c.name + ' 装备了「' + it.name + '」' + (old ? '（换下「' + ITEMS[old].name + '」）' : '') + '。';
}

function unequip(c, slot) {
  const id = c.equip[slot];
  if (!id) return '';
  c.equip[slot] = null;
  giveItem(id, 1);
  const st = stats(c);
  c.hp = Math.min(c.hp, st.hpMax);
  c.mp = Math.min(c.mp, st.mpMax);
  return c.name + ' 卸下了「' + ITEMS[id].name + '」。';
}

function useConsumable(c, itemId, inBattle) {
  const it = ITEMS[itemId];
  if (!it || it.type !== 'consumable') return '无法使用。';
  if (itemCount(itemId) <= 0) return '背包里没有这件物品。';
  const st = stats(c);
  let msg = c.name + ' 使用了「' + it.name + '」：';
  if (it.heal) {
    const before = c.hp;
    c.hp = Math.min(st.hpMax, c.hp + it.heal);
    msg += '气血 +' + (c.hp - before) + '。';
  }
  if (it.mp) {
    const before = c.mp;
    c.mp = Math.min(st.mpMax, c.mp + it.mp);
    msg += '内力 +' + (c.mp - before) + '。';
  }
  if (it.cure && c.effects) {
    c.effects = c.effects.filter(function (e) { return e.type !== 'poison'; });
    msg += '解除了中毒。';
  }
  if (it.atkUp && inBattle) {
    addEff(c, 'atkUp', it.atkUp[0], it.atkUp[1]);
    msg += '酒意上涌，攻击提升！';
  }
  takeItem(itemId, 1);
  if (!inBattle) addLog(msg);
  return msg;
}

function readBook(c, itemId) {
  const it = ITEMS[itemId];
  if (!it || it.type !== 'book') return '这不是秘籍。';
  if (itemCount(itemId) <= 0) return '没有这本秘籍。';
  if (hasSkill(c, it.skill)) return c.name + ' 已经学会「' + SKILLS[it.skill].name + '」了。';
  if (c.skills.length >= MAX_SKILLS) return '武学栏位已满，需先遗忘一门武学。';
  takeItem(itemId, 1);
  const msg = learnSkill(c, it.skill);
  return msg + '（消耗了' + it.name + '）';
}

/* 残章：提高武学等级上限 */
function readPage(c, itemId) {
  const it = ITEMS[itemId];
  if (!it || it.type !== 'page') return '这不是残章。';
  if (itemCount(itemId) <= 0) return '没有这卷残章。';
  const s = skillOf(c, it.skill);
  if (!s) return c.name + ' 尚未学会「' + SKILLS[it.skill].name + '」，无法参悟残章。';
  const cap = s.cap || MAX_SKILL_LV;
  if (cap >= MAX_SKILL_CAP) return '「' + SKILLS[it.skill].name + '」的等级上限已达 ' + MAX_SKILL_CAP + ' 层。';
  s.cap = cap + 1;
  takeItem(itemId, 1);
  const msg = c.name + ' 参悟残章，「' + SKILLS[it.skill].name + '」等级上限提升至 ' + s.cap + ' 层！';
  addLog(msg);
  return msg;
}

/* 门派每日修炼 */
function sectTrain(idx) {
  if (!S.sect) return '你尚未拜师。';
  const sec = SECTS[S.sect];
  if (S.location !== sec.loc) return '需回本派山门修炼。';
  const list = SECT_TRAIN[S.sect] || [];
  const t = list[idx];
  if (!t) return '';
  if (S.silver < 5) return '需 5 两银子。';
  S.silver -= 5;
  advanceDay(1);
  const p = S.party[0];
  Object.keys(t.attr || {}).forEach(function (k) { p.attr[k] += t.attr[k]; });
  if (t.prof) p.prof[t.prof] = (p.prof[t.prof] || 0) + 1;
  const st = stats(p);
  p.hp = Math.min(st.hpMax, p.hp);
  p.mp = Math.min(st.mpMax, p.mp);
  const msg = p.name + ' 修习「' + t.name + '」一日：' + t.desc + '。';
  addLog(msg);
  return msg;
}

function setInner(c, id) {
  const sk = SKILLS[id];
  if (!sk || sk.type !== '内功') return;
  c.inner = id;
  const st = stats(c);
  c.hp = Math.min(c.hp, st.hpMax);
  c.mp = Math.min(c.mp, st.mpMax);
  addLog(c.name + ' 运转内功「' + sk.name + '」。');
}

function setLight(c, id) {
  const sk = SKILLS[id];
  if (!sk || sk.type !== '轻功') return;
  c.light = id;
  addLog(c.name + ' 施展轻功「' + sk.name + '」。');
}

function setRow(c, row) {
  c.row = row;
}

function allocPoint(c, attrKey) {
  if (c.points <= 0) return;
  c.points--;
  c.attr[attrKey]++;
  const st = stats(c);
  c.hp = Math.min(st.hpMax, c.hp + 12);
  c.mp = Math.min(st.mpMax, c.mp + 6);
}

/* ================= 队伍 / 好感 ================= */
function addFavor(npcId, n) {
  S.favor[npcId] = (S.favor[npcId] || 0) + n;
}

function recruit(npcId) {
  if (S.recruited[npcId]) return '对方已在队伍中。';
  if (S.party.length >= MAX_PARTY) return '队伍已满（最多 ' + MAX_PARTY + ' 人）。';
  const need = NPCS[npcId].favorNeed;
  if ((S.favor[npcId] || 0) < need) return '好感不足（需要 ' + need + '），对方还不愿与你同行。';
  const c = makeNPC(npcId);
  S.party.push(c);
  S.recruited[npcId] = true;
  addLog(c.name + ' 加入了队伍！');
  return c.name + ' 加入了队伍！';
}

/* ================= 门派 ================= */
function joinSect(sectId) {
  if (S.sect) return '你已有师门，不可再投他派。';
  const sec = SECTS[sectId];
  if (!sec) return '没有这个门派。';
  S.sect = sectId;
  const p = S.party[0];
  ATTR_KEYS.forEach(function (k) { if (sec.bonus[k]) p.attr[k] += sec.bonus[k]; });
  sec.skills.forEach(function (id) {
    if (!hasSkill(p, id)) learnSkill(p, id);
  });
  addLog('你拜入' + sec.name + '门下，得授本门武学！');
  return '你拜入' + sec.name + '门下，得授本门武学！';
}

function sectQuest() {
  if (!S.sect) return '你尚未拜师。';
  const sec = SECTS[S.sect];
  if (S.location !== sec.loc) return '需回本派山门接取门派任务。';
  if (S.event || Battle.active) return '';
  S.event = null;
  Battle.start(sec.quest.enemies, {
    noKill: true, canFlee: false,
    onWin: function () {
      S.contribution += sec.quest.reward;
      S.silver += 10;
      advanceDay(sec.quest.days);
      addLog('完成门派任务「' + sec.quest.name + '」，门派贡献 +' + sec.quest.reward + '。');
    },
  });
  return '';
}

function buyLibrary(skillId) {
  if (!S.sect) return '你尚未拜师，无法进入藏经阁。';
  const sec = SECTS[S.sect];
  const item = sec.library.find(function (x) { return x.skill === skillId; });
  if (!item) return '本派藏经阁没有这门武学。';
  const p = S.party[0];
  if (hasSkill(p, skillId)) return '你已学会这门武学。';
  if (S.contribution < item.cost) return '门派贡献不足（需 ' + item.cost + '，现有 ' + S.contribution + '）。';
  if (item.attr) {
    for (const k in item.attr) {
      if (p.attr[k] < item.attr[k]) return '属性不足：需 ' + ATTR_NAMES[k] + ' ' + item.attr[k] + '。';
    }
  }
  if (p.skills.length >= MAX_SKILLS) return '武学栏位已满（' + MAX_SKILLS + '/' + MAX_SKILLS + '），需先遗忘一门武学。';
  S.contribution -= item.cost;
  advanceDay(1);
  const msg = learnSkill(p, skillId);
  addLog('藏经阁参研一日：' + msg);
  return msg;
}

/* ================= 移动 / 探索 / 休息 ================= */
function travel(locId) {
  if (Battle.active) return;
  const loc = LOCATIONS[S.location];
  if (loc.links.indexOf(locId) < 0) return;
  if (S.event) return;
  S.location = locId;
  advanceDay(1);
  addLog('你来到了' + LOCATIONS[locId].name + '。');
  save();
  if (Math.random() < 0.22) {
    startEncounter();
  } else {
    render();
  }
}

function pickEvent() {
  const pool = EVENTS.filter(function (e) {
    if (e.once && S.flags['ev_' + e.id]) return false;
    if (!(e.locs.indexOf('*') >= 0 || e.locs.indexOf(S.location) >= 0)) return false;
    if (e.cond && !e.cond()) return false;
    return true;
  });
  if (!pool.length) return null;
  let total = 0;
  pool.forEach(function (e) { total += (e.weight || 10); });
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    r -= (pool[i].weight || 10);
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function explore() {
  if (Battle.active || S.event) return;
  advanceDay(1);
  const ev = pickEvent();
  if (!ev) {
    showResult('四下无事，你在附近转了一圈。');
    save();
    return;
  }
  if (ev.once) S.flags['ev_' + ev.id] = true;
  S.event = { id: ev.id, text: ev.text, options: ev.options };
  save();
  render();
}

function showResult(text) {
  S.event = { text: text, options: [{ label: '继续', act: function () { return null; } }] };
  render();
}

function chooseOption(i) {
  if (!S.event) return;
  const opt = S.event.options[i];
  if (!opt) return;
  const res = opt.act();
  if (typeof res === 'string') {
    S.event = { text: res, options: [{ label: '继续', act: function () { return null; } }] };
  } else if (res == null && !Battle.active) {
    S.event = null;
  }
  save();
  render();
}

function restAtInn() {
  if (S.event || Battle.active) return;
  if (!LOCATIONS[S.location].inn) return;
  if (S.silver < 10) {
    showResult('客栈掌柜斜眼看你：“客官，十两银子一晚。”你摸摸口袋，默默退了出来。');
    return;
  }
  S.silver -= 10;
  advanceDay(1);
  healAll();
  addLog('你在客栈歇了一晚，全队气血内力尽复。');
  showResult('你在客栈美美睡了一觉，全队气血、内力全部恢复。');
  save();
}

function meditate() {
  if (S.event || Battle.active) return;
  advanceDay(1);
  S.party.forEach(function (c) {
    const st = stats(c);
    c.hp = Math.min(st.hpMax, c.hp + Math.round(st.hpMax * 0.3));
    c.mp = Math.min(st.mpMax, c.mp + Math.round(st.mpMax * 0.35));
    // 运转中的内功略有精进
    if (c.inner) skillAddExp(c, c.inner, 8);
  });
  addLog('你打坐调息一日，气血内力略有恢复，内功亦有所精进。');
  showResult('你盘膝打坐，调息运气：全队气血恢复 30%，内力恢复 35%，运转中的内功熟练度 +8。');
  save();
}

function startEncounter() {
  const lv = S.party[0].level;
  const pool = ['bandit', 'rogue', 'thug'];
  if (lv >= 3) pool.push('bandit_chief', 'shaolin_monk', 'wudang_taoist', 'gaibang_disciple', 'emei_disciple');
  if (lv >= 5) pool.push('mingjiao_believer', 'riyue_cultist', 'wudu_disciple');
  if (lv >= 7) pool.push('xiyu_monk');
  const id = pool[Math.floor(Math.random() * pool.length)];
  const n = Math.min(3, 1 + Math.floor(Math.random() * 2));
  const enemies = [];
  for (let i = 0; i < n; i++) enemies.push(id);
  addLog('路上遇到拦路的敌人！');
  Battle.start(enemies);
}

/* ================= 华山论剑（三场连战） ================= */
const HLQ_FOES = ['ouyangfeng', 'jinlun', 'dongfang'];

function startHlq() {
  if (S.event || Battle.active) return;
  if (S.flags.hlq_done) { showResult('华山论剑已成往事，天下皆知你的威名。'); return; }
  if ((S.hlq || 0) === 0 && S.party[0].level < 8) {
    showResult('华山论剑非同小可，你的功力尚浅（建议 8 级以上再来）。');
    return;
  }
  S.event = null;
  startHlqNext();
}

function startHlqNext() {
  if (!S.hlq) S.hlq = 0;
  const idx = S.hlq;
  if (idx >= HLQ_FOES.length) {
    S.flags.hlq_done = true;
    addLog('华山论剑连战全胜！你已是天下第一。');
    save(); render();
    return;
  }
  const foeId = HLQ_FOES[idx];
  const foe = ENEMIES[foeId];
  addLog('华山论剑第 ' + (idx + 1) + ' 场：对战 ' + foe.name + '！');
  Battle.start([foeId], {
    noKill: true, canFlee: false,
    onWin: function () {
      S.hlq = idx + 1;
      S.reputation += 50;
      if (S.hlq >= HLQ_FOES.length) {
        S.flags.hlq_done = true;
        S.silver += 800;
        S.reputation += 200;
        addLog('华山论剑三战全胜！获得银两 800、声望 200！');
      } else {
        S.flags.nextHlq = true;
      }
    },
  });
}

/* ================= 掌门 / 天书 ================= */
function challengeMaster(sectId, masterId) {
  if (S.masters.indexOf(sectId) >= 0) {
    showResult('你已击败本派掌门，名震一方。');
    return;
  }
  S.event = null;
  Battle.start([masterId], {
    noKill: true, canFlee: false,
    onWin: function () {
      if (S.masters.indexOf(sectId) < 0) S.masters.push(sectId);
      S.reputation += 30;
      S.contribution += 10;
      addLog('你击败了' + ENEMIES[masterId].name + '，获得声望 30、门派贡献 10。');
    },
  });
}

function availableBooks() {
  return BOOKS.filter(function (b) { return b.loc === S.location && S.books.indexOf(b.id) < 0; });
}

function challengeBook(bookId) {
  const b = BOOKS.find(function (x) { return x.id === bookId; });
  if (!b) return;
  if (S.books.indexOf(bookId) >= 0) return;
  if (S.party[0].level < b.req) {
    showResult('你的功力尚浅（需 ' + b.req + ' 级），贸然出手只怕有去无回。');
    return;
  }
  S.event = null;
  Battle.start([b.boss], {
    noKill: true, canFlee: true,
    onWin: function () {
      if (S.books.indexOf(bookId) < 0) S.books.push(bookId);
      S.reputation += 50;
      addLog('你夺得天书《' + b.name + '》！（' + S.books.length + '/' + BOOKS.length + '）');
    },
  });
}

function ending() {
  const html = `
    <div class="modal-card ending">
      <div class="ending-seal">天书</div>
      <h2>武林盟主</h2>
      <p>十四部天书尽归你手：飞雪连天射白鹿，笑书神侠倚碧鸳。</p>
      <p>少林、武当、华山、峨眉、丐帮、古墓、逍遥、明教，八派掌门联名推举，你成为新一任武林盟主。</p>
      <p class="ending-quote">“侠之大者，为国为民。”</p>
      <div class="ending-stats">
        <span>历时 ${S.day} 天</span>
        <span>等级 ${S.party[0].level}</span>
        <span>声望 ${S.reputation}</span>
        <span>银两 ${S.silver}</span>
        <span>队伍 ${S.party.length} 人</span>
      </div>
      <button class="btn primary" onclick="closeModal(); uiRestart()">重新开始</button>
      <button class="btn" onclick="ngPlus()">开启新周目（敌人更强 · 掉落更丰）</button>
    </div>`;
  openModal(html);
}

function ngPlus() {
  try {
    const ng = Math.max(1, parseInt(localStorage.getItem(NG_KEY) || '1', 10) || 1);
    localStorage.setItem(NG_KEY, String(ng + 1));
  } catch (e) { /* ignore */ }
  closeModal();
  S = null;
  uiNewGame();
}

/* ================= 存档 ================= */
function save() {
  try {
    const data = JSON.parse(JSON.stringify(S));
    data.event = null;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch (e) { /* ignore */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    S = JSON.parse(raw);
    S.event = null;
    if (!S.books) S.books = [];
    if (!S.masters) S.masters = [];
    if (typeof S.contribution !== 'number') S.contribution = 0;
    if (!S.battleStats) S.battleStats = { fights: 0, wins: 0 };
    if (typeof S.sel !== 'number') S.sel = 0;
    if (!S.ng) S.ng = 1;
    if (!S.difficulty) S.difficulty = 'normal';
    S.party.forEach(function (c) {
      if (!c.attr.ding) c.attr.ding = 10;
      if (!c.prof) c.prof = { quan: 10, jian: 10, dao: 10, qi: 10 };
      (c.skills || []).forEach(function (s) { if (!s.cap) s.cap = MAX_SKILL_LV; });
    });
    return true;
  } catch (e) {
    return false;
  }
}

function hasSave() {
  try {
    return !!localStorage.getItem(SAVE_KEY);
  } catch (e) {
    return false;
  }
}
