'use strict';

/* ================= 战斗状态效果 ================= */
const EFF_NAMES = { atkUp: '攻↑', defUp: '防↑', defDown: '防↓', poison: '中毒', stun: '定身' };

function addEff(u, type, val, turns) {
  if (!u.effects) u.effects = [];
  const ex = u.effects.find(function (e) { return e.type === type && Math.abs((e.val || 0) - (val || 0)) < 1e-6; });
  if (ex) ex.turns = Math.max(ex.turns, turns);
  else u.effects.push({ type: type, val: val, turns: turns });
}

function getEff(u, type) {
  if (!u.effects) return 0;
  let v = 0;
  u.effects.forEach(function (e) { if (e.type === type) v += (e.val || 0); });
  return v;
}

function hasEff(u, type) {
  return !!(u.effects && u.effects.some(function (e) { return e.type === type; }));
}

/* ================= 敌人生成 ================= */
function makeEnemy(id) {
  let e = ENEMIES[id];
  if (!e) {
    const n = NPCS[id];
    if (n) {
      e = {
        name: n.name, level: n.level, attr: n.attr, skills: n.skills,
        inner: n.inner || null, light: n.light || null,
        exp: Math.round(30 * n.level), silver: 0, loot: [],
      };
    } else {
      e = ENEMIES.bandit;
    }
  }
  const c = {
    id: id, name: e.name, level: e.level, isPlayer: false,
    attr: Object.assign({}, e.attr),
    skills: [],
    inner: e.inner || null, light: e.light || null,
    equip: { weapon: null, armor: null, acc: null },
    exp: e.exp || 0, silver: e.silver || 0, loot: e.loot || [],
  };
  const slv = Math.max(1, Math.min(MAX_SKILL_LV, e.level - 1));
  (e.skills || []).forEach(function (id) { c.skills.push({ id: id, lv: slv, exp: 0, cap: MAX_SKILL_LV }); });

  /* 周目与难度缩放 */
  const diff = (typeof S !== 'undefined' && S && DIFFICULTY[S.difficulty]) ? DIFFICULTY[S.difficulty] : DIFFICULTY.normal;
  const mul = diff.enemyMul * (1 + 0.12 * (((typeof S !== 'undefined' && S && S.ng) ? S.ng : 1) - 1));
  if (mul !== 1) {
    ATTR_KEYS.forEach(function (k) { c.attr[k] = Math.max(1, Math.round(c.attr[k] * mul)); });
  }
  const st = stats(c);
  c.hp = st.hpMax;
  c.mp = st.mpMax;
  return c;
}

/* ================= 飘字 / 招式横幅 ================= */
function floatText(uid, text, cls) {
  if (typeof document === 'undefined' || !uid) return;
  const el = document.querySelector('[data-uid="' + uid + '"]');
  if (!el) return;
  const r = el.getBoundingClientRect();
  const d = document.createElement('div');
  d.className = 'float-dmg ' + (cls || '');
  d.textContent = text;
  d.style.left = (r.left + r.width / 2) + 'px';
  d.style.top = (r.top + 18) + 'px';
  document.body.appendChild(d);
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 900);
}

function skillBanner(name) {
  if (typeof document === 'undefined') return;
  let el = document.getElementById('skill-banner');
  if (!el) {
    el = document.createElement('div');
    el.id = 'skill-banner';
    document.body.appendChild(el);
  }
  el.textContent = name;
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
}

/* ================= 战斗主对象 ================= */
const Battle = {
  active: false,
  over: false,
  allies: [],
  enemies: [],
  order: [],
  idx: 0,
  round: 1,
  logs: [],
  phase: 'idle',   // idle | menu | skill | item | target | busy | result
  actor: null,
  pending: null,
  opts: {},
  result: null,
};

Battle.log = function (text, cls) {
  this.logs.push({ text: text, cls: cls || '' });
  if (this.logs.length > 80) this.logs.shift();
};

Battle.start = function (enemyIds, opts) {
  this.opts = opts || {};
  this.active = true;
  this.over = false;
  this.result = null;
  this.round = 1;
  this.idx = 0;
  this.logs = [];
  this.phase = 'busy';
  this.actor = null;
  this.pending = null;

  this.allies = S.party.map(function (c, i) {
    const b = JSON.parse(JSON.stringify(c));
    b.real = c;
    b.effects = [];
    b.cd = {};
    b.used = {};
    b.qi = 0;
    b.rage = 0;
    b.uid = 'a' + i;
    b.row = c.row || (i < 2 ? 'front' : 'back');
    return b;
  });
  this.enemies = enemyIds.map(function (id, i) {
    const e = makeEnemy(id);
    e.uid = 'e' + i;
    e.effects = [];
    e.cd = {};
    e.used = {};
    e.qi = 0;
    e.rage = 0;
    e.row = i < 2 ? 'front' : 'back';
    return e;
  });
  this.order = this.allies.concat(this.enemies).sort(function (a, b) {
    return stats(b).spd - stats(a).spd;
  });
  this.log('遭遇 ' + this.enemies.map(function (e) { return e.name; }).join('、') + '！');
  S.battleStats.fights++;
  render();
  setTimeout(function () { Battle.nextTurn(); }, 450);
};

