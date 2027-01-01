'use strict'; // 启用严格模式，避免隐式全局变量等错误

/* ================= 战斗状态效果 ================= */
const EFF_NAMES = { atkUp: '攻↑', defUp: '防↑', defDown: '防↓', poison: '中毒', stun: '定身' }; // 状态类型到显示简称的映射

function addEff(u, type, val, turns) { // 给单位 u 添加状态效果（同类型同数值则叠加持续时间）
  if (!u.effects) u.effects = []; // 没有状态列表则初始化
  const ex = u.effects.find(function (e) { return e.type === type && Math.abs((e.val || 0) - (val || 0)) < 1e-6; }); // 查找同类型且同数值的已有状态
  if (ex) ex.turns = Math.max(ex.turns, turns); // 已存在则延长到较大回合数
  else u.effects.push({ type: type, val: val, turns: turns }); // 不存在则新增状态
}

function getEff(u, type) { // 汇总单位某类型状态的效果数值之和
  if (!u.effects) return 0; // 无状态列表返回 0
  let v = 0; // 汇总值
  u.effects.forEach(function (e) { if (e.type === type) v += (e.val || 0); }); // 累加同类型状态数值
  return v; // 返回汇总值
}

function hasEff(u, type) { // 判断单位是否带有某类型状态
  return !!(u.effects && u.effects.some(function (e) { return e.type === type; })); // 存在任一该类型状态即 true
}

/* ================= 敌人生成 ================= */
function makeEnemy(id) { // 根据敌人/ NPC ID 创建战斗敌方单位
  let e = ENEMIES[id]; // 先查敌人模板
  if (!e) { // 敌人表里没有
    const n = NPCS[id]; // 尝试查 NPC 模板（掌门/天书 BOSS 可能复用 NPC）
    if (n) { // 找到 NPC 模板
      e = { // 用 NPC 数据拼出敌人模板
        name: n.name, level: n.level, attr: n.attr, skills: n.skills, // 名字/等级/属性/武学
        inner: n.inner || null, light: n.light || null, // 内功/轻功
        exp: Math.round(30 * n.level), silver: 0, loot: [], // 经验按等级折算，无银两/掉落
      };
    } else { // 两者都找不到
      e = ENEMIES.bandit; // 兜底使用山贼模板
    }
  }
  const c = { // 组装战斗单位对象
    id: id, name: e.name, level: e.level, isPlayer: false, // 标识/名字/等级/非玩家
    attr: Object.assign({}, e.attr), // 复制属性点
    skills: [], // 武学列表（下面填充）
    inner: e.inner || null, light: e.light || null, // 内功/轻功
    equip: { weapon: null, armor: null, acc: null }, // 装备槽初始为空
    exp: e.exp || 0, silver: e.silver || 0, loot: e.loot || [], // 击败奖励与掉落
  };
  const slv = Math.max(1, Math.min(MAX_SKILL_LV, e.level - 1)); // 敌人武学等级：等级-1，限制在 1~上限
  (e.skills || []).forEach(function (id) { c.skills.push({ id: id, lv: slv, exp: 0, cap: MAX_SKILL_LV }); }); // 逐门加入武学

  /* 周目与难度缩放 */
  const diff = (typeof S !== 'undefined' && S && DIFFICULTY[S.difficulty]) ? DIFFICULTY[S.difficulty] : DIFFICULTY.normal; // 读取当前难度配置（无则普通）
  const mul = diff.enemyMul * (1 + 0.12 * (((typeof S !== 'undefined' && S && S.ng) ? S.ng : 1) - 1)); // 综合倍率 = 难度倍率 × (1 + 0.12×周目增量)
  if (mul !== 1) { // 倍率不是 1 才需要缩放
    ATTR_KEYS.forEach(function (k) { c.attr[k] = Math.max(1, Math.round(c.attr[k] * mul)); }); // 逐项属性乘倍率（至少 1）
  }
  const st = stats(c); // 按缩放后属性计算属性上限
  c.hp = st.hpMax; // 气血回满
  c.mp = st.mpMax; // 内力回满
  return c; // 返回敌方单位
}

/* ================= 飘字 / 招式横幅 ================= */
function floatText(uid, text, cls) { // 在指定单位头顶显示漂浮文字（伤害/治疗等）
  if (typeof document === 'undefined' || !uid) return; // 非浏览器环境或无 uid 则返回
  const el = document.querySelector('[data-uid="' + uid + '"]'); // 找到单位对应的 DOM 元素
  if (!el) return; // 找不到元素则返回
  const r = el.getBoundingClientRect(); // 获取元素位置尺寸
  const d = document.createElement('div'); // 创建飘字节点
  d.className = 'float-dmg ' + (cls || ''); // 设置基础样式与类型样式
  d.textContent = text; // 设置飘字文本
  d.style.left = (r.left + r.width / 2) + 'px'; // 水平居中于单位
  d.style.top = (r.top + 18) + 'px'; // 位于单位顶部下方
  document.body.appendChild(d); // 挂到 body 上
  setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 900); // 900ms 后移除
}

function skillBanner(name) { // 屏幕中央显示招式名称横幅
  if (typeof document === 'undefined') return; // 非浏览器环境返回
  let el = document.getElementById('skill-banner'); // 复用已有横幅节点
  if (!el) { // 不存在则创建
    el = document.createElement('div'); // 创建节点
    el.id = 'skill-banner'; // 设置 id
    document.body.appendChild(el); // 挂到 body
  }
  el.textContent = name; // 设置招式名
  el.classList.remove('show'); // 先移除 show 以重置动画
  void el.offsetWidth; // 强制回流，保证重启动画
  el.classList.add('show'); // 再添加 show 触发动画
}

/* ================= 战斗主对象 ================= */
const Battle = { // 战斗状态与逻辑统一挂在此对象上
  active: false, // 是否处于战斗中
  over: false, // 战斗是否已结束
  allies: [], // 我方战斗单位数组
  enemies: [], // 敌方战斗单位数组
  order: [], // 本回合出手顺序数组
  idx: 0, // 当前行动者在 order 中的索引
  round: 1, // 当前回合数
  logs: [], // 战斗日志列表
  phase: 'idle',   // idle | menu | skill | item | target | busy | result
  actor: null, // 当前行动单位
  pending: null, // 当前待确认的操作（攻击/技能/绝招/物品的目标选择）
  opts: {}, // 战斗选项（回调、是否可逃跑等）
  result: null, // 战斗结算结果
};

Battle.log = function (text, cls) { // 记录一条战斗日志
  this.logs.push({ text: text, cls: cls || '' }); // 追加日志条目
  if (this.logs.length > 80) this.logs.shift(); // 最多保留最近 80 条
};

