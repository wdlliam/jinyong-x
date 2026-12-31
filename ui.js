'use strict';

/* ================= 工具 ================= */
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
  });
}

function pct(cur, max) {
  if (!max) return 0;
  return Math.max(0, Math.min(100, Math.round(cur / max * 100)));
}

function sectColor(sectId) {
  if (sectId && SECTS[sectId]) return SECTS[sectId].color;
  return '#7a6a52';
}

function unitColor(u) {
  if (u.isPlayer) return sectColor(u.sect);
  if (u.id && ENEMIES[u.id]) return '#8f3423';
  return sectColor(u.sect);
}

function locScene(loc) {
  const t = loc.terrain;
  if (t === '城') return 'town';
  if (t === '寺' || t === '山' || t === '顶') return 'temple';
  if (t === '漠') return 'desert';
  return 'road';
}

function jyxDate() {
  const d = S.day - 1;
  const y = Math.floor(d / 360) + 1;
  const m = Math.floor((d % 360) / 30) + 1;
  const day = (d % 30) + 1;
  return '第 ' + y + ' 年 ' + m + ' 月 ' + day + ' 日';
}

function sealHtml(name, color, cls) {
  const ch = String(name || '？').trim().charAt(0) || '？';
  return '<span class="seal ' + (cls || '') + '" style="--sc:' + (color || '#7a6a52') + '">' + esc(ch) + '</span>';
}

function showScreen(id) {
  ['screen-title', 'screen-create', 'screen-main'].forEach(function (s) {
    const el = document.getElementById(s);
    if (el) el.classList.toggle('hidden', s !== id);
  });
}

function openModal(html) {
  const m = document.getElementById('modal');
  if (!m) return;
  m.innerHTML = html;
  m.classList.remove('hidden');
}

function closeModal() {
  const m = document.getElementById('modal');
  if (!m) return;
  m.classList.add('hidden');
  m.innerHTML = '';
}

function uiToast(text) {
  let t = document.getElementById('toast');
  if (!t) {
    t = document.createElement('div');
    t.id = 'toast';
    document.body.appendChild(t);
  }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(function () { t.classList.remove('show'); }, 1800);
}

/* ================= 总渲染入口 ================= */
function render() {
  if (Battle.active) {
    showScreen('screen-main');
    renderBattle();
    return;
  }
  const bel = document.getElementById('battle');
  if (bel) bel.classList.add('hidden');
  if (!S) {
    showScreen('screen-title');
    return;
  }
  showScreen('screen-main');
  renderHeader();
  renderNav();
  renderContent();
  renderSidebar();
}

/* ================= 顶栏 ================= */
function renderHeader() {
  const el = document.getElementById('header');
  if (!el) return;
  const p = S.party[0];
  const st = stats(p);
  const expPct = Math.min(100, Math.round(p.exp / expNeed(p.level) * 100));
  const org = ORIGINS[p.origin];
  el.innerHTML =
    '<div class="hdr-char">' +
      sealHtml(p.name, sectColor(p.sect), 'lg') +
      '<div class="hdr-who">' +
        '<div class="hdr-name">' + esc(p.name) + '</div>' +
        '<div class="hdr-sub">' + (p.sect ? SECTS[p.sect].name : '散人') + ' · Lv.' + p.level + (org ? ' · ' + org.name : '') + '</div>' +
        '<div class="bar exp"><i style="width:' + expPct + '%"></i></div>' +
      '</div>' +
    '</div>' +
    '<div class="hdr-vitals">' +
      '<div class="vital"><label>气血</label><div class="bar hp"><i style="width:' + pct(p.hp, st.hpMax) + '%"></i></div><em>' + p.hp + '/' + st.hpMax + '</em></div>' +
      '<div class="vital"><label>内力</label><div class="bar mp"><i style="width:' + pct(p.mp, st.mpMax) + '%"></i></div><em>' + p.mp + '/' + st.mpMax + '</em></div>' +
    '</div>' +
    '<div class="hdr-info">' +
      '<span class="hdr-chip">' + jyxDate() + '</span>' +
      '<span class="hdr-chip">' + esc(LOCATIONS[S.location].name) + '</span>' +
      '<span class="hdr-chip gold">银两 ' + S.silver + '</span>' +
      '<span class="hdr-chip">声望 ' + S.reputation + '</span>' +
      '<span class="hdr-chip">天书 ' + S.books.length + '/' + BOOKS.length + '</span>' +
      '<span class="hdr-chip">' + (DIFFICULTY[S.difficulty] ? DIFFICULTY[S.difficulty].name : '进阶') + ' · ' + S.ng + ' 周目</span>' +
      '<button class="btn xs" onclick="uiSave()">存档</button>' +
      '<button class="btn xs" onclick="toggleMute()">音效：' + (typeof isMuted === 'function' && isMuted() ? '关' : '开') + '</button>' +
    '</div>';
}

/* ================= 导航 ================= */
const TABS = [
  ['jianghu', '江', '江湖'],
  ['map', '图', '舆图'],
  ['party', '队', '队伍'],
  ['skills', '武', '武学'],
  ['bag', '囊', '背包'],
  ['books', '书', '天书'],
  ['quest', '务', '任务'],
];

function renderNav() {
  const el = document.getElementById('nav');
  if (!el) return;
  el.innerHTML = TABS.map(function (t) {
    return '<button class="nav-btn' + (S.tab === t[0] ? ' active' : '') + '" onclick="uiTab(\'' + t[0] + '\')">' +
      '<span class="nav-ico">' + t[1] + '</span><span class="nav-label">' + t[2] + '</span></button>';
  }).join('');
}