Battle.tickEffects = function (u) {
  if (!u.effects) u.effects = [];
  const keep = [];
  const self = this;
  u.effects.forEach(function (e) {
    if (e.type === 'poison') {
      const dmg = Math.max(1, Math.round(e.val || 5));
      u.hp = Math.max(0, u.hp - dmg);
      self.log(u.name + ' 毒发，损失 ' + dmg + ' 点气血。', 'dmg');
      floatText(u.uid, '-' + dmg, 'poison');
    }
    if (e.type === 'stun') { keep.push(e); return; }
    e.turns--;
    if (e.turns > 0) keep.push(e);
  });
  u.effects = keep;
  if (u.hp <= 0) {
    this.log(u.name + ' 倒下了！', 'down');
    return;
  }
  const st = stats(u);
  if (st.regen) {
    const before = u.hp;
    u.hp = Math.min(st.hpMax, u.hp + st.regen);
    if (u.hp > before) floatText(u.uid, '+' + (u.hp - before), 'heal');
  }
  if (u.mp < st.mpMax) u.mp = Math.min(st.mpMax, u.mp + Math.round(st.mpMax * (0.05 + (st.mpRegenPct || 0))));
  if (st.cureRate && u.effects && u.effects.some(function (e) { return e.type !== 'stun'; }) && Math.random() < st.cureRate) {
    u.effects = u.effects.filter(function (e) { return e.type === 'stun'; });
    this.log(u.name + ' 真气流转，化解了负面状态。', 'heal');
  }
  gainQi(u, 8);
};

/* ================= 集气 / 怒气 ================= */
function gainQi(u, n) {
  if (!u || u.hp <= 0) return;
  const st = stats(u);
  u.qi = (u.qi || 0) + n * (st.qiRate || 1);
  while (u.qi >= 100) {
    u.qi -= 100;
    if ((u.rage || 0) < 6) u.rage = (u.rage || 0) + 1;
  }
}

Battle.nextTurn = function () {
  if (!this.active || this.over) return;
  if (this.checkEnd()) return;

  while (this.idx < this.order.length && this.order[this.idx].hp <= 0) this.idx++;
  if (this.idx >= this.order.length) {
    this.round++;
    this.idx = 0;
    this.order = this.allies.concat(this.enemies)
      .filter(function (u) { return u.hp > 0; })
      .sort(function (a, b) { return stats(b).spd - stats(a).spd; });
    if (!this.order.length) { this.checkEnd(); return; }
  }

  const unit = this.order[this.idx];
  if (!unit || unit.hp <= 0) { this.idx++; return this.nextTurn(); }

  this.tickEffects(unit);
  if (unit.hp <= 0) {
    render();
    if (this.checkEnd()) return;
    this.idx++;
    return setTimeout(function () { Battle.nextTurn(); }, 350);
  }

  if (hasEff(unit, 'stun')) {
    this.log(unit.name + ' 被定住身形，无法行动！', 'dmg');
    floatText(unit.uid, '定身', 'miss');
    unit.effects = unit.effects.filter(function (e) { return e.type !== 'stun'; });
    render();
    this.idx++;
    return setTimeout(function () { Battle.nextTurn(); }, 500);
  }

  // 冷却递减
  Object.keys(unit.cd || {}).forEach(function (k) {
    if (unit.cd[k] > 0) unit.cd[k]--;
  });

  if (this.allies.indexOf(unit) >= 0) {
    this.actor = unit;
    if (this.auto) {
      this.phase = 'busy';
      render();
      setTimeout(function () { Battle.autoAct(unit); }, 420);
      return;
    }
    this.phase = 'menu';
    render();
  } else {
    this.actor = unit;
    this.phase = 'busy';
    render();
    setTimeout(function () { Battle.enemyAct(unit); }, 520);
  }
};

/* ================= 伤害计算 ================= */
function calcHit(actor, target, skill, lv, skillId, mul) {
  const sa = stats(actor);
  const st = stats(target);
  const L = lv || 1;
  let base;

  if (!skill) {
    base = 25 + (actor.attr.str || 0) * 1.2;
    base *= 1 + sa.atk / 100;
  } else {
    const lvScale = 1 + 0.1 * (L - 1);
    const attrKey = skill.attr || 'str';
    const out = (skill.power || 60) * lvScale * (1 + (actor.attr[attrKey] || 0) * (skill.outCoef || 1) / 100);
    const inn = sa.innerPower * (skill.inCoef || 0.5);
    base = (out + inn) * (1 + sa.atk / 100);
    base *= profBonus(actor, skillId || '');
  }
  if (mul) base *= mul;
  base *= 1 + (sa.atkPct || 0) / 100;

  base *= 1 + getEff(actor, 'atkUp');
  base *= 0.9 + Math.random() * 0.2;

  let def = st.def * (1 + getEff(target, 'defUp')) * (1 - Math.min(0.6, getEff(target, 'defDown')));
  const ig = (skill && skill.effect && skill.effect.ignoreDef) || 0;
  def *= (1 - ig);

  let dmg = base * (100 / (100 + def * 1.5));

  if (Math.random() * 100 < st.dodge * 0.8) {
    return { dmg: 0, crit: false, missed: true };
  }
  const critRate = sa.crit + ((skill && skill.crit) || 0);
  const crit = Math.random() * 100 < critRate;
  if (crit) dmg *= 1.7;
  return { dmg: Math.max(1, Math.round(dmg)), crit: crit, missed: false };
}