Battle.start = function (enemyIds, opts) { // 开始一场战斗
  this.opts = opts || {}; // 保存选项（onWin/noKill/canFlee 等）
  this.active = true; // 标记战斗中
  this.over = false; // 未结束
  this.result = null; // 清空上次结果
  this.round = 1; // 回合数重置为 1
  this.idx = 0; // 行动索引归零
  this.logs = []; // 清空战斗日志
  this.phase = 'busy'; // 初始阶段为忙碌（等待首个回合调度）
  this.actor = null; // 清空当前行动者
  this.pending = null; // 清空待确认操作

  this.allies = S.party.map(function (c, i) { // 深拷贝队伍成员作为战斗单位
    const b = JSON.parse(JSON.stringify(c)); // 深拷贝，避免战斗中的血量变化直接污染原角色
    b.real = c; // 反向引用真实角色，结算时同步回去
    b.effects = []; // 战斗状态效果列表
    b.cd = {}; // 武学冷却表
    b.used = {}; // 本场武学使用次数统计
    b.qi = 0; // 集气值（0~100）
    b.rage = 0; // 怒气值（0~6）
    b.uid = 'a' + i; // 我方单位唯一标识（用于 DOM/飘字）
    b.row = c.row || (i < 2 ? 'front' : 'back'); // 站位：前两个默认前排，其余后排
    return b; // 返回战斗单位
  });
  this.enemies = enemyIds.map(function (id, i) { // 按 ID 列表生成敌方单位
    const e = makeEnemy(id); // 创建敌人
    e.uid = 'e' + i; // 敌方单位唯一标识
    e.effects = []; // 状态列表
    e.cd = {}; // 冷却表
    e.used = {}; // 使用统计
    e.qi = 0; // 集气值
    e.rage = 0; // 怒气值
    e.row = i < 2 ? 'front' : 'back'; // 前两个默认前排，其余后排
    return e; // 返回敌方单位
  });
  this.order = this.allies.concat(this.enemies).sort(function (a, b) { // 全部单位按速度降序排出手顺序
    return stats(b).spd - stats(a).spd; // 速度高者先行动
  });
  this.log('遭遇 ' + this.enemies.map(function (e) { return e.name; }).join('、') + '！'); // 写入遭遇日志
  S.battleStats.fights++; // 战斗场次 +1
  render(); // 刷新界面
  setTimeout(function () { Battle.nextTurn(); }, 450); // 450ms 后进入下一回合调度
};

Battle.tickEffects = function (u) { // 单位回合开始时结算状态效果
  if (!u.effects) u.effects = []; // 兜底初始化状态列表
  const keep = []; // 保留到下一回合的状态
  const self = this; // 保存 this 供回调使用
  u.effects.forEach(function (e) { // 遍历所有状态
    if (e.type === 'poison') { // 中毒：每回合扣血
      const dmg = Math.max(1, Math.round(e.val || 5)); // 毒伤至少 1
      u.hp = Math.max(0, u.hp - dmg); // 扣除气血，不低于 0
      self.log(u.name + ' 毒发，损失 ' + dmg + ' 点气血。', 'dmg'); // 写入日志
      floatText(u.uid, '-' + dmg, 'poison'); // 显示毒伤飘字
    }
    if (e.type === 'stun') { keep.push(e); return; } // 定身不在这里递减（行动时消耗）
    e.turns--; // 其他状态持续回合 -1
    if (e.turns > 0) keep.push(e); // 仍有剩余回合则保留
  });
  u.effects = keep; // 更新状态列表
  if (u.hp <= 0) { // 毒发后死亡
    this.log(u.name + ' 倒下了！', 'down'); // 写入倒下日志
    return; // 结束结算
  }
  const st = stats(u); // 计算当前属性（含内功回血等）
  if (st.regen) { // 有每回合回血被动
    const before = u.hp; // 记录回复前气血
    u.hp = Math.min(st.hpMax, u.hp + st.regen); // 回复气血不超过上限
    if (u.hp > before) floatText(u.uid, '+' + (u.hp - before), 'heal'); // 有实际回复则显示飘字
  }
  if (u.mp < st.mpMax) u.mp = Math.min(st.mpMax, u.mp + Math.round(st.mpMax * (0.05 + (st.mpRegenPct || 0)))); // 每回合自然回复 5% 内力 + 门派/天赋额外比例
  if (st.cureRate && u.effects && u.effects.some(function (e) { return e.type !== 'stun'; }) && Math.random() < st.cureRate) { // 有净化概率且存在非定身负面状态
    u.effects = u.effects.filter(function (e) { return e.type === 'stun'; }); // 清除除定身外的负面状态
    this.log(u.name + ' 真气流转，化解了负面状态。', 'heal'); // 写入日志
  }
  gainQi(u, 8); // 回合开始获得 8 点集气
};

/* ================= 集气 / 怒气 ================= */
function gainQi(u, n) { // 为单位增加集气，满 100 转化为 1 点怒气
  if (!u || u.hp <= 0) return; // 死亡或无效单位返回
  const st = stats(u); // 计算属性（取集气效率 qiRate）
  u.qi = (u.qi || 0) + n * (st.qiRate || 1); // 集气增量受效率倍率影响
  while (u.qi >= 100) { // 集气满 100 可循环转化
    u.qi -= 100; // 扣除 100 集气
    if ((u.rage || 0) < 6) u.rage = (u.rage || 0) + 1; // 怒气 +1（上限 6）
  }
}

Battle.nextTurn = function () { // 推进到下一个行动单位
  if (!this.active || this.over) return; // 战斗未进行或已结束则返回
  if (this.checkEnd()) return; // 检查是否已分出胜负

  while (this.idx < this.order.length && this.order[this.idx].hp <= 0) this.idx++; // 跳过已死亡单位
  if (this.idx >= this.order.length) { // 本回合所有单位行动完毕
    this.round++; // 回合数 +1
    this.idx = 0; // 索引归零
    this.order = this.allies.concat(this.enemies) // 重新计算下一回合出手顺序
      .filter(function (u) { return u.hp > 0; }) // 只保留存活单位
      .sort(function (a, b) { return stats(b).spd - stats(a).spd; }); // 按速度降序
    if (!this.order.length) { this.checkEnd(); return; } // 没有存活单位则检查结束
  }

  const unit = this.order[this.idx]; // 当前行动单位
  if (!unit || unit.hp <= 0) { this.idx++; return this.nextTurn(); } // 无效/死亡则跳过

  this.tickEffects(unit); // 先结算状态效果
  if (unit.hp <= 0) { // 状态结算后死亡
    render(); // 刷新界面
    if (this.checkEnd()) return; // 检查是否结束
    this.idx++; // 下一位
    return setTimeout(function () { Battle.nextTurn(); }, 350); // 350ms 后继续
  }

  if (hasEff(unit, 'stun')) { // 被定身：跳过本回合行动
    this.log(unit.name + ' 被定住身形，无法行动！', 'dmg'); // 写入日志
    floatText(unit.uid, '定身', 'miss'); // 显示定身飘字
    unit.effects = unit.effects.filter(function (e) { return e.type !== 'stun'; }); // 消耗掉定身状态
    render(); // 刷新界面
    this.idx++; // 下一位
    return setTimeout(function () { Battle.nextTurn(); }, 500); // 500ms 后继续
  }

  // 冷却递减
  Object.keys(unit.cd || {}).forEach(function (k) { // 遍历该单位所有冷却中的武学
    if (unit.cd[k] > 0) unit.cd[k]--; // 冷却回合 -1
  });

  if (this.allies.indexOf(unit) >= 0) { // 当前行动者是我方单位
    this.actor = unit; // 记录当前行动者
    if (this.auto) { // 已开启自动战斗
      this.phase = 'busy'; // 忙碌状态
      render(); // 刷新界面
      setTimeout(function () { Battle.autoAct(unit); }, 420); // 420ms 后自动行动
      return; // 结束
    }
    this.phase = 'menu'; // 进入玩家指令菜单
    render(); // 刷新界面
  } else { // 敌方单位行动
    this.actor = unit; // 记录当前行动者
    this.phase = 'busy'; // 忙碌状态
    render(); // 刷新界面
    setTimeout(function () { Battle.enemyAct(unit); }, 520); // 520ms 后执行敌方 AI
  }
};