/* ================= 内容区 ================= */
function renderContent() {
  const el = document.getElementById('content');
  if (!el) return;
  let html = '';
  if (S.tab === 'jianghu') html = tabJianghu();
  else if (S.tab === 'map') html = tabMap();
  else if (S.tab === 'party') html = tabParty();
  else if (S.tab === 'skills') html = tabSkills();
  else if (S.tab === 'bag') html = tabBag();
  else if (S.tab === 'books') html = tabBooks();
  else if (S.tab === 'quest') html = tabQuest();
  el.innerHTML = html;
}

/* ================= 江湖 ================= */
function tabJianghu() {
  const loc = LOCATIONS[S.location];
  const sec = loc.sect ? SECTS[loc.sect] : null;

  if (S.event) {
    const opts = S.event.options.map(function (o, i) {
      return '<button class="btn choice" onclick="uiOption(' + i + ')">' + esc(o.label) + '</button>';
    }).join('');
    return '<div class="scroll">' +
      '<div class="scene-banner scene-' + locScene(loc) + '">' +
      '<div class="scene-title">' + esc(loc.name) + '</div></div>' +
      '<div class="event-panel">' +
      '<div class="event-head">奇遇 · ' + esc(loc.name) + '</div>' +
      '<div class="event-text">' + esc(S.event.text) + '</div>' +
      '<div class="choices">' + opts + '</div>' +
      '</div></div>';
  }

  let html = '<div class="scroll">';
  html += '<div class="scene-banner scene-' + locScene(loc) + '">' +
    '<div class="scene-tags">' +
    (sec ? '<span class="tag" style="border-color:' + sec.color + ';color:' + sec.color + '">' + sec.name + '</span>' : '') +
    (loc.inn ? '<span class="tag">客栈</span>' : '') +
    ((loc.shop && loc.shop.length) ? '<span class="tag">集市</span>' : '') +
    '</div>' +
    '<div class="scene-title">' + esc(loc.name) + '</div>' +
    '</div>' +
    '<p class="loc-desc">' + esc(loc.desc) + '</p>';

  html += '<div class="actions">' +
    '<button class="btn primary" onclick="uiExplore()">探索四周<small>1天</small></button>' +
    (loc.inn ? '<button class="btn" onclick="uiRest()">客栈休息<small>10两·1天</small></button>' : '') +
    '<button class="btn" onclick="uiMeditate()">打坐调息<small>1天</small></button>' +
    ((loc.shop && loc.shop.length) ? '<button class="btn" onclick="uiOpenShop()">逛商店</button>' : '') +
    '</div>';

  if (sec) html += sectBlock(sec);

  const bks = availableBooks();
  if (bks.length) html += booksBlock(bks);

  if (loc.npcs && loc.npcs.length) {
    html += '<div class="sub-title">江湖人物</div>';
    loc.npcs.forEach(function (id) {
      const n = NPCS[id];
      const favor = S.favor[id] || 0;
      const recruited = !!S.recruited[id];
      const stars = '★'.repeat(Math.min(5, favor)) + '☆'.repeat(Math.max(0, 5 - Math.min(5, favor)));
      html += '<div class="npc-card">' +
        sealHtml(n.name, sectColor(n.sect), 'md') +
        '<div class="npc-info">' +
          '<div class="npc-name">' + esc(n.name) +
            (n.title ? '<span class="npc-title">' + esc(n.title) + '</span>' : '') +
            '<span class="lv">Lv.' + n.level + '</span>' +
            (recruited ? '<span class="tag ok">已入队</span>' : '') +
          '</div>' +
          '<div class="npc-desc">' + esc(n.desc) + '</div>' +
          '<div class="npc-favor">好感 ' + stars + ' <em>' + favor + '/' + n.favorNeed + '</em></div>' +
        '</div>' +
        (recruited ? '' : '<div class="npc-actions">' +
          '<button class="btn sm" onclick="uiTalk(\'' + id + '\')">交谈<small>1天</small></button>' +
          '<button class="btn sm" onclick="uiGift(\'' + id + '\')">赠礼<small>烧鸡</small></button>' +
          '<button class="btn sm" onclick="uiSpar(\'' + id + '\')">切磋</button>' +
          '<button class="btn sm primary" onclick="uiRecruit(\'' + id + '\')">邀请</button>' +
        '</div>') +
        '</div>';
    });
  }

  html += '</div>';
  return html;
}