Battle.applyDamage = function (actor, target, res, label) {
  if (res.missed) {
    this.log(target.name + ' 身形一闪，躲开了' + label + '！', 'miss');
    floatText(target.uid, '闪避', 'miss');
    if (typeof sfx === 'function') sfx('miss');
    return;
  }
  target.hp = Math.max(0, target.hp - res.dmg);
  this.log(actor.name + ' 的' + label + '击中 ' + target.name + '，造成 ' + res.dmg + ' 点伤害' + (res.crit ? '（暴击！）' : '') + '。', res.crit ? 'crit' : 'dmg');
  floatText(target.uid, (res.crit ? '暴击 ' : '') + '-' + res.dmg, res.crit ? 'crit' : 'dmg');
  if (typeof sfx === 'function') sfx(res.crit ? 'crit' : 'hit');
  gainQi(actor, 25);
  gainQi(target, 20);
  const sa = stats(actor);
  if (sa.drain && res.dmg > 0) {
    const gain = Math.round(res.dmg * sa.drain);
    actor.mp = Math.min(sa.mpMax, actor.mp + gain);
  }
  if (target.hp <= 0) this.log(target.name + ' 倒下了！', 'down');
};

/* ================= 技能执行 ================= */
Battle.useSkill = function (actor, target, skillId) {
  const sk = SKILLS[skillId];
  if (!sk) return;
  const entry = actor.skills.find(function (s) { return s.id === skillId; });
  const lv = entry ? entry.lv : 1;
  const sa = stats(actor);

  if (actor.mp < (sk.mp || 0)) {
    this.log(actor.name + ' 内力不足，无法施展「' + sk.name + '」！', 'miss');
    return;
  }
  if (actor.cd && actor.cd[skillId] > 0) {
    this.log('「' + sk.name + '」尚在冷却之中！', 'miss');
    return;
  }

  actor.mp -= (sk.mp || 0);
  if (sk.cd) { actor.cd = actor.cd || {}; actor.cd[skillId] = sk.cd; }
  if (!actor.used) actor.used = {};
  actor.used[skillId] = (actor.used[skillId] || 0) + 1;

  this.log(actor.name + ' 施展「' + sk.name + '」！', 'skill');
  if (this.allies.indexOf(actor) >= 0) skillBanner(sk.name);
  if (typeof sfx === 'function') sfx('skill');
  gainQi(actor, 18);

  /* 奥义：特定武学组合几率触发 */
  let aomy = null;
  if (sk.type === '外功') {
    aomy = AOMY.find(function (a) {
      if (a.skill !== skillId) return false;
      if (a.inner && actor.inner !== a.inner) return false;
      if (a.light && actor.light !== a.light) return false;
      return true;
    });
    if (aomy && Math.random() < aomy.chance + (actor.attr.int || 0) * 0.002) {
      this.log('【奥义】' + aomy.name + '！', 'crit');
      if (this.allies.indexOf(actor) >= 0) skillBanner(aomy.name);
    } else {
      aomy = null;
    }
  }
  const aomyMul = aomy ? aomy.mul : 1;

  if (sk.special === 'heal') {
    if (!target) return;
    const st = stats(target);
    const amt = Math.round(st.hpMax * (sk.heal || 0.3) * (1 + 0.1 * (lv - 1)));
    const before = target.hp;
    target.hp = Math.min(st.hpMax, target.hp + amt);
    this.log(target.name + ' 恢复了 ' + (target.hp - before) + ' 点气血。', 'heal');
    floatText(target.uid, '+' + (target.hp - before), 'heal');
    return;
  }

  if (sk.special === 'buff') {
    const buff = sk.buff || {};
    Object.keys(buff).forEach(function (k) {
      addEff(actor, k, buff[k][0], buff[k][1]);
    });
    this.log(actor.name + ' 气贯周身，攻防大增！', 'heal');
    floatText(actor.uid, '攻防↑', 'heal');
    return;
  }

  if (sk.special === 'aoe') {
    const foes = this.allies.indexOf(actor) >= 0 ? this.enemies : this.allies;
    for (let i = 0; i < foes.length; i++) {
      if (foes[i].hp <= 0) continue;
      const r = calcHit(actor, foes[i], sk, lv);
      this.applyDamage(actor, foes[i], r, sk.name);
    }
    return;
  }

  if (sk.special === 'debuff') {
    if (!target || target.hp <= 0) return;
    const ef = sk.effect || {};
    if (ef.stun && Math.random() < ef.stun) {
      addEff(target, 'stun', 0, 1);
      this.log(target.name + ' 被制住穴道，一时动弹不得！', 'dmg');
      floatText(target.uid, '定身', 'miss');
    }
    if (ef.poison) {
      addEff(target, 'poison', ef.poison[0], ef.poison[1]);
      this.log(target.name + ' 中毒了！', 'dmg');
      floatText(target.uid, '中毒', 'poison');
    }
    return;
  }

  /* 外功：可多段 */
  const hits = sk.hits || 1;
  for (let i = 0; i < hits; i++) {
    if (!target || target.hp <= 0) break;
    const r = calcHit(actor, target, sk, lv, skillId, aomyMul);
    this.applyDamage(actor, target, r, sk.name + (hits > 1 ? '第' + (i + 1) + '击' : ''));
  }

  /* 明教「圣火」天赋：攻击附带灼烧 */
  if (target && target.hp > 0 && sa.burnChance && Math.random() < sa.burnChance) {
    addEff(target, 'poison', 8, 2);
    this.log(target.name + ' 被圣火灼伤！', 'dmg');
  }

  /* 羁绊：西域双煞附带中毒 */
  if (target && target.hp > 0 && sa.poisonPct && Math.random() * 100 < sa.poisonPct) {
    addEff(target, 'poison', 8, 2);
    this.log(target.name + ' 中毒了！', 'dmg');
  }

  if (target && target.hp > 0) {
    const ef = sk.effect || {};
    if (ef.stun && Math.random() < ef.stun) {
      addEff(target, 'stun', 0, 1);
      this.log(target.name + ' 被震得气血翻涌，一时动弹不得！', 'dmg');
      floatText(target.uid, '定身', 'miss');
    }
    if (ef.poison) {
      addEff(target, 'poison', ef.poison[0], ef.poison[1]);
      this.log(target.name + ' 中毒了！', 'dmg');
      floatText(target.uid, '中毒', 'poison');
    }
    if (ef.defDown && Math.random() < 0.8) {
      addEff(target, 'defDown', ef.defDown[0], ef.defDown[1]);
      this.log(target.name + ' 护体真气涣散，防御下降。', 'dmg');
      floatText(target.uid, '破防', 'miss');
    }
  }

  if (sk.healSelf) {
    const st = stats(actor);
    const amt = Math.round(st.hpMax * sk.healSelf * (1 + 0.1 * (lv - 1)));
    actor.hp = Math.min(st.hpMax, actor.hp + amt);
    this.log(actor.name + ' 气息绵长，恢复了 ' + amt + ' 点气血。', 'heal');
    floatText(actor.uid, '+' + amt, 'heal');
  }
};