/* ================= 伤害计算 ================= */
function calcHit(actor, target, skill, lv, skillId, mul) { // 计算一次攻击/技能的命中与伤害
  const sa = stats(actor); // 攻击方属性
  const st = stats(target); // 防御方属性
  const L = lv || 1; // 武学等级（普通攻击为 1）
  let base; // 伤害基数

  if (!skill) { // 无技能 = 普通攻击
    base = 25 + (actor.attr.str || 0) * 1.2; // 基础伤害 = 25 + 臂力×1.2
    base *= 1 + sa.atk / 100; // 受装备攻击加成
  } else { // 使用武学
    const lvScale = 1 + 0.1 * (L - 1); // 武学等级倍率：每层 +10%
    const attrKey = skill.attr || 'str'; // 武学主属性（臂力/身法/悟性等）
    const out = (skill.power || 60) * lvScale * (1 + (actor.attr[attrKey] || 0) * (skill.outCoef || 1) / 100); // 外功部分：威力×等级倍率×属性加成
    const inn = sa.innerPower * (skill.inCoef || 0.5); // 内功加成部分：内功威力×内功系数
    base = (out + inn) * (1 + sa.atk / 100); // 合并外功+内功并乘装备攻击加成
    base *= profBonus(actor, skillId || ''); // 乘兵器熟练度倍率
  }
  if (mul) base *= mul; // 奥义/绝招倍率
  base *= 1 + (sa.atkPct || 0) / 100; // 羁绊外功加成百分比

  base *= 1 + getEff(actor, 'atkUp'); // 攻击提升状态（如酒葫芦/乾坤大挪移）
  base *= 0.9 + Math.random() * 0.2; // ±10% 随机波动

  let def = st.def * (1 + getEff(target, 'defUp')) * (1 - Math.min(0.6, getEff(target, 'defDown'))); // 防御受增益/降防状态影响，最多降 60%
  const ig = (skill && skill.effect && skill.effect.ignoreDef) || 0; // 无视防御比例
  def *= (1 - ig); // 扣除被无视的防御部分

  let dmg = base * (100 / (100 + def * 1.5)); // 防御减伤公式：100/(100+1.5×防御)

  if (Math.random() * 100 < st.dodge * 0.8) { // 闪避判定：闪避率×0.8 为实际闪避概率
    return { dmg: 0, crit: false, missed: true }; // 返回未命中
  }
  const critRate = sa.crit + ((skill && skill.crit) || 0); // 暴击率 = 角色暴击 + 技能附加暴击
  const crit = Math.random() * 100 < critRate; // 暴击判定
  if (crit) dmg *= 1.7; // 暴击伤害 1.7 倍
  return { dmg: Math.max(1, Math.round(dmg)), crit: crit, missed: false }; // 返回最终伤害（至少 1）
}

Battle.applyDamage = function (actor, target, res, label) { // 将一次伤害结算应用到目标
  if (res.missed) { // 未命中
    this.log(target.name + ' 身形一闪，躲开了' + label + '！', 'miss'); // 写入闪避日志
    floatText(target.uid, '闪避', 'miss'); // 显示闪避飘字
    if (typeof sfx === 'function') sfx('miss'); // 播放闪避音效
    return; // 结束
  }
  target.hp = Math.max(0, target.hp - res.dmg); // 扣除气血，不低于 0
  this.log(actor.name + ' 的' + label + '击中 ' + target.name + '，造成 ' + res.dmg + ' 点伤害' + (res.crit ? '（暴击！）' : '') + '。', res.crit ? 'crit' : 'dmg'); // 写入伤害日志
  floatText(target.uid, (res.crit ? '暴击 ' : '') + '-' + res.dmg, res.crit ? 'crit' : 'dmg'); // 显示伤害飘字
  if (typeof sfx === 'function') sfx(res.crit ? 'crit' : 'hit'); // 播放命中/暴击音效
  gainQi(actor, 25); // 攻击方集气 +25
  gainQi(target, 20); // 受击方集气 +20
  const sa = stats(actor); // 攻击方属性（吸血用）
  if (sa.drain && res.dmg > 0) { // 有吸血比例且造成伤害
    const gain = Math.round(res.dmg * sa.drain); // 吸血量 = 伤害×吸血比例
    actor.mp = Math.min(sa.mpMax, actor.mp + gain); // 回复内力不超过上限
  }
  if (target.hp <= 0) this.log(target.name + ' 倒下了！', 'down'); // 目标倒下则写日志
};