function sectBlock(sec) {
  const p = S.party[0];
  let html = '<div class="sub-title">' + sec.name + '</div><div class="card">';

  if (!S.sect) {
    html += '<div class="card-row"><span>你尚未拜师，可在此拜入门下，得授本门武学。</span>' +
      '<button class="btn primary sm" onclick="uiJoinSect(\'' + sec.id + '\')">拜师入门</button></div>';
  } else if (S.sect === sec.id) {
    html += '<div class="card-row"><span>师门：<b>' + sec.name + '</b> · 门派贡献 <b class="gold">' + S.contribution + '</b></span>' +
      '<button class="btn sm" onclick="uiSectQuest()">门派任务：' + esc(sec.quest.name) + '<small>' + sec.quest.days + '天</small></button></div>';
    const tal = SECT_TALENTS[sec.id];
    if (tal) {
      html += '<div class="card-row"><span>门派天赋：<b>' + tal.name + '</b> <small>' + esc(tal.desc) + '</small></span></div>';
    }
    const trains = SECT_TRAIN[sec.id] || [];
    if (trains.length) {
      html += '<div class="lib-title">门派修炼 · 每日一次（5 两 · 1 天）</div><div class="lib-list">';
      trains.forEach(function (t, ti) {
        html += '<div class="lib-row">' +
          '<div class="lib-info"><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + '</small></div>' +
          '<button class="btn sm" onclick="uiSectTrain(' + ti + ')">修习</button></div>';
      });
      html += '</div>';
    }
    html += '<div class="lib-title">藏经阁 · 以门派贡献参研武学</div><div class="lib-list">';
    sec.library.forEach(function (item) {
      const sk = SKILLS[item.skill];
      const known = hasSkill(p, item.skill);
      let req = '';
      if (item.attr) {
        req = Object.keys(item.attr).map(function (k) { return ATTR_NAMES[k] + '≥' + item.attr[k]; }).join(' ');
      }
      html += '<div class="lib-row">' +
        '<div class="lib-info"><b>' + esc(sk.name) + '</b><span class="tag">' + sk.type + '</span>' +
          '<small>' + esc(sk.desc) + '</small>' +
          '<small class="lib-req">' + (req ? req + ' · ' : '') + '贡献 ' + item.cost + '</small></div>' +
        '<div>' + (known ? '<span class="tag ok">已学会</span>' :
          '<button class="btn sm" onclick="uiBuyLibrary(\'' + item.skill + '\')">参研</button>') + '</div>' +
        '</div>';
    });
    html += '</div>';
  } else {
    html += '<div class="card-row"><span>你已投入' + SECTS[S.sect].name + '，与本派无缘。</span></div>';
  }

  const m = ENEMIES[sec.master];
  if (S.masters.indexOf(sec.id) < 0) {
    html += '<div class="card-row"><span>掌门：<b>' + esc(m.name) + '</b> <small>Lv.' + m.level + '</small></span>' +
      '<button class="btn danger sm" onclick="uiChallenge(\'' + sec.id + '\',\'' + sec.master + '\')">挑战掌门</button></div>';
  } else {
    html += '<div class="card-row"><span>掌门：<b>' + esc(m.name) + '</b></span><span class="tag ok">已击败</span></div>';
  }

  html += '</div>';
  return html;
}

function booksBlock(bks) {
  let html = '<div class="sub-title">天书传闻</div>';
  bks.forEach(function (b) {
    const boss = ENEMIES[b.boss];
    const can = S.party[0].level >= b.req;
    html += '<div class="book-card' + (can ? '' : ' locked') + '">' +
      '<div class="book-seal">书</div>' +
      '<div class="book-info">' +
        '<b>《' + esc(b.name) + '》</b>' +
        '<small>' + esc(b.desc) + '</small>' +
        '<small class="book-req">守关者：' + esc(boss.name) + ' Lv.' + boss.level + ' · 需等级 ' + b.req + '</small>' +
      '</div>' +
      (can
        ? '<button class="btn danger sm" onclick="uiChallengeBook(\'' + b.id + '\')">挑战夺书</button>'
        : '<span class="tag">等级不足</span>') +
      '</div>';
  });
  return html;
}

/* ================= 舆图 ================= */
function tabMap() {
  const loc = LOCATIONS[S.location];
  const W = 600, H = 380;
  let lines = '';
  const drawn = {};
  Object.keys(LOCATIONS).forEach(function (id) {
    const l = LOCATIONS[id];
    l.links.forEach(function (tid) {
      const key = [id, tid].sort().join('|');
      if (drawn[key]) return;
      drawn[key] = true;
      const o = LOCATIONS[tid];
      const active = (id === S.location || tid === S.location);
      lines += '<line x1="' + l.x + '" y1="' + l.y + '" x2="' + o.x + '" y2="' + o.y + '" class="' + (active ? 'ml active' : 'ml') + '"/>';
    });
  });
  let nodes = '';
  Object.keys(LOCATIONS).forEach(function (id) {
    const l = LOCATIONS[id];
    const here = id === S.location;
    const reach = loc.links.indexOf(id) >= 0;
    const cls = 'mnode' + (here ? ' here' : '') + (reach ? ' reach' : '');
    nodes += '<button class="' + cls + '" style="left:' + (l.x / W * 100).toFixed(2) + '%;top:' + (l.y / H * 100).toFixed(2) + '%" ' +
      (reach ? 'onclick="uiTravel(\'' + id + '\')"' : 'disabled') + '>' +
      '<span class="mnode-dot"></span><span class="mnode-name">' + esc(l.name) + '</span></button>';
  });
  return '<div class="scroll map-scroll">' +
    '<div class="map-wrap">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="map-svg">' + lines + '</svg>' +
      nodes +
    '</div>' +
    '<p class="map-hint">点击相邻地点前往（消耗 1 天）。当前所在：<b>' + esc(loc.name) + '</b></p>' +
    '</div>';
}