Battle.ults = function (actor) {
  const list = [];
  (actor.skills || []).forEach(function (s) {
    const u = ULTIMATES[s.id];
    if (u && (actor.rage || 0) >= u.rage) list.push({ id: s.id, u: u, lv: s.lv });
  });
  return list;
};

Battle.pickUlt = function (skillId) {
  if (!this.active || this.phase !== 'ult') return;
  const actor = this.actor;
  const u = ULTIMATES[skillId];
  if (!u) return;
  if ((actor.rage || 0) < u.rage) { this.log('怒气不足！', 'miss'); render(); return; }
  const entry = actor.skills.find(function (s) { return s.id === skillId; });
  const sk = SKILLS[skillId];
  this.log(actor.name + ' 怒喝一声，绝招「' + u.name + '」！', 'crit');
  skillBanner(u.name);
  if (u.aoe) {
    actor.rage -= u.rage;
    const foes = this.allies.indexOf(actor) >= 0 ? this.enemies : this.allies;
    for (let i = 0; i < foes.length; i++) {
      if (foes[i].hp <= 0) continue;
      const r = calcHit(actor, foes[i], sk, entry ? entry.lv : 1, skillId, u.mul);
      this.applyDamage(actor, foes[i], r, u.name);
    }
    this.finishAction();
    return;
  }
  this.pending = { type: 'ult', skill: skillId, side: 'enemy' };
  this.phase = 'target';
  render();
};

Battle.executeUlt = function (actor, target, skillId) {
  const u = ULTIMATES[skillId];
  const sk = SKILLS[skillId];
  const entry = actor.skills.find(function (s) { return s.id === skillId; });
  actor.rage -= u.rage;
  const hits = u.hits || 1;
  for (let i = 0; i < hits; i++) {
    if (!target || target.hp <= 0) break;
    const r = calcHit(actor, target, sk, entry ? entry.lv : 1, skillId, u.mul);
    this.applyDamage(actor, target, r, u.name + (hits > 1 ? '第' + (i + 1) + '击' : ''));
  }
};