/* ================= 技能执行 ================= */
Battle.useSkill = function (actor, target, skillId) { // 执行一次武学（含奥义/特技/多段/附加状态）
  const sk = SKILLS[skillId]; // 武学定义
  if (!sk) return; // 不存在则返回
  const entry = actor.skills.find(function (s) { return s.id === skillId; }); // 角色身上的武学条目
  const lv = entry ? entry.lv : 1; // 武学等级（默认 1）
  const sa = stats(actor); // 攻击方属性

  if (actor.mp < (sk.mp || 0)) { // 内力不足
    this.log(actor.name + ' 内力不足，无法施展「' + sk.name + '」！', 'miss'); // 写入日志
    return; // 结束
  }
  if (actor.cd && actor.cd[skillId] > 0) { // 仍在冷却
    this.log('「' + sk.name + '」尚在冷却之中！', 'miss'); // 写入日志
    return; // 结束
  }

  actor.mp -= (sk.mp || 0); // 扣除内力消耗
  if (sk.cd) { actor.cd = actor.cd || {}; actor.cd[skillId] = sk.cd; } // 设置武学冷却回合
  if (!actor.used) actor.used = {}; // 初始化使用统计表
  actor.used[skillId] = (actor.used[skillId] || 0) + 1; // 记录本次使用次数

  this.log(actor.name + ' 施展「' + sk.name + '」！', 'skill'); // 写入施法日志
  if (this.allies.indexOf(actor) >= 0) skillBanner(sk.name); // 我方施法显示招式横幅
  if (typeof sfx === 'function') sfx('skill'); // 播放技能音效
  gainQi(actor, 18); // 施法集气 +18

  /* 奥义：特定武学组合几率触发 */
  let aomy = null; // 命中的奥义定义
  if (sk.type === '外功') { // 只有外功可触发奥义
    aomy = AOMY.find(function (a) { // 查找匹配当前武学与内功/轻功的奥义
      if (a.skill !== skillId) return false; // 外功不匹配
      if (a.inner && actor.inner !== a.inner) return false; // 内功要求不满足
      if (a.light && actor.light !== a.light) return false; // 轻功要求不满足
      return true; // 全部满足
    });
    if (aomy && Math.random() < aomy.chance + (actor.attr.int || 0) * 0.002) { // 按概率触发（悟性略微提高概率）
      this.log('【奥义】' + aomy.name + '！', 'crit'); // 写入奥义日志
      if (this.allies.indexOf(actor) >= 0) skillBanner(aomy.name); // 我方显示奥义横幅
    } else {
      aomy = null; // 未触发则清空
    }
  }
  const aomyMul = aomy ? aomy.mul : 1; // 奥义伤害倍率（未触发为 1）

  if (sk.special === 'heal') { // 治疗型特技
    if (!target) return; // 没有目标则返回
    const st = stats(target); // 目标属性
    const amt = Math.round(st.hpMax * (sk.heal || 0.3) * (1 + 0.1 * (lv - 1))); // 治疗量 = 目标气血上限×治疗系数×(1+0.1×(等级-1))
    const before = target.hp; // 记录治疗前气血
    target.hp = Math.min(st.hpMax, target.hp + amt); // 回复气血不超过上限
    this.log(target.name + ' 恢复了 ' + (target.hp - before) + ' 点气血。', 'heal'); // 写入日志
    floatText(target.uid, '+' + (target.hp - before), 'heal'); // 显示治疗飘字
    return; // 结束
  }

  if (sk.special === 'buff') { // 增益型特技（如乾坤大挪移）
    const buff = sk.buff || {}; // 增益配置
    Object.keys(buff).forEach(function (k) { // 遍历每个增益项
      addEff(actor, k, buff[k][0], buff[k][1]); // 施加对应状态与回合数
    });
    this.log(actor.name + ' 气贯周身，攻防大增！', 'heal'); // 写入日志
    floatText(actor.uid, '攻防↑', 'heal'); // 显示增益飘字
    return; // 结束
  }

  if (sk.special === 'aoe') { // 群体伤害特技
    const foes = this.allies.indexOf(actor) >= 0 ? this.enemies : this.allies; // 我方施法则打敌人，敌方施法则打我
    for (let i = 0; i < foes.length; i++) { // 遍历所有对方单位
      if (foes[i].hp <= 0) continue; // 跳过已死亡
      const r = calcHit(actor, foes[i], sk, lv); // 计算对该目标的伤害
      this.applyDamage(actor, foes[i], r, sk.name); // 应用伤害
    }
    return; // 结束
  }

  if (sk.special === 'debuff') { // 减益型特技（如生死符）
    if (!target || target.hp <= 0) return; // 无有效目标返回
    const ef = sk.effect || {}; // 效果配置
    if (ef.stun && Math.random() < ef.stun) { // 定身判定
      addEff(target, 'stun', 0, 1); // 施加 1 回合定身
      this.log(target.name + ' 被制住穴道，一时动弹不得！', 'dmg'); // 写入日志
      floatText(target.uid, '定身', 'miss'); // 显示定身飘字
    }
    if (ef.poison) { // 中毒效果
      addEff(target, 'poison', ef.poison[0], ef.poison[1]); // 施加中毒（伤害/回合数）
      this.log(target.name + ' 中毒了！', 'dmg'); // 写入日志
      floatText(target.uid, '中毒', 'poison'); // 显示中毒飘字
    }
    return; // 结束
  }

  /* 外功：可多段 */
  const hits = sk.hits || 1; // 攻击段数（默认 1 段）
  for (let i = 0; i < hits; i++) { // 逐段结算
    if (!target || target.hp <= 0) break; // 目标死亡则中断
    const r = calcHit(actor, target, sk, lv, skillId, aomyMul); // 计算该段伤害（含奥义倍率）
    this.applyDamage(actor, target, r, sk.name + (hits > 1 ? '第' + (i + 1) + '击' : '')); // 应用伤害并标注段数
  }

  /* 明教「圣火」天赋：攻击附带灼烧 */
  if (target && target.hp > 0 && sa.burnChance && Math.random() < sa.burnChance) { // 有灼烧概率且目标存活
    addEff(target, 'poison', 8, 2); // 施加 2 回合灼烧（复用中毒机制）
    this.log(target.name + ' 被圣火灼伤！', 'dmg'); // 写入日志
  }

  /* 羁绊：西域双煞附带中毒 */
  if (target && target.hp > 0 && sa.poisonPct && Math.random() * 100 < sa.poisonPct) { // 有羁绊毒概率且目标存活
    addEff(target, 'poison', 8, 2); // 施加 2 回合中毒
    this.log(target.name + ' 中毒了！', 'dmg'); // 写入日志
  }

  if (target && target.hp > 0) { // 目标仍存活则结算技能附加效果
    const ef = sk.effect || {}; // 技能效果配置
    if (ef.stun && Math.random() < ef.stun) { // 定身概率
      addEff(target, 'stun', 0, 1); // 施加 1 回合定身
      this.log(target.name + ' 被震得气血翻涌，一时动弹不得！', 'dmg'); // 写入日志
      floatText(target.uid, '定身', 'miss'); // 显示定身飘字
    }
    if (ef.poison) { // 中毒效果
      addEff(target, 'poison', ef.poison[0], ef.poison[1]); // 施加中毒
      this.log(target.name + ' 中毒了！', 'dmg'); // 写入日志
      floatText(target.uid, '中毒', 'poison'); // 显示中毒飘字
    }
    if (ef.defDown && Math.random() < 0.8) { // 降防效果（80% 概率触发）
      addEff(target, 'defDown', ef.defDown[0], ef.defDown[1]); // 施加降防
      this.log(target.name + ' 护体真气涣散，防御下降。', 'dmg'); // 写入日志
      floatText(target.uid, '破防', 'miss'); // 显示破防飘字
    }
  }

  if (sk.healSelf) { // 技能自带吸血/自回血（如峨眉剑法）
    const st = stats(actor); // 攻击方属性
    const amt = Math.round(st.hpMax * sk.healSelf * (1 + 0.1 * (lv - 1))); // 回复量 = 自身气血上限×比例×(1+0.1×(等级-1))
    actor.hp = Math.min(st.hpMax, actor.hp + amt); // 回复气血不超过上限
    this.log(actor.name + ' 气息绵长，恢复了 ' + amt + ' 点气血。', 'heal'); // 写入日志
    floatText(actor.uid, '+' + amt, 'heal'); // 显示治疗飘字
  }
};

Battle.ults = function (actor) { // 列出角色当前怒气足够释放的绝招
  const list = []; // 可释放绝招列表
  (actor.skills || []).forEach(function (s) { // 遍历角色武学
    const u = ULTIMATES[s.id]; // 对应绝招定义
    if (u && (actor.rage || 0) >= u.rage) list.push({ id: s.id, u: u, lv: s.lv }); // 怒气足够则加入列表
  });
  return list; // 返回列表
};

Battle.pickUlt = function (skillId) { // 玩家选择释放某个绝招
  if (!this.active || this.phase !== 'ult') return; // 状态校验
  const actor = this.actor; // 当前行动者
  const u = ULTIMATES[skillId]; // 绝招定义
  if (!u) return; // 不存在则返回
  if ((actor.rage || 0) < u.rage) { this.log('怒气不足！', 'miss'); render(); return; } // 怒气不足提示
  const entry = actor.skills.find(function (s) { return s.id === skillId; }); // 武学条目（取等级）
  const sk = SKILLS[skillId]; // 武学定义
  this.log(actor.name + ' 怒喝一声，绝招「' + u.name + '」！', 'crit'); // 写入日志
  skillBanner(u.name); // 显示绝招横幅
  if (u.aoe) { // 群体绝招
    actor.rage -= u.rage; // 扣除怒气
    const foes = this.allies.indexOf(actor) >= 0 ? this.enemies : this.allies; // 确定敌方目标池
    for (let i = 0; i < foes.length; i++) { // 遍历所有敌人
      if (foes[i].hp <= 0) continue; // 跳过死亡单位
      const r = calcHit(actor, foes[i], sk, entry ? entry.lv : 1, skillId, u.mul); // 计算伤害（含绝招倍率）
      this.applyDamage(actor, foes[i], r, u.name); // 应用伤害
    }
    this.finishAction(); // 结束本回合行动
    return; // 结束
  }
  this.pending = { type: 'ult', skill: skillId, side: 'enemy' }; // 单体绝招需选目标
  this.phase = 'target'; // 进入目标选择阶段
  render(); // 刷新界面
};