/* ================= 队伍 ================= */
function tabParty() {
  let html = '<div class="scroll">';
  html += '<div class="sub-title">队伍（最多 ' + MAX_PARTY + ' 人 · 点击切换）</div><div class="party-grid">';
  S.party.forEach(function (c, i) {
    const st = stats(c);
    html += '<div class="pcard' + (S.sel === i ? ' sel' : '') + '" onclick="uiSelect(' + i + ')">' +
      '<div class="pcard-head">' + sealHtml(c.name, sectColor(c.sect), 'sm') +
        '<div><div class="pcard-name">' + esc(c.name) + '<span class="lv">Lv.' + c.level + '</span></div>' +
        '<div class="pcard-sub">' + (c.sect ? (SECTS[c.sect] ? SECTS[c.sect].name : c.title || '') : '散人') + '</div></div>' +
      '</div>' +
      '<div class="bar hp"><i style="width:' + pct(c.hp, st.hpMax) + '%"></i></div>' +
      '<div class="pcard-num">气血 ' + c.hp + '/' + st.hpMax + '</div>' +
      '<div class="bar mp"><i style="width:' + pct(c.mp, st.mpMax) + '%"></i></div>' +
      '<div class="pcard-num">内力 ' + c.mp + '/' + st.mpMax + '</div>' +
      '<div class="pcard-row"><span class="row-tag ' + (c.row || 'front') + '">' + ((c.row || 'front') === 'front' ? '前排' : '后排') + '</span>' +
        '<button class="btn xs" onclick="event.stopPropagation();uiSetRow(' + i + ')">调整站位</button></div>' +
      '</div>';
  });
  html += '</div>';

  const bonds = activeBonds();
  if (bonds.length) {
    html += '<div class="sub-title">队伍羁绊</div><div class="bond-list">';
    bonds.forEach(function (b) {
      html += '<div class="bond-chip"><b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span></div>';
    });
    html += '</div>';
  }

  const c = S.party[S.sel] || S.party[0];
  const st = stats(c);
  html += '<div class="sub-title">' + esc(c.name) + ' · ' + (c.sect ? (SECTS[c.sect] ? SECTS[c.sect].name : c.title || '') : '散人') + ' · Lv.' + c.level + '</div>';
  html += '<div class="card">' +
    '<div class="exp-line">经验 ' + c.exp + ' / ' + expNeed(c.level) +
    (c.points > 0 ? ' <span class="tag warn">可分配属性点：' + c.points + '</span>' : '') + '</div>' +
    '<div class="attr-grid">' +
    ATTR_KEYS.map(function (k) {
      return '<div class="attr-item"><span>' + ATTR_NAMES[k] + '</span><b>' + c.attr[k] + '</b>' +
        (c.points > 0 ? '<button class="btn xs" onclick="uiAlloc(' + S.sel + ',\'' + k + '\')">+</button>' : '') +
        '</div>';
    }).join('') +
    '</div>' +
    '<div class="stat-grid">' +
    '<span>气血 <b>' + st.hpMax + '</b></span><span>内力 <b>' + st.mpMax + '</b></span>' +
    '<span>外功加成 <b>' + st.atk + '</b></span><span>防御 <b>' + st.def + '</b></span>' +
    '<span>速度 <b>' + st.spd + '</b></span><span>暴击 <b>' + st.crit + '%</b></span>' +
    '<span>闪避 <b>' + st.dodge + '%</b></span><span>内功值 <b>' + st.innerPower + '</b></span>' +
    '<span>集气 <b>×' + st.qiRate + '</b></span>' +
    (st.talent ? '<span>门派天赋 <b>' + st.talent.name + '</b></span>' : '') +
    '</div>' +
    '<div class="equip-row">' +
    PROF_KEYS.map(function (k) {
      return '<div class="equip-item"><span>' + PROF_NAMES[k] + '：</span><b>' + (c.prof ? c.prof[k] || 0 : 0) + '</b></div>';
    }).join('') +
    '</div>' +
    '<div class="equip-row">' +
    ['weapon', 'armor', 'acc'].map(function (slot) {
      const label = { weapon: '武器', armor: '防具', acc: '饰品' }[slot];
      const id = c.equip[slot];
      return '<div class="equip-item"><span>' + label + '：</span>' +
        (id ? '<b class="q-' + ITEMS[id].quality + '">' + esc(ITEMS[id].name) + '</b> <button class="btn xs" onclick="uiUnequip(\'' + slot + '\')">卸下</button>' : '<span class="muted">无</span>') +
        '</div>';
    }).join('') +
    '</div>' +
    '<div class="equip-row">' +
    '<div class="equip-item"><span>内功：</span>' + (c.inner ? '<b>' + esc(SKILLS[c.inner].name) + '</b> <small>第 ' + skillLv(c, c.inner) + ' 层</small>' : '<span class="muted">无</span>') + '</div>' +
    '<div class="equip-item"><span>轻功：</span>' + (c.light ? '<b>' + esc(SKILLS[c.light].name) + '</b> <small>第 ' + skillLv(c, c.light) + ' 层</small>' : '<span class="muted">无</span>') + '</div>' +
    '</div>' +
    '</div></div>';
  return html;
}

/* ================= 武学 ================= */
function skillMeta(sk, lv) {
  const parts = [];
  const L = lv || 1;
  if (sk.type === '外功') {
    parts.push('威力 ' + Math.round(sk.power * (1 + 0.1 * (L - 1))));
    parts.push('内力 ' + (sk.mp || 0));
    parts.push(ATTR_NAMES[sk.attr || 'str'] + '×' + (sk.outCoef || 1));
    parts.push('内功加成 ' + (sk.inCoef || 0.5));
    if (sk.cd) parts.push('冷却 ' + sk.cd + ' 回合');
    if (sk.hits) parts.push(sk.hits + ' 段');
    if (sk.crit) parts.push('暴击 +' + sk.crit + '%');
    if (sk.effect && sk.effect.stun) parts.push('几率定身 ' + Math.round(sk.effect.stun * 100) + '%');
    if (sk.effect && sk.effect.poison) parts.push('使敌中毒');
    if (sk.effect && sk.effect.defDown) parts.push('破防');
    if (sk.effect && sk.effect.ignoreDef) parts.push('无视防御 ' + Math.round(sk.effect.ignoreDef * 100) + '%');
  } else if (sk.type === '内功') {
    parts.push('内功值基数 ' + ((sk.innerBase || 10) + L * 6));
    const p = sk.passive || {};
    const s = 1 + 0.15 * (L - 1);
    if (p.hpPct) parts.push('气血 +' + Math.round(p.hpPct * s) + '%');
    if (p.mpPct) parts.push('内力 +' + Math.round(p.mpPct * s) + '%');
    if (p.atkPct) parts.push('伤害 +' + Math.round(p.atkPct * s) + '%');
    if (p.defPct) parts.push('防御 +' + Math.round(p.defPct * s) + '%');
    if (p.crit) parts.push('暴击 +' + Math.round(p.crit * s) + '%');
    if (p.regen) parts.push('每回合回血 ' + Math.round(p.regen * s));
    if (p.drain) parts.push('吸血 ' + Math.round(p.drain * s * 100) + '%');
  } else if (sk.type === '轻功') {
    const p = sk.passive || {};
    const s = 1 + 0.15 * (L - 1);
    if (p.spd) parts.push('速度 +' + Math.round(p.spd * s));
    if (p.dodge) parts.push('闪避 +' + Math.round(p.dodge * s));
  } else if (sk.type === '特技') {
    parts.push('内力 ' + (sk.mp || 0));
    if (sk.cd) parts.push('冷却 ' + sk.cd + ' 回合');
    if (sk.special === 'heal') parts.push('恢复 ' + Math.round((sk.heal || 0) * (1 + 0.1 * (L - 1)) * 100) + '% 气血');
    if (sk.special === 'buff') parts.push('攻防提升');
    if (sk.special === 'aoe') parts.push('群体伤害');
    if (sk.special === 'debuff') parts.push('施加负面状态');
  }
  return parts.join(' · ');
}