Battle.execute = function (actor, action, target, skillId) {
  if (action === 'attack') {
    const r = calcHit(actor, target, null, 1);
    this.applyDamage(actor, target, r, '攻击');
  } else if (action === 'skill') {
    this.useSkill(actor, target, skillId);
  } else if (action === 'defend') {
    addEff(actor, 'defUp', 0.5, 2);
    this.log(actor.name + ' 凝神防御，护体真气大增。', 'heal');
    floatText(actor.uid, '防御', 'heal');
  }
};

/* ================= 玩家操作 ================= */
Battle.menu = function (action) {
  if (!this.active || this.phase !== 'menu') return;
  if (action === 'attack') {
    this.phase = 'target';
    this.pending = { type: 'attack', side: 'enemy' };
    render();
    return;
  }
  if (action === 'skill') { this.phase = 'skill'; render(); return; }
  if (action === 'ult') { this.phase = 'ult'; render(); return; }
  if (action === 'item') { this.phase = 'item'; render(); return; }
  if (action === 'defend') {
    this.execute(this.actor, 'defend');
    this.finishAction();
    return;
  }
  if (action === 'flee') {
    if (this.opts.canFlee === false) { this.log('此战不可退避！', 'miss'); render(); return; }
    if (Math.random() < 0.55) {
      this.log('你瞅准破绽，带着众人脱身而去。', 'heal');
      this.end(false, true);
    } else {
      this.log('逃跑失败！', 'miss');
      this.finishAction();
    }
  }
};

Battle.back = function () {
  if (!this.active) return;
  if (this.phase === 'target' || this.phase === 'skill' || this.phase === 'item' || this.phase === 'ult') {
    this.phase = 'menu';
    this.pending = null;
    render();
  }
};

Battle.pickSkill = function (skillId) {
  if (!this.active || this.phase !== 'skill') return;
  const actor = this.actor;
  const sk = SKILLS[skillId];
  if (!sk) return;
  if (actor.mp < (sk.mp || 0)) { this.log('内力不足！', 'miss'); render(); return; }
  if (actor.cd && actor.cd[skillId] > 0) { this.log('武学尚在冷却！', 'miss'); render(); return; }

  if (sk.special === 'buff') {
    this.execute(actor, 'skill', actor, skillId);
    this.finishAction();
    return;
  }
  if (sk.special === 'aoe') {
    this.execute(actor, 'skill', null, skillId);
    this.finishAction();
    return;
  }
  const side = sk.special === 'heal' ? 'ally' : 'enemy';
  this.pending = { type: 'skill', skill: skillId, side: side };
  this.phase = 'target';
  render();
};

Battle.pickItem = function (itemId) {
  if (!this.active || this.phase !== 'item') return;
  const it = ITEMS[itemId];
  if (!it || it.type !== 'consumable' || itemCount(itemId) <= 0) return;
  this.pending = { type: 'item', item: itemId, side: 'ally' };
  this.phase = 'target';
  render();
};

Battle.clickUnit = function (side, index) {
  if (!this.active || this.phase !== 'target' || !this.pending) return;
  const p = this.pending;
  const target = side === 'enemy' ? this.enemies[index] : this.allies[index];
  if (!target || target.hp <= 0) return;
  if (p.side !== side) return;

  if (p.type === 'attack') {
    this.execute(this.actor, 'attack', target);
  } else if (p.type === 'skill') {
    this.execute(this.actor, 'skill', target, p.skill);
  } else if (p.type === 'ult') {
    this.executeUlt(this.actor, target, p.skill);
  } else if (p.type === 'item') {
    const msg = useConsumable(target, p.item, true);
    this.log(msg, 'heal');
  }
  this.pending = null;
  this.finishAction();
};

Battle.finishAction = function () {
  if (this.over) return;
  this.phase = 'busy';
  this.pending = null;
  render();
  this.idx++;
  setTimeout(function () { Battle.nextTurn(); }, 700);
};

/* ================= 敌方 AI ================= */
/* ================= 自动战斗 ================= */
Battle.auto = false;

Battle.toggleAuto = function () {
  this.auto = !this.auto;
  render();
  if (this.auto && this.phase === 'menu' && this.actor) {
    const a = this.actor;
    this.phase = 'busy';
    render();
    setTimeout(function () { Battle.autoAct(a); }, 300);
  }
};