Battle.executeUlt = function (actor, target, skillId) { // 执行单体绝招
  const u = ULTIMATES[skillId]; // 绝招定义
  const sk = SKILLS[skillId]; // 武学定义
  const entry = actor.skills.find(function (s) { return s.id === skillId; }); // 武学条目（取等级）
  actor.rage -= u.rage; // 扣除怒气
  const hits = u.hits || 1; // 攻击段数（默认 1 段）
  for (let i = 0; i < hits; i++) { // 逐段结算
    if (!target || target.hp <= 0) break; // 目标死亡中断
    const r = calcHit(actor, target, sk, entry ? entry.lv : 1, skillId, u.mul); // 计算伤害
    this.applyDamage(actor, target, r, u.name + (hits > 1 ? '第' + (i + 1) + '击' : '')); // 应用伤害
  }
};

Battle.execute = function (actor, action, target, skillId) { // 统一执行一次行动
  if (action === 'attack') { // 普通攻击
    const r = calcHit(actor, target, null, 1); // 计算普攻伤害
    this.applyDamage(actor, target, r, '攻击'); // 应用伤害
  } else if (action === 'skill') { // 使用武学
    this.useSkill(actor, target, skillId); // 调用武学执行
  } else if (action === 'defend') { // 防御
    addEff(actor, 'defUp', 0.5, 2); // 施加 2 回合防御提升 +50%
    this.log(actor.name + ' 凝神防御，护体真气大增。', 'heal'); // 写入日志
    floatText(actor.uid, '防御', 'heal'); // 显示防御飘字
  }
};

/* ================= 玩家操作 ================= */
Battle.menu = function (action) { // 玩家点击指令菜单按钮
  if (!this.active || this.phase !== 'menu') return; // 仅菜单阶段可操作
  if (action === 'attack') { // 普通攻击
    this.phase = 'target'; // 进入目标选择
    this.pending = { type: 'attack', side: 'enemy' }; // 记录待选目标操作
    render(); // 刷新界面
    return; // 结束
  }
  if (action === 'skill') { this.phase = 'skill'; render(); return; } // 打开武学列表
  if (action === 'ult') { this.phase = 'ult'; render(); return; } // 打开绝招列表
  if (action === 'item') { this.phase = 'item'; render(); return; } // 打开物品列表
  if (action === 'defend') { // 防御
    this.execute(this.actor, 'defend'); // 立即执行防御
    this.finishAction(); // 结束行动
    return; // 结束
  }
  if (action === 'flee') { // 逃跑
    if (this.opts.canFlee === false) { this.log('此战不可退避！', 'miss'); render(); return; } // 不可逃跑的战斗
    if (Math.random() < 0.55) { // 55% 逃跑成功
      this.log('你瞅准破绽，带着众人脱身而去。', 'heal'); // 写入日志
      this.end(false, true); // 以逃跑结束战斗
    } else { // 逃跑失败
      this.log('逃跑失败！', 'miss'); // 写入日志
      this.finishAction(); // 消耗本回合行动
    }
  }
};

Battle.back = function () { // 从子菜单/目标选择返回主菜单
  if (!this.active) return; // 非战斗返回
  if (this.phase === 'target' || this.phase === 'skill' || this.phase === 'item' || this.phase === 'ult') { // 处于子阶段
    this.phase = 'menu'; // 回到主菜单
    this.pending = null; // 清空待确认操作
    render(); // 刷新界面
  }
};

Battle.pickSkill = function (skillId) { // 玩家选择一门武学
  if (!this.active || this.phase !== 'skill') return; // 状态校验
  const actor = this.actor; // 当前行动者
  const sk = SKILLS[skillId]; // 武学定义
  if (!sk) return; // 不存在返回
  if (actor.mp < (sk.mp || 0)) { this.log('内力不足！', 'miss'); render(); return; } // 内力不足
  if (actor.cd && actor.cd[skillId] > 0) { this.log('武学尚在冷却！', 'miss'); render(); return; } // 冷却中

  if (sk.special === 'buff') { // 增益特技无需选目标
    this.execute(actor, 'skill', actor, skillId); // 以自身为目标执行
    this.finishAction(); // 结束行动
    return; // 结束
  }
  if (sk.special === 'aoe') { // 群体特技无需选目标
    this.execute(actor, 'skill', null, skillId); // 直接执行
    this.finishAction(); // 结束行动
    return; // 结束
  }
  const side = sk.special === 'heal' ? 'ally' : 'enemy'; // 治疗选友方，其余选敌方
  this.pending = { type: 'skill', skill: skillId, side: side }; // 记录待选目标操作
  this.phase = 'target'; // 进入目标选择
  render(); // 刷新界面
};

Battle.pickItem = function (itemId) { // 玩家选择使用某个物品
  if (!this.active || this.phase !== 'item') return; // 状态校验
  const it = ITEMS[itemId]; // 物品定义
  if (!it || it.type !== 'consumable' || itemCount(itemId) <= 0) return; // 非消耗品或没有库存则返回
  this.pending = { type: 'item', item: itemId, side: 'ally' }; // 记录待选友方目标
  this.phase = 'target'; // 进入目标选择
  render(); // 刷新界面
};

Battle.clickUnit = function (side, index) { // 玩家点击某个战斗单位作为目标
  if (!this.active || this.phase !== 'target' || !this.pending) return; // 状态校验
  const p = this.pending; // 当前待确认操作
  const target = side === 'enemy' ? this.enemies[index] : this.allies[index]; // 按阵营与索引取目标单位
  if (!target || target.hp <= 0) return; // 无效或已死亡则忽略
  if (p.side !== side) return; // 阵营不符合操作要求则忽略

  if (p.type === 'attack') { // 普通攻击
    this.execute(this.actor, 'attack', target); // 执行攻击
  } else if (p.type === 'skill') { // 武学
    this.execute(this.actor, 'skill', target, p.skill); // 执行武学
  } else if (p.type === 'ult') { // 绝招
    this.executeUlt(this.actor, target, p.skill); // 执行绝招
  } else if (p.type === 'item') { // 物品
    const msg = useConsumable(target, p.item, true); // 对目标使用消耗品
    this.log(msg, 'heal'); // 写入日志
  }
  this.pending = null; // 清空待确认操作
  this.finishAction(); // 结束本回合行动
};

Battle.finishAction = function () { // 结束当前单位行动，推进到下一回合单位
  if (this.over) return; // 已结束则返回
  this.phase = 'busy'; // 忙碌状态
  this.pending = null; // 清空待确认操作
  render(); // 刷新界面
  this.idx++; // 行动索引 +1
  setTimeout(function () { Battle.nextTurn(); }, 700); // 700ms 后继续下一单位
};

/* ================= 敌方 AI ================= */
/* ================= 自动战斗 ================= */
Battle.auto = false; // 是否开启自动战斗（默认关）

Battle.toggleAuto = function () { // 切换自动战斗开关
  this.auto = !this.auto; // 翻转开关
  render(); // 刷新界面
  if (this.auto && this.phase === 'menu' && this.actor) { // 若正好轮到我方菜单且开启自动
    const a = this.actor; // 记录当前行动者
    this.phase = 'busy'; // 切换为忙碌
    render(); // 刷新界面
    setTimeout(function () { Battle.autoAct(a); }, 300); // 300ms 后自动出手
  }
};