function tabSkills() {
  const c = S.party[S.sel] || S.party[0];
  let html = '<div class="scroll">';
  html += '<div class="sub-title">' + esc(c.name) + ' 的武学 <span class="tag">栏位 ' + c.skills.length + '/' + MAX_SKILLS + '</span></div>';
  c.skills.forEach(function (entry) {
    const sk = SKILLS[entry.id];
    if (!sk) return;
    let acts = '';
    if (sk.type === '内功') {
      acts += c.inner === entry.id
        ? '<span class="tag ok">运转中</span>'
        : '<button class="btn xs" onclick="uiSetInner(' + S.sel + ',\'' + entry.id + '\')">运转</button>';
    } else if (sk.type === '轻功') {
      acts += c.light === entry.id
        ? '<span class="tag ok">施展中</span>'
        : '<button class="btn xs" onclick="uiSetLight(' + S.sel + ',\'' + entry.id + '\')">施展</button>';
    }
    const cap = entry.cap || MAX_SKILL_LV;
    if (entry.lv < cap) {
      acts += '<button class="btn xs" onclick="uiTrain(' + S.sel + ',\'' + entry.id + '\')">修炼<small>5两·1天</small></button>';
    }
    if (c.skills.length > 1) {
      acts += '<button class="btn xs ghost" onclick="uiForget(' + S.sel + ',\'' + entry.id + '\')">遗忘</button>';
    }
    const need = skillNeed(entry.lv);
    const ep = entry.lv >= cap ? 100 : pct(entry.exp, need);
    html += '<div class="skill-row">' +
      '<div class="skill-head">' +
        '<b>' + esc(sk.name) + '</b><span class="tag">' + sk.type + '</span>' +
        '<span class="skill-lv">第 ' + entry.lv + ' / ' + cap + ' 层' + (entry.lv >= cap ? '（大成）' : '') + '</span>' +
        '<div class="skill-acts">' + acts + '</div>' +
      '</div>' +
      '<div class="bar exp"><i style="width:' + ep + '%"></i></div>' +
      '<div class="skill-desc">' + esc(sk.desc || '') + '</div>' +
      '<div class="skill-meta">' + esc(skillMeta(sk, entry.lv)) + '</div>' +
      '</div>';
  });
  html += '<p class="hint">武学通过战斗使用、打坐调息与闭关修炼提升层数（最高 ' + MAX_SKILL_LV + ' 层），层数越高威力越强。</p>';
  html += '</div>';
  return html;
}

/* ================= 背包 ================= */
function tabBag() {
  const ids = Object.keys(S.inventory).filter(function (id) { return S.inventory[id] > 0 && ITEMS[id]; });
  const c = S.party[S.sel] || S.party[0];
  let html = '<div class="scroll"><div class="sub-title">行囊 <span class="tag">操作对象：' + esc(c.name) + '</span></div>';
  if (!ids.length) {
    html += '<p class="muted">行囊空空如也。</p>';
  } else {
    const order = { weapon: 0, armor: 1, acc: 2, consumable: 3, book: 4 };
    ids.sort(function (a, b) { return (order[ITEMS[a].type] || 9) - (order[ITEMS[b].type] || 9); });
    html += '<div class="card">';
    ids.forEach(function (id) {
      const it = ITEMS[id];
      let act = '';
      if (it.type === 'weapon' || it.type === 'armor' || it.type === 'acc') {
        act = '<button class="btn sm" onclick="uiEquip(\'' + id + '\')">装备</button>';
      } else if (it.type === 'consumable') {
        act = '<button class="btn sm" onclick="uiUseItem(\'' + id + '\')">使用</button>';
      } else if (it.type === 'book') {
        act = '<button class="btn sm" onclick="uiReadBook(\'' + id + '\')">研读</button>';
      } else if (it.type === 'page') {
        act = '<button class="btn sm" onclick="uiReadPage(\'' + id + '\')">参悟</button>';
      }
      act += '<button class="btn sm ghost" onclick="uiSell(\'' + id + '\')">出售<small>' + Math.floor((it.price || 10) / 2) + '两</small></button>';
      html += '<div class="item-row">' +
        '<div class="item-info"><b class="q-' + it.quality + '">' + esc(it.name) + '</b>' +
        '<span class="item-count">×' + S.inventory[id] + '</span>' +
        '<div class="item-desc">' + esc(it.desc || '') + '</div></div>' +
        '<div class="item-actions">' + act + '</div>' +
        '</div>';
    });
    html += '</div>';
  }
  html += '</div>';
  return html;
}