Battle.autoAct = function (unit) {
  if (!this.active || this.over) return;
  const foes = this.enemies.filter(function (e) { return e.hp > 0; });
  if (!foes.length) { this.idx++; this.nextTurn(); return; }
  const target = foes.slice().sort(function (a, b) { return a.hp - b.hp; })[0];

  const ults = this.ults(unit);
  if (ults.length) {
    const u = ults[0];
    this.log(unit.name + ' 怒喝一声，绝招「' + u.u.name + '」！', 'crit');
    if (typeof sfx === 'function') sfx('ult');
    skillBanner(u.u.name);
    if (u.u.aoe) {
      unit.rage -= u.u.rage;
      const sk = SKILLS[u.id];
      const entry = unit.skills.find(function (s) { return s.id === u.id; });
      const self = this;
      foes.forEach(function (e) {
        const r = calcHit(unit, e, sk, entry ? entry.lv : 1, u.id, u.u.mul);
        self.applyDamage(unit, e, r, u.u.name);
      });
    } else {
      this.executeUlt(unit, target, u.id);
    }
  } else {
    const usable = (unit.skills || []).filter(function (s) {
      const k = SKILLS[s.id];
      if (!k) return false;
      if (k.type !== '外功' && k.special !== 'aoe' && k.special !== 'debuff') return false;
      if (unit.mp < (k.mp || 0)) return false;
      if (unit.cd && unit.cd[s.id] > 0) return false;
      return true;
    });
    if (usable.length && Math.random() < 0.75) {
      const pick = usable[Math.floor(Math.random() * usable.length)];
      this.useSkill(unit, target, pick.id);
    } else {
      this.execute(unit, 'attack', target);
    }
  }
  render();
  setTimeout(function () { Battle.idx++; Battle.nextTurn(); }, 620);
};

Battle.enemyAct = function (u) {
  if (!this.active || this.over) return;
  const alive = this.allies.filter(function (a) { return a.hp > 0; });
  if (!alive.length) { this.checkEnd(); return; }

  const front = alive.filter(function (a) { return (a.row || 'front') === 'front'; });
  let pool = front.length ? front : alive;
  if (Math.random() < 0.35) pool = alive;
  let target = pool[Math.floor(Math.random() * pool.length)];

  const usable = [];
  (u.skills || []).forEach(function (entry) {
    const sk = SKILLS[entry.id];
    if (!sk) return;
    if (sk.type !== '外功' && sk.special !== 'aoe' && sk.special !== 'debuff') return;
    if (u.mp < (sk.mp || 0)) return;
    if (u.cd && u.cd[entry.id] > 0) return;
    usable.push(entry.id);
  });

  let skillId = null;
  if (usable.length && Math.random() < 0.74) {
    skillId = usable[Math.floor(Math.random() * usable.length)];
  }

  if (skillId) this.execute(u, 'skill', target, skillId);
  else this.execute(u, 'attack', target);

  render();
  setTimeout(function () { Battle.idx++; Battle.nextTurn(); }, 780);
};

/* ================= 胜负与结算 ================= */
Battle.checkEnd = function () {
  if (!this.active || this.over) return false;
  const enemiesAlive = this.enemies.some(function (e) { return e.hp > 0; });
  const alliesAlive = this.allies.some(function (a) { return a.hp > 0; });
  if (!enemiesAlive) { this.end(true); return true; }
  if (!alliesAlive) { this.end(false); return true; }
  return false;
};

Battle.end = function (win, fled) {
  if (this.over) return;
  this.over = true;
  this.phase = 'result';

  // 同步回真实角色 + 武学熟练度
  this.allies.forEach(function (a) {
    if (a.real) {
      a.real.hp = Math.max(1, a.hp);
      a.real.mp = a.mp;
      Object.keys(a.used || {}).forEach(function (id) {
        skillAddExp(a.real, id, (a.used[id] || 1) * 3);
      });
      if (a.real.inner) skillAddExp(a.real, a.real.inner, 4);
    }
  });

  if (fled) {
    this.result = { win: false, fled: true, text: '成功脱身', exp: 0, silver: 0, loot: [] };
    render();
    return;
  }

  if (win) {
    if (typeof sfx === 'function') sfx('win');
    const totalExp = this.enemies.reduce(function (s, e) { return s + (e.exp || 0); }, 0);
    const totalSilver = this.enemies.reduce(function (s, e) { return s + (e.silver || 0); }, 0);
    S.silver += totalSilver;
    S.reputation += Math.max(1, Math.round(totalExp / 10));
    S.battleStats.wins++;
    this.allies.forEach(function (a) { if (a.real) gainExp(a.real, totalExp); });
    const got = [];
    this.enemies.forEach(function (e) {
      (e.loot || []).forEach(function (pair) {
        if (Math.random() < pair[1]) {
          giveItem(pair[0], 1);
          got.push(ITEMS[pair[0]].name);
        }
      });
    });
    this.result = { win: true, text: '战斗胜利', exp: totalExp, silver: totalSilver, loot: got };
    addLog('战斗胜利，获得经验 ' + totalExp + '、银两 ' + totalSilver + '。');
    if (this.opts.onWin) this.opts.onWin();
  } else {
    if (typeof sfx === 'function') sfx('lose');
    const lost = Math.min(S.silver, Math.round(S.silver * 0.2));
    S.silver -= lost;
    S.party.forEach(function (c) {
      const st = stats(c);
      c.hp = Math.max(1, Math.round(st.hpMax * 0.3));
      c.mp = Math.round(st.mpMax * 0.3);
    });
    S.location = 'xiangyang';
    this.result = {
      win: false,
      text: '你被击倒，醒来时已在襄阳客栈。损失 ' + lost + ' 两银子。',
      exp: 0, silver: 0, loot: [],
    };
    addLog('你战败了，被路人抬回襄阳客栈。');
  }
  render();
};