Battle.autoAct = function (unit) { // 自动战斗：为我方单位选择行动
  if (!this.active || this.over) return; // 战斗结束则返回
  const foes = this.enemies.filter(function (e) { return e.hp > 0; }); // 存活敌人列表
  if (!foes.length) { this.idx++; this.nextTurn(); return; } // 没有敌人则推进回合
  const target = foes.slice().sort(function (a, b) { return a.hp - b.hp; })[0]; // 优先攻击血量最低的敌人

  const ults = this.ults(unit); // 可释放的绝招列表
  if (ults.length) { // 有绝招可用则优先放绝招
    const u = ults[0]; // 取第一个可释放绝招
    this.log(unit.name + ' 怒喝一声，绝招「' + u.u.name + '」！', 'crit'); // 写入日志
    if (typeof sfx === 'function') sfx('ult'); // 播放绝招音效
    skillBanner(u.u.name); // 显示绝招横幅
    if (u.u.aoe) { // 群体绝招
      unit.rage -= u.u.rage; // 扣除怒气
      const sk = SKILLS[u.id]; // 武学定义
      const entry = unit.skills.find(function (s) { return s.id === u.id; }); // 武学条目（取等级）
      const self = this; // 保存 this
      foes.forEach(function (e) { // 对每个存活敌人结算
        const r = calcHit(unit, e, sk, entry ? entry.lv : 1, u.id, u.u.mul); // 计算伤害
        self.applyDamage(unit, e, r, u.u.name); // 应用伤害
      });
    } else { // 单体绝招
      this.executeUlt(unit, target, u.id); // 对血量最低目标释放
    }
  } else { // 无绝招则考虑武学或普攻
    const usable = (unit.skills || []).filter(function (s) { // 筛选可用的外功/群攻/减益武学
      const k = SKILLS[s.id]; // 武学定义
      if (!k) return false; // 不存在则过滤
      if (k.type !== '外功' && k.special !== 'aoe' && k.special !== 'debuff') return false; // 仅外功/群攻/减益
      if (unit.mp < (k.mp || 0)) return false; // 内力不足过滤
      if (unit.cd && unit.cd[s.id] > 0) return false; // 冷却中过滤
      return true; // 可用
    });
    if (usable.length && Math.random() < 0.75) { // 75% 概率随机放武学
      const pick = usable[Math.floor(Math.random() * usable.length)]; // 随机选一门
      this.useSkill(unit, target, pick.id); // 对目标释放
    } else { // 否则普通攻击
      this.execute(unit, 'attack', target); // 普通攻击
    }
  }
  render(); // 刷新界面
  setTimeout(function () { Battle.idx++; Battle.nextTurn(); }, 620); // 620ms 后推进下一单位
};

Battle.enemyAct = function (u) { // 敌方单位 AI 行动
  if (!this.active || this.over) return; // 战斗结束返回
  const alive = this.allies.filter(function (a) { return a.hp > 0; }); // 我方存活单位
  if (!alive.length) { this.checkEnd(); return; } // 我方全灭则检查结束

  const front = alive.filter(function (a) { return (a.row || 'front') === 'front'; }); // 我方前排存活单位
  let pool = front.length ? front : alive; // 默认攻击前排（无前排则攻击全部）
  if (Math.random() < 0.35) pool = alive; // 35% 概率无视站位随机攻击
  let target = pool[Math.floor(Math.random() * pool.length)]; // 随机选一个目标

  const usable = []; // 敌方可用武学列表
  (u.skills || []).forEach(function (entry) { // 遍历敌方武学
    const sk = SKILLS[entry.id]; // 武学定义
    if (!sk) return; // 不存在跳过
    if (sk.type !== '外功' && sk.special !== 'aoe' && sk.special !== 'debuff') return; // 仅外功/群攻/减益
    if (u.mp < (sk.mp || 0)) return; // 内力不足跳过
    if (u.cd && u.cd[entry.id] > 0) return; // 冷却中跳过
    usable.push(entry.id); // 加入可用列表
  });

  let skillId = null; // 本回合选择的武学
  if (usable.length && Math.random() < 0.74) { // 74% 概率释放武学
    skillId = usable[Math.floor(Math.random() * usable.length)]; // 随机选一门
  }

  if (skillId) this.execute(u, 'skill', target, skillId); // 释放武学
  else this.execute(u, 'attack', target); // 否则普通攻击

  render(); // 刷新界面
  setTimeout(function () { Battle.idx++; Battle.nextTurn(); }, 780); // 780ms 后推进下一单位
};

/* ================= 胜负与结算 ================= */
Battle.checkEnd = function () { // 检查战斗是否已分出胜负
  if (!this.active || this.over) return false; // 未战斗或已结束返回 false
  const enemiesAlive = this.enemies.some(function (e) { return e.hp > 0; }); // 是否还有存活敌人
  const alliesAlive = this.allies.some(function (a) { return a.hp > 0; }); // 是否还有存活我方
  if (!enemiesAlive) { this.end(true); return true; } // 敌人全灭：胜利
  if (!alliesAlive) { this.end(false); return true; } // 我方全灭：失败
  return false; // 未结束
};

Battle.end = function (win, fled) { // 战斗结束统一结算
  if (this.over) return; // 已结算则返回
  this.over = true; // 标记结束
  this.phase = 'result'; // 进入结算阶段

  // 同步回真实角色 + 武学熟练度
  this.allies.forEach(function (a) { // 遍历我方战斗单位
    if (a.real) { // 有对应真实角色
      a.real.hp = Math.max(1, a.hp); // 气血同步（至少留 1 点）
      a.real.mp = a.mp; // 内力同步
      Object.keys(a.used || {}).forEach(function (id) { // 遍历本场使用过的武学
        skillAddExp(a.real, id, (a.used[id] || 1) * 3); // 每使用一次获得 3 点熟练度
      });
      if (a.real.inner) skillAddExp(a.real, a.real.inner, 4); // 运转内功额外获得 4 点熟练度
    }
  });

  if (fled) { // 逃跑结束
    this.result = { win: false, fled: true, text: '成功脱身', exp: 0, silver: 0, loot: [] }; // 结算结果
    render(); // 刷新界面
    return; // 结束
  }

  if (win) { // 胜利
    if (typeof sfx === 'function') sfx('win'); // 播放胜利音效
    const totalExp = this.enemies.reduce(function (s, e) { return s + (e.exp || 0); }, 0); // 汇总敌人经验
    const totalSilver = this.enemies.reduce(function (s, e) { return s + (e.silver || 0); }, 0); // 汇总敌人银两
    S.silver += totalSilver; // 发放银两
    S.reputation += Math.max(1, Math.round(totalExp / 10)); // 声望增加（经验/10，至少 1）
    S.battleStats.wins++; // 胜场 +1
    this.allies.forEach(function (a) { if (a.real) gainExp(a.real, totalExp); }); // 我方存活/全体角色获得经验
    const got = []; // 本次掉落物品名列表
    this.enemies.forEach(function (e) { // 遍历敌人结算掉落
      (e.loot || []).forEach(function (pair) { // 每个掉落项 [物品 ID, 概率]
        if (Math.random() < pair[1]) { // 按概率判定掉落
          giveItem(pair[0], 1); // 发放物品
          got.push(ITEMS[pair[0]].name); // 记录物品名
        }
      });
    });
    this.result = { win: true, text: '战斗胜利', exp: totalExp, silver: totalSilver, loot: got }; // 结算结果
    addLog('战斗胜利，获得经验 ' + totalExp + '、银两 ' + totalSilver + '。'); // 写入江湖日志
    if (this.opts.onWin) this.opts.onWin(); // 执行胜利回调（任务/剧情）
  } else { // 失败
    if (typeof sfx === 'function') sfx('lose'); // 播放失败音效
    const lost = Math.min(S.silver, Math.round(S.silver * 0.2)); // 损失 20% 银两（不超过现有）
    S.silver -= lost; // 扣除损失银两
    S.party.forEach(function (c) { // 队伍成员受伤后恢复部分状态
      const st = stats(c); // 计算属性上限
      c.hp = Math.max(1, Math.round(st.hpMax * 0.3)); // 气血恢复到 30%（至少 1）
      c.mp = Math.round(st.mpMax * 0.3); // 内力恢复到 30%
    });
    S.location = 'xiangyang'; // 被救回襄阳
    this.result = { // 失败结算结果
      win: false, // 非胜利
      text: '你被击倒，醒来时已在襄阳客栈。损失 ' + lost + ' 两银子。', // 提示文本
      exp: 0, silver: 0, loot: [], // 无奖励
    };
    addLog('你战败了，被路人抬回襄阳客栈。'); // 写入江湖日志
  }
  render(); // 刷新界面
};