/* ================= 天书 ================= */
function tabBooks() {
  const owned = S.books.length;
  let html = '<div class="scroll">' +
    '<div class="sub-title">十四天书 <span class="tag">' + owned + '/' + BOOKS.length + '</span></div>' +
    '<p class="hint">“飞雪连天射白鹿，笑书神侠倚碧鸳”——集齐十四部天书，即可号令天下武林。</p>' +
    '<div class="book-grid">';
  BOOKS.forEach(function (b) {
    const got = S.books.indexOf(b.id) >= 0;
    const loc = LOCATIONS[b.loc];
    const can = S.party[0].level >= b.req;
    const cls = 'book-tile' + (got ? ' got' : (can ? ' ready' : ' locked'));
    html += '<div class="' + cls + '">' +
      '<div class="bt-seal">' + (got ? '得' : '书') + '</div>' +
      '<div class="bt-name">' + esc(b.name) + '</div>' +
      '<div class="bt-loc">' + esc(loc.name) + '</div>' +
      '<div class="bt-state">' + (got ? '已得' : (can ? '可挑战' : '需 ' + b.req + ' 级')) + '</div>' +
      '</div>';
  });
  html += '</div></div>';
  return html;
}

/* ================= 任务 ================= */
function tabQuest() {
  const p = S.party[0];
  let html = '<div class="scroll">';
  html += '<div class="sub-title">主线 · 集齐十四天书</div>' +
    '<div class="card">' +
    '<div class="progress-row"><span>天书进度</span><div class="bar gold"><i style="width:' + pct(S.books.length, BOOKS.length) + '%"></i></div><em>' + S.books.length + '/' + BOOKS.length + '</em></div>' +
    '<p class="hint">每部天书由一位江湖高手看守，需达到对应等级方可挑战。前往对应地点，在「江湖」页挑战守关者即可夺得天书。</p>' +
    '</div>';

  html += '<div class="sub-title">江湖历练</div><div class="card">' +
    '<div class="stat-list">' +
    '<span>战斗次数 <b>' + S.battleStats.fights + '</b></span>' +
    '<span>胜场 <b>' + S.battleStats.wins + '</b></span>' +
    '<span>声望 <b>' + S.reputation + '</b></span>' +
    '<span>师门 <b>' + (S.sect ? SECTS[S.sect].name : '无门无派') + '</b></span>' +
    '<span>门派贡献 <b>' + S.contribution + '</b></span>' +
    '<span>击败掌门 <b>' + S.masters.length + '/8</b></span>' +
    '<span>队伍人数 <b>' + S.party.length + '/' + MAX_PARTY + '</b></span>' +
    '</div></div>';

  html += '<div class="sub-title">已得天书</div><div class="card">';
  if (!S.books.length) {
    html += '<p class="muted">尚未夺得任何天书。</p>';
  } else {
    html += '<div class="got-list">' + S.books.map(function (id) {
      const b = BOOKS.find(function (x) { return x.id === id; });
      return '<span class="got-chip">《' + esc(b.name) + '》</span>';
    }).join('') + '</div>';
  }
  html += '</div></div>';
  return html;
}

/* ================= 侧栏 ================= */
function renderSidebar() {
  const el = document.getElementById('sidebar');
  if (!el) return;
  let party = '';
  S.party.forEach(function (c, i) {
    const st = stats(c);
    party += '<div class="side-char' + (S.sel === i ? ' sel' : '') + '" onclick="uiSelect(' + i + ')">' +
      sealHtml(c.name, sectColor(c.sect), 'sm') +
      '<div class="sc-body">' +
        '<div class="sc-top"><b>' + esc(c.name) + '</b><span>Lv.' + c.level + '</span></div>' +
        '<div class="bar hp"><i style="width:' + pct(c.hp, st.hpMax) + '%"></i></div>' +
        '<div class="bar mp"><i style="width:' + pct(c.mp, st.mpMax) + '%"></i></div>' +
      '</div>' +
      '</div>';
  });
  const logs = S.log.slice(0, 50).map(function (l) {
    return '<div class="log-line">' + esc(l) + '</div>';
  }).join('');
  el.innerHTML = '<div class="side-block"><div class="side-title">队伍</div>' + party + '</div>' +
    '<div class="side-block"><div class="side-title">江湖见闻</div><div class="log-list">' + logs + '</div></div>';
}

/* ================= 交互动作 ================= */
function uiTab(t) {
  if (Battle.active) return;
  S.tab = t;
  render();
}

function uiTravel(locId) {
  travel(locId);
  render();
}

function uiExplore() { explore(); }
function uiRest() { restAtInn(); }
function uiMeditate() { meditate(); }
function uiOption(i) { chooseOption(i); }

function uiSelect(i) {
  S.sel = i;
  save();
  render();
}

function uiTalk(npcId) {
  if (S.event || Battle.active) return;
  advanceDay(1);
  addFavor(npcId, 1);
  addLog('你与' + NPCS[npcId].name + '相谈甚欢。');
  save();
  showResult('你与' + NPCS[npcId].name + '促膝长谈，相谈甚欢，好感 +1（当前 ' + (S.favor[npcId] || 0) + '）。');
}

function uiGift(npcId) {
  if (S.event || Battle.active) return;
  const gifts = ['jiuhulu', 'shaoya', 'dahuan'];
  let used = null;
  for (let i = 0; i < gifts.length; i++) {
    if (itemCount(gifts[i]) > 0) { used = gifts[i]; break; }
  }
  if (!used) {
    showResult('你身上没有合适的礼物（酒葫芦、烧鸡、大还丹）。');
    return;
  }
  takeItem(used, 1);
  addFavor(npcId, 2);
  advanceDay(1);
  addLog('你送给' + NPCS[npcId].name + '一份「' + ITEMS[used].name + '」。');
  save();
  showResult('你送上「' + ITEMS[used].name + '」，' + NPCS[npcId].name + '欣然收下，好感 +2（当前 ' + (S.favor[npcId] || 0) + '）。');
}

function uiSpar(npcId) {
  if (S.event || Battle.active) return;
  S.event = null;
  Battle.start([npcId], {
    noKill: true,
    canFlee: true,
    onWin: function () {
      addFavor(npcId, 2);
      addLog('你与' + NPCS[npcId].name + '切磋获胜，好感 +2。');
    },
  });
}