Battle.close = function () {
  this.active = false;
  this.over = false;
  this.result = null;
  this.phase = 'idle';
  this.allies = [];
  this.enemies = [];
  this.pending = null;
  this.actor = null;
  this.opts = {};
  save();
  if (S && !S.over && S.books.length >= BOOKS.length) {
    S.over = true;
    save();
    ending();
    return;
  }
  render();
};

/* ================= 战斗界面渲染 ================= */
function renderBattle() {
  const el = document.getElementById('battle');
  if (!el) return;
  if (!Battle.active) {
    el.classList.add('hidden');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hidden');

  if (Battle.phase === 'result' && Battle.result) {
    const r = Battle.result;
    const lootHtml = (r.loot && r.loot.length) ? '<p class="bloot">获得物品：' + esc(r.loot.join('、')) + '</p>' : '';
    el.innerHTML = '<div class="battle-result' + (r.win ? '' : ' lose') + '">' +
      '<div class="br-seal">' + (r.win ? '胜' : (r.fled ? '退' : '败')) + '</div>' +
      '<h2>' + esc(r.text) + '</h2>' +
      (r.exp ? '<p>经验 +' + r.exp + '</p>' : '') +
      (r.silver ? '<p>银两 +' + r.silver + '</p>' : '') +
      lootHtml +
      '<button class="btn primary" onclick="Battle.close()">继续江湖</button>' +
      '</div>';
    return;
  }

  function unitCard(u, side, idx) {
    const st = stats(u);
    const hpPct = Math.max(0, Math.min(100, Math.round(u.hp / st.hpMax * 100)));
    const mpPct = Math.max(0, Math.min(100, Math.round(u.mp / st.mpMax * 100)));
    const dead = u.hp <= 0;
    const effs = (u.effects || []).map(function (e) { return EFF_NAMES[e.type] || e.type; }).join(' ');
    const targetable = Battle.phase === 'target' && Battle.pending &&
      ((Battle.pending.side === 'enemy' && side === 'enemy') || (Battle.pending.side === 'ally' && side === 'ally'));
    const cls = 'bunit' + (dead ? ' dead' : '') + (targetable ? ' targetable' : '') + (Battle.actor === u ? ' acting' : '') + (side === 'enemy' ? ' foe' : '');
    const click = targetable ? 'onclick="Battle.clickUnit(\'' + side + '\',' + idx + ')"' : '';
    return '<div class="' + cls + '" data-uid="' + u.uid + '" ' + click + '>' +
      '<div class="bunit-head">' +
      sealHtml(u.name, unitColor(u), 'sm') +
      '<div class="bunit-title">' +
      '<div class="bunit-name">' + esc(u.name) + '<span>Lv.' + u.level + '</span></div>' +
      '<div class="bar hp"><i style="width:' + hpPct + '%"></i></div>' +
      '<div class="bar mp"><i style="width:' + mpPct + '%"></i></div>' +
      '</div></div>' +
      '<div class="bar qi"><i style="width:' + Math.max(0, Math.min(100, Math.round(u.qi || 0))) + '%"></i></div>' +
      '<div class="bunit-foot"><span>' + Math.max(0, u.hp) + '/' + st.hpMax + '</span>' +
      '<span class="rage">怒 ' + (u.rage || 0) + '</span>' +
      (effs ? '<span class="eff">' + effs + '</span>' : '') + '</div>' +
      '</div>';
  }

  function rowHtml(units, side, rowKey) {
    const cards = [];
    units.forEach(function (u, i) {
      if ((u.row || 'front') === rowKey) cards.push(unitCard(u, side, i));
    });
    if (!cards.length) return '';
    return '<div class="formation ' + rowKey + '">' + cards.join('') + '</div>';
  }

  const enemyBack = rowHtml(Battle.enemies, 'enemy', 'back');
  const enemyFront = rowHtml(Battle.enemies, 'enemy', 'front');
  const allyFront = rowHtml(Battle.allies, 'ally', 'front');
  const allyBack = rowHtml(Battle.allies, 'ally', 'back');

  // 出手顺序条
  let orderHtml = '';
  if (Battle.order && Battle.order.length) {
    orderHtml = Battle.order.map(function (u, i) {
      const cur = i === Battle.idx;
      const dead = u.hp <= 0;
      return '<span class="order-chip' + (cur ? ' cur' : '') + (dead ? ' dead' : '') + '">' + esc(u.name) + '</span>';
    }).join('');
  }

  let actionHtml = '';
  if (Battle.phase === 'menu') {
    const a = Battle.actor;
    const hasUlt = (a.skills || []).some(function (s) { return ULTIMATES[s.id]; });
    actionHtml = '<div class="bmenu">' +
      '<button class="btn primary" onclick="Battle.menu(\'attack\')">普通攻击</button>' +
      '<button class="btn" onclick="Battle.menu(\'skill\')">武学</button>' +
      (hasUlt ? '<button class="btn ult-btn' + ((a.rage || 0) < 2 ? ' disabled' : '') + '"' +
        ((a.rage || 0) < 2 ? ' disabled' : '') +
        ' onclick="Battle.menu(\'ult\')">绝招<small>怒气 ' + (a.rage || 0) + '/6</small></button>' : '') +
      '<button class="btn" onclick="Battle.menu(\'item\')">物品</button>' +
      '<button class="btn" onclick="Battle.menu(\'defend\')">防御</button>' +
      '<button class="btn ghost" onclick="Battle.menu(\'flee\')">逃跑</button>' +
      '</div>';
  } else if (Battle.phase === 'ult') {
    const actor = Battle.actor;
    const list = actor.skills.filter(function (s) { return ULTIMATES[s.id]; });
    actionHtml = '<div class="bmenu">' +
      list.map(function (s) {
        const u = ULTIMATES[s.id];
        const no = (actor.rage || 0) < u.rage;
        return '<button class="btn skill-btn' + (no ? ' disabled' : '') + '"' + (no ? ' disabled' : '') +
          ' onclick="Battle.pickUlt(\'' + s.id + '\')">' +
          '<b>' + esc(u.name) + '</b>' +
          '<small>怒气 ' + u.rage + ' · ' + (u.aoe ? '群攻' : '单体') + ' · ×' + u.mul + '</small>' +
          '</button>';
      }).join('') +
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>';
  } else if (Battle.phase === 'skill') {
  } else if (Battle.phase === 'skill') {
    const actor = Battle.actor;
    const list = actor.skills.filter(function (s) {
      const sk = SKILLS[s.id];
      return sk && sk.type !== '内功' && sk.type !== '轻功';
    });
    actionHtml = '<div class="bmenu">' +
      list.map(function (s) {
        const sk = SKILLS[s.id];
        const noMp = actor.mp < (sk.mp || 0);
        const cd = (actor.cd && actor.cd[s.id]) || 0;
        const dis = noMp || cd > 0;
        return '<button class="btn skill-btn' + (dis ? ' disabled' : '') + '"' + (dis ? ' disabled' : '') +
          ' onclick="Battle.pickSkill(\'' + s.id + '\')">' +
          '<b>' + esc(sk.name) + '</b>' +
          '<small>Lv.' + s.lv + ' · 内力 ' + (sk.mp || 0) + (cd > 0 ? ' · 冷却 ' + cd : '') + '</small>' +
          '</button>';
      }).join('') +
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>';
  } else if (Battle.phase === 'item') {
    const items = Object.keys(S.inventory).filter(function (id) {
      return ITEMS[id] && ITEMS[id].type === 'consumable';
    });
    actionHtml = '<div class="bmenu">' +
      (items.length ? items.map(function (id) {
        return '<button class="btn" onclick="Battle.pickItem(\'' + id + '\')">' +
          ITEMS[id].name + '<small>×' + S.inventory[id] + '</small></button>';
      }).join('') : '<span class="hint">没有可用物品</span>') +
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>';
  } else if (Battle.phase === 'target') {
    actionHtml = '<div class="bmenu"><span class="hint">' +
      (Battle.pending && Battle.pending.side === 'ally' ? '请选择己方目标' : '请选择攻击目标') +
      '</span><button class="btn ghost" onclick="Battle.back()">取消</button></div>';
  } else {
    actionHtml = '<div class="bmenu"><span class="hint">' + (Battle.actor ? esc(Battle.actor.name) + ' 行动中……' : '……') + '</span></div>';
  }

  const logs = Battle.logs.slice(-9).map(function (l) {
    return '<div class="blog-line ' + l.cls + '">' + esc(l.text) + '</div>';
  }).join('');

  el.innerHTML = '<div class="battle-scene">' +
    '<div class="battle-topbar">' +
      '<div class="round-chip">第 ' + Battle.round + ' 回合</div>' +
      '<div class="order-bar">' + orderHtml + '</div>' +
      '<div class="turn-chip">' + (Battle.actor && Battle.phase !== 'result' ? esc(Battle.actor.name) + ' 行动' : '') + '</div>' +
      '<button class="btn xs auto-btn' + (Battle.auto ? ' on' : '') + '" onclick="Battle.toggleAuto()">自动：' + (Battle.auto ? '开' : '关') + '</button>' +
    '</div>' +
    '<div class="battle-stage">' +
      '<div class="side enemies">' + enemyBack + enemyFront + '</div>' +
      '<div class="stage-mark">战</div>' +
      '<div class="side allies">' + allyFront + allyBack + '</div>' +
    '</div>' +
    '<div class="battle-bottom">' +
      '<div class="battle-log">' + logs + '</div>' +
      '<div class="battle-cmd">' + actionHtml + '</div>' +
    '</div>' +
    '</div>';
}