Battle.close = function () { // 关闭战斗结算并返回主界面
  this.active = false; // 退出战斗
  this.over = false; // 重置结束标记
  this.result = null; // 清空结果
  this.phase = 'idle'; // 回到空闲阶段
  this.allies = []; // 清空我方单位
  this.enemies = []; // 清空敌方单位
  this.pending = null; // 清空待确认操作
  this.actor = null; // 清空当前行动者
  this.opts = {}; // 清空战斗选项
  save(); // 存档
  if (S && !S.over && S.books.length >= BOOKS.length) { // 集齐全部天书且未通关
    S.over = true; // 标记通关
    save(); // 存档
    ending(); // 弹出通关结算
    return; // 结束
  }
  if (S && S.flags && S.flags.nextHlq) { // 华山论剑连战：自动进入下一场
    S.flags.nextHlq = false;
    save();
    startHlqNext();
    return;
  }
  render(); // 刷新界面
};

/* ================= 战斗界面渲染 ================= */
function renderBattle() { // 渲染战斗浮层界面
  const el = document.getElementById('battle'); // 战斗浮层容器
  if (!el) return; // 容器不存在返回
  if (!Battle.active) { // 非战斗状态
    el.classList.add('hidden'); // 隐藏浮层
    el.innerHTML = ''; // 清空内容
    return; // 结束
  }
  el.classList.remove('hidden'); // 显示浮层

  if (Battle.phase === 'result' && Battle.result) { // 结算阶段：显示结果卡片
    const r = Battle.result; // 结算结果
    const lootHtml = (r.loot && r.loot.length) ? '<p class="bloot">获得物品：' + esc(r.loot.join('、')) + '</p>' : ''; // 掉落物品行（有掉落才显示）
    el.innerHTML = '<div class="battle-result' + (r.win ? '' : ' lose') + '">' + // 结果卡片容器
      '<div class="br-seal">' + (r.win ? '胜' : (r.fled ? '退' : '败')) + '</div>' + // 印章字：胜/退/败
      '<h2>' + esc(r.text) + '</h2>' + // 结果文本
      (r.exp ? '<p>经验 +' + r.exp + '</p>' : '') + // 经验奖励
      (r.silver ? '<p>银两 +' + r.silver + '</p>' : '') + // 银两奖励
      lootHtml + // 掉落物品
      '<button class="btn primary" onclick="Battle.close()">继续江湖</button>' + // 关闭按钮
      '</div>';
    return; // 结束
  }

  function unitCard(u, side, idx) { // 生成单个战斗单位卡片 HTML
    const st = stats(u); // 单位属性
    const hpPct = Math.max(0, Math.min(100, Math.round(u.hp / st.hpMax * 100))); // 气血百分比（0~100）
    const mpPct = Math.max(0, Math.min(100, Math.round(u.mp / st.mpMax * 100))); // 内力百分比（0~100）
    const dead = u.hp <= 0; // 是否已死亡
    const effs = (u.effects || []).map(function (e) { return EFF_NAMES[e.type] || e.type; }).join(' '); // 状态简称拼接
    const targetable = Battle.phase === 'target' && Battle.pending && // 当前是否可选为目标
      ((Battle.pending.side === 'enemy' && side === 'enemy') || (Battle.pending.side === 'ally' && side === 'ally')); // 阵营匹配才可点
    const cls = 'bunit' + (dead ? ' dead' : '') + (targetable ? ' targetable' : '') + (Battle.actor === u ? ' acting' : '') + (side === 'enemy' ? ' foe' : ''); // 拼接样式类
    const click = targetable ? 'onclick="Battle.clickUnit(\'' + side + '\',' + idx + ')"' : ''; // 可选目标时绑定点击事件
    return '<div class="' + cls + '" data-uid="' + u.uid + '" ' + click + '>' + // 单位卡片开始标签
      '<div class="bunit-head">' + // 头部：印章 + 名称/血蓝条
      sealHtml(u.name, unitColor(u), 'sm') + // 名字印章
      '<div class="bunit-title">' + // 标题与血条区
      '<div class="bunit-name">' + esc(u.name) + '<span>Lv.' + u.level + '</span></div>' + // 名字与等级
      '<div class="bar hp"><i style="width:' + hpPct + '%"></i></div>' + // 气血条
      '<div class="bar mp"><i style="width:' + mpPct + '%"></i></div>' + // 内力条
      '</div></div>' + // 头部结束
      '<div class="bar qi"><i style="width:' + Math.max(0, Math.min(100, Math.round(u.qi || 0))) + '%"></i></div>' + // 集气条
      '<div class="bunit-foot"><span>' + Math.max(0, u.hp) + '/' + st.hpMax + '</span>' + // 气血数值
      '<span class="rage">怒 ' + (u.rage || 0) + '</span>' + // 怒气数值
      (effs ? '<span class="eff">' + effs + '</span>' : '') + '</div>' + // 状态简称（有才显示）
      '</div>'; // 卡片结束
  }

  function rowHtml(units, side, rowKey) { // 渲染指定阵营某站位的卡片行
    const cards = []; // 该行卡片 HTML 列表
    units.forEach(function (u, i) { // 遍历单位（索引 i 用于点击定位）
      if ((u.row || 'front') === rowKey) cards.push(unitCard(u, side, i)); // 站位匹配则生成卡片
    });
    if (!cards.length) return ''; // 空行不输出
    return '<div class="formation ' + rowKey + '">' + cards.join('') + '</div>'; // 包裹成阵型行
  }

  const enemyBack = rowHtml(Battle.enemies, 'enemy', 'back'); // 敌方后排
  const enemyFront = rowHtml(Battle.enemies, 'enemy', 'front'); // 敌方前排
  const allyFront = rowHtml(Battle.allies, 'ally', 'front'); // 我方前排
  const allyBack = rowHtml(Battle.allies, 'ally', 'back'); // 我方后排

  // 出手顺序条
  let orderHtml = ''; // 出手顺序条 HTML
  if (Battle.order && Battle.order.length) { // 有出手顺序数据
    orderHtml = Battle.order.map(function (u, i) { // 遍历顺序列表
      const cur = i === Battle.idx; // 是否当前行动者
      const dead = u.hp <= 0; // 是否已死亡
      return '<span class="order-chip' + (cur ? ' cur' : '') + (dead ? ' dead' : '') + '">' + esc(u.name) + '</span>'; // 生成顺序标签
    }).join(''); // 拼接
  }

  let actionHtml = ''; // 底部指令区 HTML
  if (Battle.phase === 'menu') { // 主菜单阶段
    const a = Battle.actor; // 当前行动者
    const hasUlt = (a.skills || []).some(function (s) { return ULTIMATES[s.id]; }); // 是否拥有可释放绝招的武学
    actionHtml = '<div class="bmenu">' + // 指令按钮容器
      '<button class="btn primary" onclick="Battle.menu(\'attack\')">普通攻击</button>' + // 普通攻击
      '<button class="btn" onclick="Battle.menu(\'skill\')">武学</button>' + // 武学列表
      (hasUlt ? '<button class="btn ult-btn' + ((a.rage || 0) < 2 ? ' disabled' : '') + '"' + // 绝招按钮（怒气不足 2 禁用）
        ((a.rage || 0) < 2 ? ' disabled' : '') + // 禁用属性
        ' onclick="Battle.menu(\'ult\')">绝招<small>怒气 ' + (a.rage || 0) + '/6</small></button>' : '') + // 绝招按钮文本
      '<button class="btn" onclick="Battle.menu(\'item\')">物品</button>' + // 物品
      '<button class="btn" onclick="Battle.menu(\'defend\')">防御</button>' + // 防御
      '<button class="btn ghost" onclick="Battle.menu(\'flee\')">逃跑</button>' + // 逃跑
      '</div>'; // 容器结束
  } else if (Battle.phase === 'ult') { // 绝招列表阶段
    const actor = Battle.actor; // 当前行动者
    const list = actor.skills.filter(function (s) { return ULTIMATES[s.id]; }); // 筛出带绝招的武学
    actionHtml = '<div class="bmenu">' + // 按钮容器
      list.map(function (s) { // 遍历绝招列表
        const u = ULTIMATES[s.id]; // 绝招定义
        const no = (actor.rage || 0) < u.rage; // 怒气是否不足
        return '<button class="btn skill-btn' + (no ? ' disabled' : '') + '"' + (no ? ' disabled' : '') + // 绝招按钮（怒气不足禁用）
          ' onclick="Battle.pickUlt(\'' + s.id + '\')">' + // 点击选择绝招
          '<b>' + esc(u.name) + '</b>' + // 绝招名
          '<small>怒气 ' + u.rage + ' · ' + (u.aoe ? '群攻' : '单体') + ' · ×' + u.mul + '</small>' + // 消耗/范围/倍率
          '</button>'; // 按钮结束
      }).join('') + // 拼接所有绝招
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>'; // 返回按钮
  } else if (Battle.phase === 'skill') { // （占位分支，保持原结构）
  } else if (Battle.phase === 'skill') { // 武学列表阶段
    const actor = Battle.actor; // 当前行动者
    const list = actor.skills.filter(function (s) { // 筛出可主动释放的武学（排除内功/轻功）
      const sk = SKILLS[s.id]; // 武学定义
      return sk && sk.type !== '内功' && sk.type !== '轻功'; // 排除被动类
    });
    actionHtml = '<div class="bmenu">' + // 按钮容器
      list.map(function (s) { // 遍历可用武学
        const sk = SKILLS[s.id]; // 武学定义
        const noMp = actor.mp < (sk.mp || 0); // 内力是否不足
        const cd = (actor.cd && actor.cd[s.id]) || 0; // 剩余冷却回合
        const dis = noMp || cd > 0; // 是否禁用
        return '<button class="btn skill-btn' + (dis ? ' disabled' : '') + '"' + (dis ? ' disabled' : '') + // 武学按钮
          ' onclick="Battle.pickSkill(\'' + s.id + '\')">' + // 点击选择武学
          '<b>' + esc(sk.name) + '</b>' + // 武学名
          '<small>Lv.' + s.lv + ' · 内力 ' + (sk.mp || 0) + (cd > 0 ? ' · 冷却 ' + cd : '') + '</small>' + // 等级/耗蓝/冷却
          '</button>'; // 按钮结束
      }).join('') + // 拼接所有武学
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>'; // 返回按钮
  } else if (Battle.phase === 'item') { // 物品列表阶段
    const items = Object.keys(S.inventory).filter(function (id) { // 筛出背包中的消耗品
      return ITEMS[id] && ITEMS[id].type === 'consumable'; // 仅消耗品
    });
    actionHtml = '<div class="bmenu">' + // 按钮容器
      (items.length ? items.map(function (id) { // 有物品则逐个生成按钮
        return '<button class="btn" onclick="Battle.pickItem(\'' + id + '\')">' + // 物品按钮
          ITEMS[id].name + '<small>×' + S.inventory[id] + '</small></button>'; // 名称与数量
      }).join('') : '<span class="hint">没有可用物品</span>') + // 没有物品时的提示
      '<button class="btn ghost" onclick="Battle.back()">返回</button></div>'; // 返回按钮
  } else if (Battle.phase === 'target') { // 选择目标阶段
    actionHtml = '<div class="bmenu"><span class="hint">' + // 提示容器
      (Battle.pending && Battle.pending.side === 'ally' ? '请选择己方目标' : '请选择攻击目标') + // 根据目标阵营显示提示
      '</span><button class="btn ghost" onclick="Battle.back()">取消</button></div>'; // 取消按钮
  } else { // 其他阶段（busy 等）：显示行动中提示
    actionHtml = '<div class="bmenu"><span class="hint">' + (Battle.actor ? esc(Battle.actor.name) + ' 行动中……' : '……') + '</span></div>'; // 行动中提示
  }

  const logs = Battle.logs.slice(-9).map(function (l) { // 取最近 9 条战斗日志
    return '<div class="blog-line ' + l.cls + '">' + esc(l.text) + '</div>'; // 生成日志行
  }).join('');

  el.innerHTML = '<div class="battle-scene">' + // 战斗场景容器
    '<div class="battle-topbar">' + // 顶部栏：回合/顺序/当前行动/自动按钮
      '<div class="round-chip">第 ' + Battle.round + ' 回合</div>' + // 回合数
      '<div class="order-bar">' + orderHtml + '</div>' + // 出手顺序条
      '<div class="turn-chip">' + (Battle.actor && Battle.phase !== 'result' ? esc(Battle.actor.name) + ' 行动' : '') + '</div>' + // 当前行动者提示
      '<button class="btn xs auto-btn' + (Battle.auto ? ' on' : '') + '" onclick="Battle.toggleAuto()">自动：' + (Battle.auto ? '开' : '关') + '</button>' + // 自动战斗开关
    '</div>' + // 顶部栏结束
    '<div class="battle-stage">' + // 战斗舞台
      '<div class="side allies">' + allyBack + allyFront + '</div>' + // 我方后排+前排
      '<div class="stage-mark">战</div>' + // 中央“战”字装饰
      '<div class="side enemies">' + enemyFront + enemyBack + '</div>' + // 敌方前排+后排
    '</div>' + // 舞台结束
    '<div class="battle-bottom">' + // 底部区域
      '<div class="battle-log">' + logs + '</div>' + // 战斗日志
      '<div class="battle-cmd">' + actionHtml + '</div>' + // 指令区
    '</div>' + // 底部结束
    '</div>'; // 场景结束
}