function uiRecruit(npcId) {
  if (S.event || Battle.active) return;
  const msg = recruit(npcId);
  save();
  showResult(msg);
}

function uiJoinSect(sectId) {
  if (S.event || Battle.active) return;
  const msg = joinSect(sectId);
  save();
  showResult(msg);
}

function uiSectQuest() {
  if (S.event || Battle.active) return;
  const msg = sectQuest();
  if (msg) showResult(msg);
}

function uiSectTrain(idx) {
  if (S.event || Battle.active) return;
  const msg = sectTrain(idx);
  save();
  if (msg) { render(); uiToast(msg); }
}

function uiBuyLibrary(skillId) {
  if (S.event || Battle.active) return;
  const msg = buyLibrary(skillId);
  save();
  if (msg) showResult(msg);
}

function uiChallenge(sectId, masterId) {
  if (S.event || Battle.active) return;
  challengeMaster(sectId, masterId);
}

function uiChallengeBook(bookId) {
  if (S.event || Battle.active) return;
  challengeBook(bookId);
}

function uiAlloc(i, k) {
  allocPoint(S.party[i], k);
  save();
  render();
}

function uiSetRow(i) {
  const c = S.party[i];
  c.row = (c.row || 'front') === 'front' ? 'back' : 'front';
  save();
  render();
}

function uiEquip(itemId) {
  const c = S.party[S.sel] || S.party[0];
  const msg = equipItem(c, itemId);
  save();
  render();
  uiToast(msg);
}

function uiUnequip(slot) {
  const c = S.party[S.sel] || S.party[0];
  const msg = unequip(c, slot);
  save();
  render();
  uiToast(msg);
}

function uiUseItem(itemId) {
  const c = S.party[S.sel] || S.party[0];
  const it = ITEMS[itemId];
  const st = stats(c);
  if (it && it.heal && !it.mp && !it.cure && c.hp >= st.hpMax) {
    uiToast('气血已满，无需使用。');
    return;
  }
  const msg = useConsumable(c, itemId, false);
  save();
  render();
  uiToast(msg);
}

function uiSell(itemId) {
  const it = ITEMS[itemId];
  if (!it || itemCount(itemId) <= 0) return;
  const price = Math.floor((it.price || 10) / 2);
  takeItem(itemId, 1);
  S.silver += price;
  addLog('你出售了「' + it.name + '」，得 ' + price + ' 两。');
  if (typeof sfx === 'function') sfx('coin');
  save();
  render();
  uiToast('出售「' + it.name + '」，+' + price + ' 两');
}

function uiReadBook(itemId) {
  const c = S.party[S.sel] || S.party[0];
  const msg = readBook(c, itemId);
  save();
  render();
  uiToast(msg);
}

function uiReadPage(itemId) {
  const c = S.party[S.sel] || S.party[0];
  const msg = readPage(c, itemId);
  save();
  render();
  uiToast(msg);
}

function uiSetInner(i, skillId) {
  setInner(S.party[i], skillId);
  save();
  render();
}

function uiSetLight(i, skillId) {
  setLight(S.party[i], skillId);
  save();
  render();
}

function uiTrain(i, skillId) {
  const msg = trainSkill(S.party[i], skillId);
  save();
  render();
  uiToast(msg);
}

function uiForget(i, skillId) {
  const msg = forgetSkill(S.party[i], skillId);
  save();
  render();
  uiToast(msg);
}

function uiSave() {
  save();
  uiToast('已存档');
}

/* ================= 商店 ================= */
function uiOpenShop() {
  const loc = LOCATIONS[S.location];
  if (!loc.shop || !loc.shop.length) return;
  const list = loc.shop.map(function (id) {
    const it = ITEMS[id];
    return '<div class="shop-row">' +
      '<div class="shop-info"><b class="q-' + it.quality + '">' + esc(it.name) + '</b><small>' + esc(it.desc || '') + '</small></div>' +
      '<div class="shop-buy"><span class="price">' + it.price + ' 两</span>' +
      '<button class="btn sm" onclick="uiBuy(\'' + id + '\')">购买</button></div>' +
      '</div>';
  }).join('');
  openModal('<div class="modal-card shop">' +
    '<h2>' + esc(loc.name) + ' · 集市</h2>' +
    '<div class="shop-money">银两：<b>' + S.silver + '</b></div>' +
    '<div class="shop-list">' + list + '</div>' +
    '<button class="btn" onclick="closeModal()">离开</button>' +
    '</div>');
}

function uiBuy(id) {
  const it = ITEMS[id];
  if (!it) return;
  if (S.silver < it.price) { uiToast('银两不足！'); return; }
  S.silver -= it.price;
  giveItem(id, 1);
  addLog('你购买了「' + it.name + '」。');
  save();
  render();
  uiOpenShop();
  uiToast('购买成功：' + it.name);
}

/* ================= 标题 / 创建角色 ================= */
const C = { name: '', origin: 'wanderer', attr: { str: 5, agi: 5, con: 5, int: 5, luk: 5, cha: 5, ding: 5 }, points: 30, sect: null, difficulty: 'normal' };

function uiNewGame() {
  C.name = '';
  C.origin = 'wanderer';
  C.attr = { str: 5, agi: 5, con: 5, int: 5, luk: 5, cha: 5, ding: 5 };
  C.points = 30;
  C.sect = null;
  C.difficulty = 'normal';
  renderCreate();
  showScreen('screen-create');
}

function uiContinue() {
  if (!hasSave()) { uiToast('没有找到存档'); return; }
  if (load()) render();
}

function renderCreate() {
  const el = document.getElementById('screen-create');
  if (!el) return;
  const org = ORIGINS[C.origin];
  const sec = C.sect ? SECTS[C.sect] : null;

  const attrHtml = ATTR_KEYS.map(function (k) {
    const bonus = (org.bonus[k] || 0) + (sec ? (sec.bonus[k] || 0) : 0);
    return '<div class="cattr">' +
      '<span class="cattr-name">' + ATTR_NAMES[k] + '</span>' +
      '<button class="btn xs" onclick="createAttr(\'' + k + '\',-1)">−</button>' +
      '<b class="cattr-val">' + C.attr[k] + '</b>' +
      '<button class="btn xs" onclick="createAttr(\'' + k + '\',1)">+</button>' +
      '<span class="cattr-bonus">' + (bonus ? '+' + bonus : '') + '</span>' +
      '</div>';
  }).join('');

  const originHtml = Object.keys(ORIGINS).map(function (id) {
    const o = ORIGINS[id];
    const bonus = Object.keys(o.bonus).map(function (k) { return ATTR_NAMES[k] + '+' + o.bonus[k]; }).join(' ');
    return '<div class="origin-card' + (C.origin === id ? ' sel' : '') + '" onclick="createOrigin(\'' + id + '\')">' +
      '<div class="origin-name">' + esc(o.name) + '</div>' +
      '<div class="origin-bonus">' + bonus + ' · 银两 ' + o.silver + '</div>' +
      '<div class="origin-desc">' + esc(o.desc) + '</div>' +
      '</div>';
  }).join('');

  const sectHtml = '<div class="sect-card none' + (C.sect === null ? ' sel' : '') + '" onclick="createSect(null)">' +
    '<div class="sect-name">无门无派</div>' +
    '<div class="sect-bonus">江湖散人</div>' +
    '<div class="sect-desc">不受师门约束，可于江湖中择良师而拜。</div>' +
    '<div class="sect-skills">起始武学：罗汉拳、飞檐走壁</div>' +
    '</div>' +
    Object.keys(SECTS).map(function (id) {
      const s = SECTS[id];
      const bonus = Object.keys(s.bonus).map(function (k) { return ATTR_NAMES[k] + '+' + s.bonus[k]; }).join(' ');
      const skills = s.skills.map(function (x) { return SKILLS[x].name; }).join('、');
      return '<div class="sect-card' + (C.sect === id ? ' sel' : '') + '" onclick="createSect(\'' + id + '\')" style="--sc:' + s.color + '">' +
        '<div class="sect-name">' + esc(s.name) + '</div>' +
        '<div class="sect-bonus">' + bonus + '</div>' +
        '<div class="sect-desc">' + esc(s.desc) + '</div>' +
        '<div class="sect-skills">起始武学：' + esc(skills) + '</div>' +
        '</div>';
    }).join('');

  el.innerHTML = '<div class="create-wrap">' +
    '<h2>初 入 江 湖</h2>' +
    '<div class="create-row"><label>侠名</label>' +
    '<input id="c-name" maxlength="8" placeholder="请输入你的名字" value="' + esc(C.name) + '" oninput="createName(this.value)"></div>' +
    '<div class="create-block">' +
    '<div class="block-title">出身</div>' +
    '<div class="origin-grid">' + originHtml + '</div>' +
    '</div>' +
    '<div class="create-block">' +
    '<div class="block-title">属性分配 <span class="tag warn">剩余点数：' + C.points + '</span></div>' +
    '<div class="cattr-grid">' + attrHtml + '</div>' +
    '<div class="hint">基础各 5 点，共 30 点自由分配，单项上限 25。出身与门派另有加成（灰色数字）。</div>' +
    '</div>' +
    '<div class="create-block">' +
    '<div class="block-title">难度（当前周目 ' + (function () { try { return localStorage.getItem(NG_KEY) || '1'; } catch (e) { return '1'; } })() + '）</div>' +
    '<div class="diff-grid">' +
    Object.keys(DIFFICULTY).map(function (id) {
      const d = DIFFICULTY[id];
      return '<div class="diff-card' + (C.difficulty === id ? ' sel' : '') + '" onclick="createDifficulty(\'' + id + '\')">' +
        '<div class="diff-name">' + d.name + '</div>' +
        '<div class="diff-desc">' + d.desc + '</div>' +
        '</div>';
    }).join('') +
    '</div>' +
    '</div>' +
    '<div class="create-block">' +
    '<div class="block-title">选择门派</div>' +
    '<div class="sect-grid">' + sectHtml + '</div>' +
    '</div>' +
    '<div class="create-actions">' +
    '<button class="btn ghost" onclick="showScreen(\'screen-title\')">返回</button>' +
    '<button class="btn primary big" onclick="uiCreateStart()">踏入江湖</button>' +
    '</div>' +
    '</div>';
}

function createName(v) { C.name = v; }

function createOrigin(id) {
  C.origin = id;
  renderCreate();
}

function createAttr(k, d) {
  const v = C.attr[k];
  if (d > 0) {
    if (C.points <= 0 || v >= 25) return;
    C.attr[k]++; C.points--;
  } else {
    if (v <= 5) return;
    C.attr[k]--; C.points++;
  }
  renderCreate();
}

function createSect(id) {
  C.sect = id;
  renderCreate();
}

function createDifficulty(id) {
  C.difficulty = id;
  renderCreate();
}

function uiCreateStart() {
  const name = (C.name || '').trim();
  if (!name) { uiToast('请先输入侠名'); return; }
  if (C.points !== 0) { uiToast('还有 ' + C.points + ' 点属性未分配'); return; }
  newGame(name, C.origin, C.sect, C.attr, C.difficulty);
}

function uiRestart() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  S = null;
  closeModal();
  render();
}

/* ================= 初始化 ================= */
window.addEventListener('DOMContentLoaded', function () {
  const btn = document.getElementById('btn-continue');
  if (btn) btn.disabled = !hasSave();
  showScreen('screen-title');
});
