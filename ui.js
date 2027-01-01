'use strict'; // 启用严格模式，避免隐式全局变量等错误

/* ================= 工具 ================= */
function esc(s) { // HTML 转义，防止文本中的特殊字符破坏页面结构
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) { // 匹配 & < > " ' 五类字符
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; // 替换为对应 HTML 实体
  });
}

function pct(cur, max) { // 计算百分比（0~100 整数）
  if (!max) return 0; // 最大值为 0 或无效时返回 0
  return Math.max(0, Math.min(100, Math.round(cur / max * 100))); // 限制在 0~100 之间
}

function sectColor(sectId) { // 获取门派主题色
  if (sectId && SECTS[sectId]) return SECTS[sectId].color; // 有门派则返回其配置色
  return '#7a6a52'; // 无门派/散人返回默认棕色
}

function unitColor(u) { // 获取战斗单位名字印章颜色
  if (u.isPlayer) return sectColor(u.sect); // 我方按门派颜色
  if (u.id && ENEMIES[u.id]) return '#8f3423'; // 敌方统一暗红色
  return sectColor(u.sect); // 其他情况按门派/默认色
}

function locScene(loc) { // 根据地点地形返回场景样式类名
  const t = loc.terrain; // 地形中文（城/寺/山/顶/漠/岛/墓/崖）
  if (loc.sect) return 'sect'; // 门派地点显示门派大殿
  if (loc.id === 'yangzhou') return 'inn'; // 扬州显示客栈内景
  if (t === '城') return 'town'; // 城镇
  if (t === '寺' || t === '山' || t === '顶') return 'temple'; // 寺庙/山/顶
  if (t === '漠') return 'desert'; // 沙漠
  return 'road'; // 其他默认官道/野外
}

function speakerPortrait(sp) { // 根据说话人返回立绘样式后缀
  if (sp === '你') return 'hero'; // 主角立绘
  if (sp === '白发老者' || sp === '说书先生') return 'master'; // 长者立绘
  const names = Object.keys(ENEMIES).map(function (k) { return ENEMIES[k].name; }); // 所有敌人名字
  if (names.indexOf(sp) >= 0) return 'villain'; // 敌人/守关者立绘
  return 'wanderer'; // 江湖人士默认立绘
}

function jyxDate() { // 把游戏天数格式化为“第 X 年 Y 月 Z 日”
  const d = S.day - 1; // 第 1 天对应第 1 年 1 月 1 日，因此先减 1
  const y = Math.floor(d / 360) + 1; // 每年 360 天
  const m = Math.floor((d % 360) / 30) + 1; // 每月 30 天
  const day = (d % 30) + 1; // 当月第几天
  return '第 ' + y + ' 年 ' + m + ' 月 ' + day + ' 日'; // 返回格式化文本
}

function sealHtml(name, color, cls) { // 生成名字印章 HTML（取名字首字）
  const ch = String(name || '？').trim().charAt(0) || '？'; // 取首字符，空则用问号
  return '<span class="seal ' + (cls || '') + '" style="--sc:' + (color || '#7a6a52') + '">' + esc(ch) + '</span>'; // 返回印章节点
}

function showScreen(id) { // 切换显示指定屏幕（标题/创建/主界面）
  ['screen-title', 'screen-create', 'screen-main'].forEach(function (s) { // 遍历三个屏幕容器
    const el = document.getElementById(s); // 获取容器
    if (el) el.classList.toggle('hidden', s !== id); // 目标屏幕显示，其余隐藏
  });
}

function openModal(html) { // 打开通用弹窗
  const m = document.getElementById('modal'); // 弹窗容器
  if (!m) return; // 不存在返回
  m.innerHTML = html; // 写入内容
  m.classList.remove('hidden'); // 显示弹窗
}

function closeModal() { // 关闭通用弹窗
  const m = document.getElementById('modal'); // 弹窗容器
  if (!m) return; // 不存在返回
  m.classList.add('hidden'); // 隐藏弹窗
  m.innerHTML = ''; // 清空内容
}

function uiToast(text) { // 显示屏幕顶部临时提示（1.8 秒）
  let t = document.getElementById('toast'); // 复用提示节点
  if (!t) { // 不存在则创建
    t = document.createElement('div'); // 创建节点
    t.id = 'toast'; // 设置 id
    document.body.appendChild(t); // 挂到 body
  }
  t.textContent = text; // 设置提示文本
  t.classList.add('show'); // 显示
  clearTimeout(t._timer); // 清除上一次隐藏定时器
  t._timer = setTimeout(function () { t.classList.remove('show'); }, 1800); // 1.8 秒后自动隐藏
}

/* ================= 总渲染入口 ================= */
function render() { // 总刷新入口：根据当前状态渲染对应界面
  if (Battle.active) { // 战斗中：只刷新战斗浮层
    showScreen('screen-main'); // 保持主界面在底层
    renderBattle(); // 渲染战斗界面
    return; // 结束
  }
  const bel = document.getElementById('battle'); // 战斗浮层容器
  if (bel) bel.classList.add('hidden'); // 非战斗时隐藏战斗浮层
  if (!S) { // 没有存档/角色
    showScreen('screen-title'); // 显示标题页
    return; // 结束
  }
  showScreen('screen-main'); // 显示主界面
  renderHeader(); // 渲染顶栏
  renderNav(); // 渲染底部导航
  renderContent(); // 渲染内容区
  renderSidebar(); // 渲染侧栏
}

/* ================= 顶栏 ================= */
function renderHeader() { // 渲染顶部角色信息与状态栏
  const el = document.getElementById('header'); // 顶栏容器
  if (!el) return; // 不存在返回
  const p = S.party[0]; // 主角
  const st = stats(p); // 主角最终属性
  const expPct = Math.min(100, Math.round(p.exp / expNeed(p.level) * 100)); // 当前等级经验百分比
  const org = ORIGINS[p.origin]; // 主角出身定义
  el.innerHTML =
    '<div class="hdr-char">' + // 左侧：头像印章 + 名字/等级/经验条
      sealHtml(p.name, sectColor(p.sect), 'lg') + // 名字印章（大号）
      '<div class="hdr-who">' + // 角色文字信息区
        '<div class="hdr-name">' + esc(p.name) + '</div>' + // 角色名
        '<div class="hdr-sub">' + (p.sect ? SECTS[p.sect].name : '散人') + ' · Lv.' + p.level + (org ? ' · ' + org.name : '') + '</div>' + // 门派/等级/出身
        '<div class="bar exp"><i style="width:' + expPct + '%"></i></div>' + // 经验条
      '</div>' + // 角色信息区结束
    '</div>' + // 左侧结束
    '<div class="hdr-vitals">' + // 中间：气血/内力条
      '<div class="vital"><label>气血</label><div class="bar hp"><i style="width:' + pct(p.hp, st.hpMax) + '%"></i></div><em>' + p.hp + '/' + st.hpMax + '</em></div>' + // 气血条与数值
      '<div class="vital"><label>内力</label><div class="bar mp"><i style="width:' + pct(p.mp, st.mpMax) + '%"></i></div><em>' + p.mp + '/' + st.mpMax + '</em></div>' + // 内力条与数值
    '</div>' + // 中间结束
    '<div class="hdr-info">' + // 右侧：日期/地点/资源/按钮
      '<span class="hdr-chip">' + jyxDate() + '</span>' + // 游戏日期
      '<span class="hdr-chip">' + esc(LOCATIONS[S.location].name) + '</span>' + // 当前地点
      '<span class="hdr-chip gold">银两 ' + S.silver + '</span>' + // 银两
      '<span class="hdr-chip">声望 ' + S.reputation + '</span>' + // 声望
      '<span class="hdr-chip">天书 ' + S.books.length + '/' + BOOKS.length + '</span>' + // 天书进度
      '<span class="hdr-chip">' + (DIFFICULTY[S.difficulty] ? DIFFICULTY[S.difficulty].name : '进阶') + ' · ' + S.ng + ' 周目</span>' + // 难度与周目
      '<button class="btn xs" onclick="uiOpenSaves()">存档</button>' + // 手动存档按钮（打开存档槽位）
      '<button class="btn xs" onclick="toggleMute()">音效：' + (typeof isMuted === 'function' && isMuted() ? '关' : '开') + '</button>' + // 静音开关按钮
    '</div>'; // 顶栏结束
}

/* ================= 导航 ================= */
const TABS = [ // 底部导航标签配置：[标签 ID, 图标字, 中文名]
  ['jianghu', '江', '江湖'], // 江湖页：探索/门派/奇遇
  ['map', '图', '舆图'], // 大地图页：移动
  ['party', '队', '队伍'], // 队伍页：角色/属性/装备
  ['skills', '武', '武学'], // 武学页：修炼/切换
  ['bag', '囊', '背包'], // 背包页：物品使用/出售
  ['books', '书', '天书'], // 天书页：收集进度
  ['quest', '务', '任务'], // 任务页：主线/统计
];

function renderNav() { // 渲染底部导航栏
  const el = document.getElementById('nav'); // 导航容器
  if (!el) return; // 不存在返回
  el.innerHTML = TABS.map(function (t) { // 遍历标签配置
    return '<button class="nav-btn' + (S.tab === t[0] ? ' active' : '') + '" onclick="uiTab(\'' + t[0] + '\')">' + // 标签按钮（当前页高亮）
      '<span class="nav-ico">' + t[1] + '</span><span class="nav-label">' + t[2] + '</span></button>'; // 图标字与中文标签
  }).join(''); // 拼接所有标签
}

/* ================= 内容区 ================= */
function renderContent() { // 根据当前标签渲染中间内容区
  const el = document.getElementById('content'); // 内容容器
  if (!el) return; // 不存在返回
  let html = ''; // 内容 HTML
  if (S.tab === 'jianghu') html = tabJianghu(); // 江湖页
  else if (S.tab === 'map') html = tabMap(); // 舆图页
  else if (S.tab === 'party') html = tabParty(); // 队伍页
  else if (S.tab === 'skills') html = tabSkills(); // 武学页
  else if (S.tab === 'bag') html = tabBag(); // 背包页
  else if (S.tab === 'books') html = tabBooks(); // 天书页
  else if (S.tab === 'quest') html = tabQuest(); // 任务页
  el.innerHTML = html; // 写入内容
}

/* ================= 江湖 ================= */
function tabJianghu() { // 渲染江湖页（当前地点/事件/行动/门派/天书/人物）
  const loc = LOCATIONS[S.location]; // 当前地点定义
  const sec = loc.sect ? SECTS[loc.sect] : null; // 当前地点的门派（无则为 null）

  if (S.event) { // 有奇遇事件：只显示事件面板
    const ev = S.event;
    const hasPages = !!(ev.pages && ev.pages.length); // 是否为多段剧情对话
    const pi = ev.pi || 0; // 当前页码
    const cur = hasPages ? ev.pages[Math.min(pi, ev.pages.length - 1)] : null; // 当前对话页
    const sp = cur ? cur.speaker : (ev.speaker || (ev.id && EVENT_SPEAKERS[ev.id]) || '江湖传闻'); // 说话人
    const bodyText = cur ? cur.text : ev.text; // 当前正文
    let bodyHtml = ''; // 选项/继续按钮区
    if (hasPages && pi < ev.pages.length - 1) {
      bodyHtml = '<div class="choices"><button class="btn choice" onclick="uiDialogNext()">继续</button></div>';
    } else {
      const opts = ev.options.map(function (o, i) {
        return '<button class="btn choice" onclick="uiOption(' + i + ')">' + esc(o.label) + '</button>';
      }).join('');
      bodyHtml = '<div class="choices">' + opts + '</div>';
    }
    const pageInfo = hasPages ? '<div class="dialog-pages">' + (pi + 1) + ' / ' + ev.pages.length + '</div>' : '';
    return '<div class="scroll">' + // 滚动容器
      '<div class="scene-banner scene-' + locScene(loc) + '">' + // 场景横幅
      '<div class="scene-title">' + esc(loc.name) + '</div></div>' + // 地点名
      '<div class="dialog-box">' + // 对话框
      '<div class="dialog-portrait pt-' + speakerPortrait(sp) + '"></div>' + // 说话人立绘
      '<div class="dialog-main">' + // 对话框右侧主体
      '<div class="dialog-head">' + sealHtml(sp, '#9a3322', 'sm') + '<b>' + esc(sp) + '</b>' + pageInfo + '</div>' + // 说话人头像与名字
      '<div class="dialog-text">' + esc(bodyText) + '</div>' + // 对话正文
      bodyHtml +
      '</div></div></div>'; // 结束
  }

  let html = '<div class="scroll">'; // 页面滚动容器
  html += '<div class="scene-banner scene-' + locScene(loc) + '">' + // 场景横幅
    '<div class="scene-tags">' + // 地点标签组
    (sec ? '<span class="tag" style="border-color:' + sec.color + ';color:' + sec.color + '">' + sec.name + '</span>' : '') + // 门派标签
    (loc.inn ? '<span class="tag">客栈</span>' : '') + // 客栈标签
    ((loc.shop && loc.shop.length) ? '<span class="tag">集市</span>' : '') + // 集市标签
    '</div>' + // 标签组结束
    '<div class="scene-title">' + esc(loc.name) + '</div>' + // 地点名
    '</div>' + // 场景横幅结束
    '<p class="loc-desc">' + esc(loc.desc) + '</p>'; // 地点描述

  html += '<div class="actions">' + // 行动按钮组
    '<button class="btn primary" onclick="uiExplore()">探索四周<small>1天</small></button>' + // 探索
    (loc.inn ? '<button class="btn" onclick="uiRest()">客栈休息<small>10两·1天</small></button>' : '') + // 客栈休息（有客栈才显示）
    '<button class="btn" onclick="uiMeditate()">打坐调息<small>1天</small></button>' + // 打坐
    ((loc.shop && loc.shop.length) ? '<button class="btn" onclick="uiOpenShop()">逛商店</button>' : '') + // 逛商店（有商店才显示）
    '</div>'; // 行动按钮组结束

  if (!S.flags.guide_done) { // 新手引导卡片（可关闭）
    const steps = [
      ['探索四周 1 次，积累经验与银两', S.battleStats.fights > 0 || S.day > 2],
      ['前往门派山门「拜师入门」，学武学、做门派任务', !!S.sect],
      ['在「武学」页运转内功/轻功，闭关提升层数', S.party[0].skills.some(function (s) { return s.lv >= 2; })],
      ['挑战各地天书守关者，集齐十四天书', S.books.length > 0],
    ];
    html += '<div class="guide-card">' +
      '<div class="guide-head"><b>新手引导</b><button class="btn xs ghost" onclick="uiDismissGuide()">知道了</button></div>' +
      '<ul>' + steps.map(function (st) {
        return '<li class="' + (st[1] ? 'done' : '') + '">' + (st[1] ? '✓ ' : '○ ') + esc(st[0]) + '</li>';
      }).join('') + '</ul>' +
      '</div>';
  }

  if (loc.id === 'huashan' && !S.flags.hlq_done) { // 华山论剑连战入口
    const prog = (S.hlq || 0);
    const foes = HLQ_FOES.map(function (id) { return ENEMIES[id].name; }).join(' → ');
    html += '<div class="card"><div class="card-row"><span>华山论剑（三场连战）：<b>' + esc(foes) + '</b> <small>进度 ' + prog + '/3</small></span>' +
      '<button class="btn danger sm" onclick="uiHlq()">' + (prog > 0 && prog < 3 ? '继续挑战（第 ' + (prog + 1) + ' 场）' : '登台论剑') + '</button></div></div>';
  }

  if (sec) html += sectBlock(sec); // 有门派则渲染门派区块

  const bks = availableBooks(); // 当前地点可挑战的天书
  if (bks.length) html += booksBlock(bks); // 有可挑战天书则渲染天书区块

  if (loc.npcs && loc.npcs.length) { // 有 NPC 则渲染人物列表
    html += '<div class="sub-title">江湖人物</div>'; // 人物区块标题
    loc.npcs.forEach(function (id) { // 遍历该地点 NPC
      const n = NPCS[id]; // NPC 模板
      const favor = S.favor[id] || 0; // 当前好感度
      const recruited = !!S.recruited[id]; // 是否已入队
      const stars = '★'.repeat(Math.min(5, favor)) + '☆'.repeat(Math.max(0, 5 - Math.min(5, favor))); // 好感星级（5 星制）
      html += '<div class="npc-card">' + // NPC 卡片
        sealHtml(n.name, sectColor(n.sect), 'md') + // 名字印章
        '<div class="npc-info">' + // NPC 信息区
          '<div class="npc-name">' + esc(n.name) + // NPC 名字
            (n.title ? '<span class="npc-title">' + esc(n.title) + '</span>' : '') + // 称号
            '<span class="lv">Lv.' + n.level + '</span>' + // 等级
            (recruited ? '<span class="tag ok">已入队</span>' : '') + // 已入队标记
          '</div>' + // 名字行结束
          '<div class="npc-desc">' + esc(n.desc) + '</div>' + // 简介
          '<div class="npc-favor">好感 ' + stars + ' <em>' + favor + '/' + n.favorNeed + '</em></div>' + // 好感星级与数值
        '</div>' + // 信息区结束
        (recruited ? '' : '<div class="npc-actions">' + // 未入队时显示操作按钮
          '<button class="btn sm" onclick="uiTalk(\'' + id + '\')">交谈<small>1天</small></button>' + // 交谈（耗 1 天，好感 +1）
          '<button class="btn sm" onclick="uiGift(\'' + id + '\')">赠礼<small>烧鸡</small></button>' + // 赠礼（消耗礼物，好感 +2）
          '<button class="btn sm" onclick="uiSpar(\'' + id + '\')">切磋</button>' + // 切磋（胜利好感 +2）
          '<button class="btn sm primary" onclick="uiRecruit(\'' + id + '\')">邀请</button>' + // 邀请入队
        '</div>') + // 操作按钮结束
        '</div>'; // NPC 卡片结束
    });
  }

  html += '</div>'; // 滚动容器结束
  return html; // 返回页面 HTML
}

function sectBlock(sec) { // 渲染门派区块（拜师/门派任务/天赋/修炼/藏经阁/掌门）
  const p = S.party[0]; // 主角
  let html = '<div class="sub-title">' + sec.name + '</div><div class="card">'; // 门派标题与卡片容器

  if (!S.sect) { // 尚未拜师
    html += '<div class="card-row"><span>你尚未拜师，可在此拜入门下，得授本门武学。</span>' + // 提示文本
      '<button class="btn primary sm" onclick="uiJoinSect(\'' + sec.id + '\')">拜师入门</button></div>'; // 拜师按钮
  } else if (S.sect === sec.id) { // 已拜入本派
    html += '<div class="card-row"><span>师门：<b>' + sec.name + '</b> · 门派贡献 <b class="gold">' + S.contribution + '</b></span>' + // 师门与贡献
      '<button class="btn sm" onclick="uiSectQuest()">门派任务：' + esc(sec.quest.name) + '<small>' + sec.quest.days + '天</small></button></div>'; // 门派任务按钮
    const tal = SECT_TALENTS[sec.id]; // 门派天赋定义
    if (tal) { // 有天赋则显示
      html += '<div class="card-row"><span>门派天赋：<b>' + tal.name + '</b> <small>' + esc(tal.desc) + '</small></span></div>'; // 天赋说明行
    }
    const trains = SECT_TRAIN[sec.id] || []; // 门派每日修炼列表
    if (trains.length) { // 有修炼项
      html += '<div class="lib-title">门派修炼 · 每日一次（5 两 · 1 天）</div><div class="lib-list">'; // 修炼标题
      trains.forEach(function (t, ti) { // 遍历修炼项
        html += '<div class="lib-row">' + // 单行
          '<div class="lib-info"><b>' + esc(t.name) + '</b><small>' + esc(t.desc) + '</small></div>' + // 名称与说明
          '<button class="btn sm" onclick="uiSectTrain(' + ti + ')">修习</button></div>'; // 修习按钮
      });
      html += '</div>'; // 修炼列表结束
    }
    html += '<div class="lib-title">藏经阁 · 以门派贡献参研武学</div><div class="lib-list">'; // 藏经阁标题
    sec.library.forEach(function (item) { // 遍历藏经阁武学
      const sk = SKILLS[item.skill]; // 武学定义
      const known = hasSkill(p, item.skill); // 主角是否已学会
      let req = ''; // 属性要求文本
      if (item.attr) { // 有属性要求
        req = Object.keys(item.attr).map(function (k) { return ATTR_NAMES[k] + '≥' + item.attr[k]; }).join(' '); // 拼成“悟性≥18”形式
      }
      html += '<div class="lib-row">' + // 武学行
        '<div class="lib-info"><b>' + esc(sk.name) + '</b><span class="tag">' + sk.type + '</span>' + // 武学名与类型标签
          '<small>' + esc(sk.desc) + '</small>' + // 武学描述
          '<small class="lib-req">' + (req ? req + ' · ' : '') + '贡献 ' + item.cost + '</small></div>' + // 要求与贡献消耗
        '<div>' + (known ? '<span class="tag ok">已学会</span>' : // 已学会标记
          '<button class="btn sm" onclick="uiBuyLibrary(\'' + item.skill + '\')">参研</button>') + '</div>' + // 或参研按钮
        '</div>'; // 武学行结束
    });
    html += '</div>'; // 藏经阁列表结束
  } else { // 已拜其他门派
    html += '<div class="card-row"><span>你已投入' + SECTS[S.sect].name + '，与本派无缘。</span></div>'; // 提示
  }

  const m = ENEMIES[sec.master]; // 掌门敌人定义
  if (S.masters.indexOf(sec.id) < 0) { // 尚未击败本派掌门
    html += '<div class="card-row"><span>掌门：<b>' + esc(m.name) + '</b> <small>Lv.' + m.level + '</small></span>' + // 掌门信息
      '<button class="btn danger sm" onclick="uiChallenge(\'' + sec.id + '\',\'' + sec.master + '\')">挑战掌门</button></div>'; // 挑战按钮
  } else { // 已击败掌门
    html += '<div class="card-row"><span>掌门：<b>' + esc(m.name) + '</b></span><span class="tag ok">已击败</span></div>'; // 已击败标记
  }

  html += '</div>'; // 门派卡片结束
  return html; // 返回 HTML
}

function booksBlock(bks) { // 渲染可挑战天书区块
  let html = '<div class="sub-title">天书传闻</div>'; // 区块标题
  bks.forEach(function (b) { // 遍历可挑战天书
    const boss = ENEMIES[b.boss]; // 守关 BOSS 定义
    const can = S.party[0].level >= b.req; // 主角等级是否达标
    html += '<div class="book-card' + (can ? '' : ' locked') + '">' + // 天书卡片（等级不足加 locked）
      '<div class="book-seal">书</div>' + // 书字印章
      '<div class="book-info">' + // 信息区
        '<b>《' + esc(b.name) + '》</b>' + // 书名
        '<small>' + esc(b.desc) + '</small>' + // 简介
        '<small class="book-req">守关者：' + esc(boss.name) + ' Lv.' + boss.level + ' · 需等级 ' + b.req + '</small>' + // 守关者与等级要求
      '</div>' + // 信息区结束
      (can // 等级达标
        ? '<button class="btn danger sm" onclick="uiChallengeBook(\'' + b.id + '\')">挑战夺书</button>' // 挑战按钮
        : '<span class="tag">等级不足</span>') + // 等级不足标记
      '</div>'; // 卡片结束
  });
  return html; // 返回 HTML
}

/* ================= 舆图 ================= */
function tabMap() { // 渲染大地图（地点连线与可移动节点）
  const loc = LOCATIONS[S.location]; // 当前地点
  const W = 600, H = 380; // 地图逻辑坐标系宽高
  let lines = ''; // 连线 SVG 片段
  const drawn = {}; // 已绘制连线去重表
  Object.keys(LOCATIONS).forEach(function (id) { // 遍历所有地点
    const l = LOCATIONS[id]; // 起点地点
    l.links.forEach(function (tid) { // 遍历相邻地点
      const key = [id, tid].sort().join('|'); // 无向边去重键
      if (drawn[key]) return; // 已画过则跳过
      drawn[key] = true; // 标记已画
      const o = LOCATIONS[tid]; // 终点地点
      const active = (id === S.location || tid === S.location); // 是否与当前地点相连
      lines += '<line x1="' + l.x + '" y1="' + l.y + '" x2="' + o.x + '" y2="' + o.y + '" class="' + (active ? 'ml active' : 'ml') + '"/>'; // 绘制连线
    });
  });
  let nodes = ''; // 地点节点 HTML 片段
  Object.keys(LOCATIONS).forEach(function (id) { // 遍历所有地点生成节点
    const l = LOCATIONS[id]; // 地点定义
    const here = id === S.location; // 是否当前所在地
    const reach = loc.links.indexOf(id) >= 0; // 是否与当前地点相邻可前往
    const cls = 'mnode' + (here ? ' here' : '') + (reach ? ' reach' : ''); // 节点样式类
    nodes += '<button class="' + cls + '" style="left:' + (l.x / W * 100).toFixed(2) + '%;top:' + (l.y / H * 100).toFixed(2) + '%" ' + // 按坐标百分比定位
      'title="' + esc(l.name) + (reach ? '（前往：1 天）' : '') + '" ' + // 悬停提示
      (reach ? 'onclick="uiTravel(\'' + id + '\')"' : 'disabled') + '>' + // 可直达才可点击
      '<span class="mnode-dot"></span><span class="mnode-name">' + esc(l.name) + '</span></button>'; // 圆点与地点名
  });
  return '<div class="scroll map-scroll">' + // 滚动容器
    '<div class="map-wrap">' + // 地图包裹层
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="map-svg">' + lines + '</svg>' + // SVG 连线层
      nodes + // 地点节点层
    '</div>' + // 地图结束
    '<p class="map-hint">点击相邻地点前往（消耗 1 天）。当前所在：<b>' + esc(loc.name) + '</b></p>' + // 操作提示
    '</div>'; // 结束
}

/* ================= 队伍 ================= */
function tabParty() { // 渲染队伍页（队员卡片/羁绊/选中角色详情）
  let html = '<div class="scroll">'; // 滚动容器
  html += '<div class="sub-title">队伍（最多 ' + MAX_PARTY + ' 人 · 点击切换）</div><div class="party-grid">'; // 标题
  S.party.forEach(function (c, i) { // 遍历队伍成员
    const st = stats(c); // 成员属性
    html += '<div class="pcard' + (S.sel === i ? ' sel' : '') + '" onclick="uiSelect(' + i + ')">' + // 成员卡片（选中高亮）
      '<div class="pcard-head">' + sealHtml(c.name, sectColor(c.sect), 'sm') + // 名字印章
        '<div><div class="pcard-name">' + esc(c.name) + '<span class="lv">Lv.' + c.level + '</span></div>' + // 名字与等级
        '<div class="pcard-sub">' + (c.sect ? (SECTS[c.sect] ? SECTS[c.sect].name : c.title || '') : '散人') + '</div></div>' + // 门派/称号
      '</div>' + // 头部结束
      '<div class="bar hp"><i style="width:' + pct(c.hp, st.hpMax) + '%"></i></div>' + // 气血条
      '<div class="pcard-num">气血 ' + c.hp + '/' + st.hpMax + '</div>' + // 气血数值
      '<div class="bar mp"><i style="width:' + pct(c.mp, st.mpMax) + '%"></i></div>' + // 内力条
      '<div class="pcard-num">内力 ' + c.mp + '/' + st.mpMax + '</div>' + // 内力数值
      '<div class="pcard-row"><span class="row-tag ' + (c.row || 'front') + '">' + ((c.row || 'front') === 'front' ? '前排' : '后排') + '</span>' + // 站位标签
        '<button class="btn xs" onclick="event.stopPropagation();uiSetRow(' + i + ')">调整站位</button></div>' + // 调整站位按钮（阻止冒泡）
      '</div>'; // 卡片结束
  });
  html += '</div>'; // 队伍网格结束

  const bonds = activeBonds(); // 当前生效羁绊
  if (bonds.length) { // 有羁绊则展示
    html += '<div class="sub-title">队伍羁绊</div><div class="bond-list">'; // 羁绊标题
    bonds.forEach(function (b) { // 遍历羁绊
      html += '<div class="bond-chip"><b>' + esc(b.name) + '</b><span>' + esc(b.desc) + '</span></div>'; // 羁绊标签
    });
    html += '</div>'; // 列表结束
  }

  const c = S.party[S.sel] || S.party[0]; // 当前选中角色（默认主角）
  const st = stats(c); // 选中角色属性
  html += '<div class="sub-title">' + esc(c.name) + ' · ' + (c.sect ? (SECTS[c.sect] ? SECTS[c.sect].name : c.title || '') : '散人') + ' · Lv.' + c.level + '</div>'; // 详情标题
  html += '<div class="card">' + // 详情卡片
    '<div class="exp-line">经验 ' + c.exp + ' / ' + expNeed(c.level) + // 经验行
    (c.points > 0 ? ' <span class="tag warn">可分配属性点：' + c.points + '</span>' : '') + '</div>' + // 有未分配点数提示
    '<div class="attr-grid">' + // 属性点分配网格
    ATTR_KEYS.map(function (k) { // 遍历七项属性
      return '<div class="attr-item"><span>' + ATTR_NAMES[k] + '</span><b>' + c.attr[k] + '</b>' + // 属性名与数值
        (c.points > 0 ? '<button class="btn xs" onclick="uiAlloc(' + S.sel + ',\'' + k + '\')">+</button>' : '') + // 有剩余点数显示加号按钮
        '</div>';
    }).join('') +
    '</div>' + // 属性网格结束
    '<div class="stat-grid">' + // 战斗属性展示网格
    '<span>气血 <b>' + st.hpMax + '</b></span><span>内力 <b>' + st.mpMax + '</b></span>' + // 气血/内力上限
    '<span>外功加成 <b>' + st.atk + '</b></span><span>防御 <b>' + st.def + '</b></span>' + // 外功/防御
    '<span>速度 <b>' + st.spd + '</b></span><span>暴击 <b>' + st.crit + '%</b></span>' + // 速度/暴击
    '<span>闪避 <b>' + st.dodge + '%</b></span><span>内功值 <b>' + st.innerPower + '</b></span>' + // 闪避/内功值
    '<span>集气 <b>×' + st.qiRate + '</b></span>' + // 集气效率
    (st.talent ? '<span>门派天赋 <b>' + st.talent.name + '</b></span>' : '') + // 门派天赋（有则显示）
    '</div>' + // 属性网格结束
    '<div class="equip-row">' + // 兵器熟练度行
    PROF_KEYS.map(function (k) { // 遍历四类熟练度
      return '<div class="equip-item"><span>' + PROF_NAMES[k] + '：</span><b>' + (c.prof ? c.prof[k] || 0 : 0) + '</b></div>'; // 熟练度名称与数值
    }).join('') +
    '</div>' + // 熟练度行结束
    '<div class="equip-row">' + // 装备行
    ['weapon', 'armor', 'acc'].map(function (slot) { // 遍历三个装备槽
      const label = { weapon: '武器', armor: '防具', acc: '饰品' }[slot]; // 槽位中文名
      const id = c.equip[slot]; // 装备 ID
      return '<div class="equip-item"><span>' + label + '：</span>' + // 槽位名
        (id ? '<b class="q-' + ITEMS[id].quality + '">' + esc(ITEMS[id].name) + '</b> <button class="btn xs" onclick="uiUnequip(\'' + slot + '\')">卸下</button>' : '<span class="muted">无</span>') + // 已装备显示名称与卸下按钮，否则显示无
        '</div>';
    }).join('') +
    '</div>' + // 装备行结束
    '<div class="equip-row">' + // 内功/轻功行
    '<div class="equip-item"><span>内功：</span>' + (c.inner ? '<b>' + esc(SKILLS[c.inner].name) + '</b> <small>第 ' + skillLv(c, c.inner) + ' 层</small>' : '<span class="muted">无</span>') + '</div>' + // 当前运转内功
    '<div class="equip-item"><span>轻功：</span>' + (c.light ? '<b>' + esc(SKILLS[c.light].name) + '</b> <small>第 ' + skillLv(c, c.light) + ' 层</small>' : '<span class="muted">无</span>') + '</div>' + // 当前施展轻功
    '</div>' + // 内功/轻功行结束
    '</div></div>'; // 卡片与滚动容器结束
  return html; // 返回 HTML
}

/* ================= 武学 ================= */
function skillMeta(sk, lv) { // 生成武学效果说明文本
  const parts = []; // 说明片段列表
  const L = lv || 1; // 武学等级（默认 1）
  if (sk.type === '外功') { // 外功说明
    parts.push('威力 ' + Math.round(sk.power * (1 + 0.1 * (L - 1)))); // 按等级折算后的威力
    parts.push('内力 ' + (sk.mp || 0)); // 内力消耗
    parts.push(ATTR_NAMES[sk.attr || 'str'] + '×' + (sk.outCoef || 1)); // 主属性与系数
    parts.push('内功加成 ' + (sk.inCoef || 0.5)); // 内功加成系数
    if (sk.cd) parts.push('冷却 ' + sk.cd + ' 回合'); // 冷却回合
    if (sk.hits) parts.push(sk.hits + ' 段'); // 攻击段数
    if (sk.crit) parts.push('暴击 +' + sk.crit + '%'); // 附加暴击
    if (sk.effect && sk.effect.stun) parts.push('几率定身 ' + Math.round(sk.effect.stun * 100) + '%'); // 定身概率
    if (sk.effect && sk.effect.poison) parts.push('使敌中毒'); // 中毒
    if (sk.effect && sk.effect.defDown) parts.push('破防'); // 降防
    if (sk.effect && sk.effect.ignoreDef) parts.push('无视防御 ' + Math.round(sk.effect.ignoreDef * 100) + '%'); // 无视防御
  } else if (sk.type === '内功') { // 内功说明
    parts.push('内功值基数 ' + ((sk.innerBase || 10) + L * 6)); // 内功威力基数
    const p = sk.passive || {}; // 被动加成表
    const s = 1 + 0.15 * (L - 1); // 等级倍率：每层 +15%
    if (p.hpPct) parts.push('气血 +' + Math.round(p.hpPct * s) + '%'); // 气血百分比
    if (p.mpPct) parts.push('内力 +' + Math.round(p.mpPct * s) + '%'); // 内力百分比
    if (p.atkPct) parts.push('伤害 +' + Math.round(p.atkPct * s) + '%'); // 伤害百分比
    if (p.defPct) parts.push('防御 +' + Math.round(p.defPct * s) + '%'); // 防御百分比
    if (p.crit) parts.push('暴击 +' + Math.round(p.crit * s) + '%'); // 暴击加成
    if (p.regen) parts.push('每回合回血 ' + Math.round(p.regen * s)); // 回血
    if (p.drain) parts.push('吸血 ' + Math.round(p.drain * s * 100) + '%'); // 吸血
  } else if (sk.type === '轻功') { // 轻功说明
    const p = sk.passive || {}; // 被动加成表
    const s = 1 + 0.15 * (L - 1); // 等级倍率
    if (p.spd) parts.push('速度 +' + Math.round(p.spd * s)); // 速度加成
    if (p.dodge) parts.push('闪避 +' + Math.round(p.dodge * s)); // 闪避加成
  } else if (sk.type === '特技') { // 特技说明
    parts.push('内力 ' + (sk.mp || 0)); // 内力消耗
    if (sk.cd) parts.push('冷却 ' + sk.cd + ' 回合'); // 冷却
    if (sk.special === 'heal') parts.push('恢复 ' + Math.round((sk.heal || 0) * (1 + 0.1 * (L - 1)) * 100) + '% 气血'); // 治疗比例
    if (sk.special === 'buff') parts.push('攻防提升'); // 增益
    if (sk.special === 'aoe') parts.push('群体伤害'); // 群攻
    if (sk.special === 'debuff') parts.push('施加负面状态'); // 减益
  }
  return parts.join(' · '); // 用中点连接所有片段
}

function tabSkills() { // 渲染武学页（当前选中角色的武学列表）
  const c = S.party[S.sel] || S.party[0]; // 当前选中角色
  let html = '<div class="scroll">'; // 滚动容器
  html += '<div class="sub-title">' + esc(c.name) + ' 的武学 <span class="tag">栏位 ' + c.skills.length + '/' + MAX_SKILLS + '</span></div>'; // 标题与栏位计数
  c.skills.forEach(function (entry) { // 遍历角色武学
    const sk = SKILLS[entry.id]; // 武学定义
    if (!sk) return; // 无效武学跳过
    let acts = ''; // 操作按钮 HTML
    if (sk.type === '内功') { // 内功：可切换运转
      acts += c.inner === entry.id // 是否当前运转
        ? '<span class="tag ok">运转中</span>' // 运转中标记
        : '<button class="btn xs" onclick="uiSetInner(' + S.sel + ',\'' + entry.id + '\')">运转</button>'; // 运转按钮
    } else if (sk.type === '轻功') { // 轻功：可切换施展
      acts += c.light === entry.id // 是否当前施展
        ? '<span class="tag ok">施展中</span>' // 施展中标记
        : '<button class="btn xs" onclick="uiSetLight(' + S.sel + ',\'' + entry.id + '\')">施展</button>'; // 施展按钮
    }
    const cap = entry.cap || MAX_SKILL_LV; // 该武学等级上限（残章可提高）
    if (entry.lv < cap) { // 未满级可修炼
      acts += '<button class="btn xs" onclick="uiTrain(' + S.sel + ',\'' + entry.id + '\')">修炼<small>5两·1天</small></button>'; // 修炼按钮
    }
    if (c.skills.length > 1) { // 至少保留一门武学才可遗忘
      acts += '<button class="btn xs ghost" onclick="uiForget(' + S.sel + ',\'' + entry.id + '\')">遗忘</button>'; // 遗忘按钮
    }
    const need = skillNeed(entry.lv); // 升到下一层所需熟练度
    const ep = entry.lv >= cap ? 100 : pct(entry.exp, need); // 熟练度进度百分比
    html += '<div class="skill-row">' + // 武学卡片
      '<div class="skill-head">' + // 头部
        '<b>' + esc(sk.name) + '</b><span class="tag">' + sk.type + '</span>' + // 名称与类型
        '<span class="skill-lv">第 ' + entry.lv + ' / ' + cap + ' 层' + (entry.lv >= cap ? '（大成）' : '') + '</span>' + // 层数与大成标记
        '<div class="skill-acts">' + acts + '</div>' + // 操作按钮组
      '</div>' + // 头部结束
      '<div class="bar exp"><i style="width:' + ep + '%"></i></div>' + // 熟练度进度条
      '<div class="skill-desc">' + esc(sk.desc || '') + '</div>' + // 武学描述
      '<div class="skill-meta">' + esc(skillMeta(sk, entry.lv)) + '</div>' + // 数值说明
      '</div>'; // 卡片结束
  });
  html += '<p class="hint">武学通过战斗使用、打坐调息与闭关修炼提升层数（最高 ' + MAX_SKILL_LV + ' 层），层数越高威力越强。</p>'; // 底部提示
  html += '</div>'; // 滚动容器结束
  return html; // 返回 HTML
}

/* ================= 背包 ================= */
function tabBag() { // 渲染背包页（物品列表与操作）
  const ids = Object.keys(S.inventory).filter(function (id) { return S.inventory[id] > 0 && ITEMS[id]; }); // 有库存且存在的物品 ID
  const c = S.party[S.sel] || S.party[0]; // 当前操作对象（选中角色）
  let html = '<div class="scroll"><div class="sub-title">行囊 <span class="tag">操作对象：' + esc(c.name) + '</span></div>'; // 标题与操作对象
  if (!ids.length) { // 背包为空
    html += '<p class="muted">行囊空空如也。</p>'; // 空提示
  } else {
    const order = { weapon: 0, armor: 1, acc: 2, consumable: 3, book: 4 }; // 物品分类排序权重
    ids.sort(function (a, b) { return (order[ITEMS[a].type] || 9) - (order[ITEMS[b].type] || 9); }); // 按分类排序
    html += '<div class="card">'; // 物品卡片容器
    ids.forEach(function (id) { // 遍历物品
      const it = ITEMS[id]; // 物品定义
      let act = ''; // 操作按钮 HTML
      if (it.type === 'weapon' || it.type === 'armor' || it.type === 'acc') { // 装备类
        act = '<button class="btn sm" onclick="uiEquip(\'' + id + '\')">装备</button>'; // 装备按钮
      } else if (it.type === 'consumable') { // 消耗品
        act = '<button class="btn sm" onclick="uiUseItem(\'' + id + '\')">使用</button>'; // 使用按钮
      } else if (it.type === 'book') { // 秘籍
        act = '<button class="btn sm" onclick="uiReadBook(\'' + id + '\')">研读</button>'; // 研读按钮
      } else if (it.type === 'page') { // 残章
        act = '<button class="btn sm" onclick="uiReadPage(\'' + id + '\')">参悟</button>'; // 参悟按钮
      }
      act += '<button class="btn sm ghost" onclick="uiSell(\'' + id + '\')">出售<small>' + Math.floor((it.price || 10) / 2) + '两</small></button>'; // 出售按钮（半价）
      html += '<div class="item-row">' + // 物品行
        '<div class="item-info"><b class="q-' + it.quality + '">' + esc(it.name) + '</b>' + // 名称（按品质着色）
        '<span class="item-count">×' + S.inventory[id] + '</span>' + // 数量
        '<div class="item-desc">' + esc(it.desc || '') + '</div></div>' + // 描述
        '<div class="item-actions">' + act + '</div>' + // 操作按钮
        '</div>'; // 物品行结束
    });
    html += '</div>'; // 物品卡片结束
  }
  html += '</div>'; // 滚动容器结束
  return html; // 返回 HTML
}

/* ================= 天书 ================= */
function tabBooks() { // 渲染天书收集页
  const owned = S.books.length; // 已获得天书数
  let html = '<div class="scroll">' + // 滚动容器
    '<div class="sub-title">十四天书 <span class="tag">' + owned + '/' + BOOKS.length + '</span></div>' + // 标题与进度
    '<p class="hint">“飞雪连天射白鹿，笑书神侠倚碧鸳”——集齐十四部天书，即可号令天下武林。</p>' + // 提示语
    '<div class="book-grid">'; // 天书网格
  BOOKS.forEach(function (b) { // 遍历十四天书
    const got = S.books.indexOf(b.id) >= 0; // 是否已获得
    const loc = LOCATIONS[b.loc]; // 所在地点
    const can = S.party[0].level >= b.req; // 等级是否达标
    const cls = 'book-tile' + (got ? ' got' : (can ? ' ready' : ' locked')); // 卡片状态类：已得/可挑战/锁定
    html += '<div class="' + cls + '">' + // 天书格子
      '<div class="bt-seal">' + (got ? '得' : '书') + '</div>' + // 印章字
      '<div class="bt-name">' + esc(b.name) + '</div>' + // 书名
      '<div class="bt-loc">' + esc(loc.name) + '</div>' + // 地点
      '<div class="bt-state">' + (got ? '已得' : (can ? '可挑战' : '需 ' + b.req + ' 级')) + '</div>' + // 状态文字
      '</div>'; // 格子结束
  });
  html += '</div></div>'; // 网格与滚动容器结束
  return html; // 返回 HTML
}

/* ================= 任务 ================= */
function tabQuest() { // 渲染任务/统计页
  const p = S.party[0]; // 主角
  let html = '<div class="scroll">'; // 滚动容器
  html += '<div class="sub-title">主线 · 集齐十四天书</div>' + // 主线标题
    '<div class="card">' + // 主线卡片
    '<div class="progress-row"><span>天书进度</span><div class="bar gold"><i style="width:' + pct(S.books.length, BOOKS.length) + '%"></i></div><em>' + S.books.length + '/' + BOOKS.length + '</em></div>' + // 天书进度条
    '<p class="hint">每部天书由一位江湖高手看守，需达到对应等级方可挑战。前往对应地点，在「江湖」页挑战守关者即可夺得天书。</p>' + // 玩法说明
    '</div>'; // 主线卡片结束

  html += '<div class="sub-title">江湖历练</div><div class="card">' + // 历练统计标题与卡片
    '<div class="stat-list">' + // 统计列表
    '<span>战斗次数 <b>' + S.battleStats.fights + '</b></span>' + // 战斗次数
    '<span>胜场 <b>' + S.battleStats.wins + '</b></span>' + // 胜场数
    '<span>声望 <b>' + S.reputation + '</b></span>' + // 声望
    '<span>师门 <b>' + (S.sect ? SECTS[S.sect].name : '无门无派') + '</b></span>' + // 门派
    '<span>门派贡献 <b>' + S.contribution + '</b></span>' + // 门派贡献
    '<span>击败掌门 <b>' + S.masters.length + '/8</b></span>' + // 击败掌门数
    '<span>队伍人数 <b>' + S.party.length + '/' + MAX_PARTY + '</b></span>' + // 队伍人数
    '</div></div>'; // 统计卡片结束

  html += '<div class="sub-title">已得天书</div><div class="card">'; // 已得天书标题与卡片
  if (!S.books.length) { // 尚未获得天书
    html += '<p class="muted">尚未夺得任何天书。</p>'; // 空提示
  } else {
    html += '<div class="got-list">' + S.books.map(function (id) { // 遍历已得天书
      const b = BOOKS.find(function (x) { return x.id === id; }); // 查找天书定义
      return '<span class="got-chip">《' + esc(b.name) + '》</span>'; // 天书标签
    }).join('') + '</div>'; // 拼接标签
  }
  html += '</div></div>'; // 卡片与滚动容器结束
  return html; // 返回 HTML
}

/* ================= 侧栏 ================= */
function renderSidebar() { // 渲染右侧栏（队伍概览 + 江湖见闻日志）
  const el = document.getElementById('sidebar'); // 侧栏容器
  if (!el) return; // 不存在返回
  let party = ''; // 队伍概览 HTML
  S.party.forEach(function (c, i) { // 遍历队伍成员
    const st = stats(c); // 成员属性
    party += '<div class="side-char' + (S.sel === i ? ' sel' : '') + '" onclick="uiSelect(' + i + ')">' + // 成员条目（选中高亮）
      sealHtml(c.name, sectColor(c.sect), 'sm') + // 名字印章
      '<div class="sc-body">' + // 信息区
        '<div class="sc-top"><b>' + esc(c.name) + '</b><span>Lv.' + c.level + '</span></div>' + // 名字与等级
        '<div class="bar hp"><i style="width:' + pct(c.hp, st.hpMax) + '%"></i></div>' + // 气血条
        '<div class="bar mp"><i style="width:' + pct(c.mp, st.mpMax) + '%"></i></div>' + // 内力条
      '</div>' + // 信息区结束
      '</div>'; // 成员条目结束
  });
  const logs = S.log.slice(0, 50).map(function (l) { // 取最近 50 条江湖日志
    return '<div class="log-line">' + esc(l) + '</div>'; // 生成日志行
  }).join('');
  el.innerHTML = '<div class="side-block"><div class="side-title">队伍</div>' + party + '</div>' + // 队伍区块
    '<div class="side-block"><div class="side-title">江湖见闻</div><div class="log-list">' + logs + '</div></div>'; // 日志区块
}

/* ================= 交互动作 ================= */
function uiTab(t) { // 切换底部标签页
  if (Battle.active) return; // 战斗中禁止切换
  S.tab = t; // 记录当前标签
  render(); // 刷新界面
}

function uiTravel(locId) { // 点击地图节点移动
  travel(locId); // 执行移动逻辑
  render(); // 刷新界面
}

function uiExplore() { explore(); } // 探索按钮：调用探索逻辑
function uiRest() { restAtInn(); } // 客栈休息按钮
function uiMeditate() { meditate(); } // 打坐按钮
function uiOption(i) { chooseOption(i); } // 事件选项按钮

function uiSelect(i) { // 选择队伍成员作为当前操作对象
  S.sel = i; // 记录选中索引
  save(); // 存档
  render(); // 刷新界面
}

function uiTalk(npcId) { // 与 NPC 交谈：耗 1 天，好感 +1
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  advanceDay(1); // 消耗 1 天
  addFavor(npcId, 1); // 好感 +1
  addLog('你与' + NPCS[npcId].name + '相谈甚欢。'); // 写入日志
  save(); // 存档
  showResult('你与' + NPCS[npcId].name + '促膝长谈，相谈甚欢，好感 +1（当前 ' + (S.favor[npcId] || 0) + '）。'); // 显示结果
}

function uiGift(npcId) { // 向 NPC 赠礼：消耗礼物，好感 +2
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const gifts = ['jiuhulu', 'shaoya', 'dahuan']; // 可作为礼物的物品优先级
  let used = null; // 实际消耗的礼物
  for (let i = 0; i < gifts.length; i++) { // 按优先级查找第一个有库存的礼物
    if (itemCount(gifts[i]) > 0) { used = gifts[i]; break; } // 找到即停止
  }
  if (!used) { // 没有合适礼物
    showResult('你身上没有合适的礼物（酒葫芦、烧鸡、大还丹）。'); // 提示
    return; // 结束
  }
  takeItem(used, 1); // 消耗 1 个礼物
  addFavor(npcId, 2); // 好感 +2
  advanceDay(1); // 消耗 1 天
  addLog('你送给' + NPCS[npcId].name + '一份「' + ITEMS[used].name + '」。'); // 写入日志
  save(); // 存档
  showResult('你送上「' + ITEMS[used].name + '」，' + NPCS[npcId].name + '欣然收下，好感 +2（当前 ' + (S.favor[npcId] || 0) + '）。'); // 显示结果
}

function uiSpar(npcId) { // 与 NPC 切磋：胜利好感 +2
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  S.event = null; // 清空事件
  Battle.start([npcId], { // 开始切磋战斗
    noKill: true, // 不按击杀结算
    canFlee: true, // 允许逃跑
    onWin: function () { // 胜利回调
      addFavor(npcId, 2); // 好感 +2
      addLog('你与' + NPCS[npcId].name + '切磋获胜，好感 +2。'); // 写入日志
    },
  });
}

function uiRecruit(npcId) { // 邀请 NPC 入队
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const msg = recruit(npcId); // 执行招募
  save(); // 存档
  showResult(msg); // 显示结果
}

function uiJoinSect(sectId) { // 拜师入门
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const msg = joinSect(sectId); // 执行拜师
  save(); // 存档
  showResult(msg); // 显示结果
}

function uiSectQuest() { // 接取门派任务
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const msg = sectQuest(); // 执行门派任务逻辑
  if (msg) showResult(msg); // 有提示文本则显示
}

function uiSectTrain(idx) { // 门派每日修炼
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const msg = sectTrain(idx); // 执行修炼
  save(); // 存档
  if (msg) { render(); uiToast(msg); } // 有提示则刷新并弹提示
}

function uiBuyLibrary(skillId) { // 藏经阁兑换武学
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const msg = buyLibrary(skillId); // 执行兑换
  save(); // 存档
  if (msg) showResult(msg); // 有提示文本则显示
}

function uiChallenge(sectId, masterId) { // 挑战掌门
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  challengeMaster(sectId, masterId); // 执行挑战
}

function uiDialogNext() { // 推进剧情对话下一页
  if (!S.event || !S.event.pages) return;
  S.event.pi = (S.event.pi || 0) + 1;
  save();
  render();
}

function uiChallengeBook(bookId) { // 挑战天书守护者
  if (S.event || Battle.active) return; // 有事件或战斗中禁止
  const story = (typeof BOOK_STORY !== 'undefined' && BOOK_STORY[bookId]) || null;
  if (story && story.length) { // 先播剧情对话，再给出挑战/离开选项
    const b = BOOKS.find(function (x) { return x.id === bookId; });
    const boss = ENEMIES[b.boss];
    const pages = story.slice();
    pages.push({ speaker: '你', text: '《' + b.name + '》就在眼前。是否立刻出手，挑战 ' + boss.name + '？' });
    S.event = {
      id: 'story_' + bookId,
      pages: pages,
      pi: 0,
      options: [
        { label: '挑战 ' + boss.name + '（Lv.' + boss.level + '）', act: function () { S.event = null; challengeBook(bookId); return null; } },
        { label: '先作准备（离开）', act: function () { return '你按捺住心动，决定再作准备。'; } },
      ],
    };
    save();
    render();
    return;
  }
  challengeBook(bookId); // 无剧情则直接执行挑战
}

function uiAlloc(i, k) { // 给队伍第 i 名角色分配 1 点属性 k
  allocPoint(S.party[i], k); // 执行加点
  save(); // 存档
  render(); // 刷新界面
}

function uiSetRow(i) { // 切换第 i 名角色站位（前排/后排）
  const c = S.party[i]; // 角色
  c.row = (c.row || 'front') === 'front' ? 'back' : 'front'; // 前后排互换
  save(); // 存档
  render(); // 刷新界面
}

function uiEquip(itemId) { // 为当前选中角色装备物品
  const c = S.party[S.sel] || S.party[0]; // 操作对象
  const msg = equipItem(c, itemId); // 执行装备
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiUnequip(slot) { // 卸下当前选中角色某槽位装备
  const c = S.party[S.sel] || S.party[0]; // 操作对象
  const msg = unequip(c, slot); // 执行卸下
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiUseItem(itemId) { // 对当前选中角色使用消耗品
  const c = S.party[S.sel] || S.party[0]; // 操作对象
  const it = ITEMS[itemId]; // 物品定义
  const st = stats(c); // 角色属性上限
  if (it && it.heal && !it.mp && !it.cure && c.hp >= st.hpMax) { // 纯回血药且气血已满
    uiToast('气血已满，无需使用。'); // 提示无需使用
    return; // 结束
  }
  const msg = useConsumable(c, itemId, false); // 使用物品
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiSell(itemId) { // 出售 1 件背包物品（半价）
  const it = ITEMS[itemId]; // 物品定义
  if (!it || itemCount(itemId) <= 0) return; // 不存在或没库存返回
  const price = Math.floor((it.price || 10) / 2); // 回收价：售价的一半
  takeItem(itemId, 1); // 扣除 1 件
  S.silver += price; // 获得银两
  addLog('你出售了「' + it.name + '」，得 ' + price + ' 两。'); // 写入日志
  if (typeof sfx === 'function') sfx('coin'); // 金币音效
  save(); // 存档
  render(); // 刷新界面
  uiToast('出售「' + it.name + '」，+' + price + ' 两'); // 弹出提示
}

function uiReadBook(itemId) { // 研读秘籍
  const c = S.party[S.sel] || S.party[0]; // 操作对象
  const msg = readBook(c, itemId); // 执行研读
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiReadPage(itemId) { // 参悟残章
  const c = S.party[S.sel] || S.party[0]; // 操作对象
  const msg = readPage(c, itemId); // 执行参悟
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiSetInner(i, skillId) { // 切换第 i 名角色的运转内功
  setInner(S.party[i], skillId); // 执行切换
  save(); // 存档
  render(); // 刷新界面
}

function uiSetLight(i, skillId) { // 切换第 i 名角色的施展轻功
  setLight(S.party[i], skillId); // 执行切换
  save(); // 存档
  render(); // 刷新界面
}

function uiTrain(i, skillId) { // 闭关修炼第 i 名角色的某门武学
  const msg = trainSkill(S.party[i], skillId); // 执行修炼
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiForget(i, skillId) { // 遗忘第 i 名角色的某门武学
  const msg = forgetSkill(S.party[i], skillId); // 执行遗忘
  save(); // 存档
  render(); // 刷新界面
  uiToast(msg); // 弹出提示
}

function uiSave() { // 手动存档
  save(); // 存档
  uiToast('已存档'); // 提示
}

function uiDismissGuide() { // 关闭新手引导
  S.flags.guide_done = true;
  save();
  render();
}

function uiHlq() { // 华山论剑连战入口
  if (S.event || Battle.active) return;
  startHlq();
}

/* ================= 存档槽位 ================= */
const SLOT_KEY = 'jyx_slot_';

function slotMeta(i) { // 读取某槽位摘要
  try {
    const raw = localStorage.getItem(SLOT_KEY + i);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return obj.meta || null;
  } catch (e) { return null; }
}

function uiOpenSaves() { // 打开存档槽位面板
  let rows = '';
  for (let i = 1; i <= 3; i++) {
    const m = slotMeta(i);
    const info = m
      ? (m.name + ' · ' + (m.sect || '散人') + ' · Lv.' + m.level + ' · 第 ' + m.day + ' 天 · 天书 ' + m.books + '/' + BOOKS.length)
      : '（空）';
    rows += '<div class="slot-row"><div class="slot-info"><b>存档 ' + i + '</b><small>' + esc(info) + '</small></div>' +
      '<div class="slot-acts"><button class="btn sm" onclick="uiSaveSlot(' + i + ')">保存</button>' +
      (m ? '<button class="btn sm" onclick="uiLoadSlot(' + i + ')">读取</button><button class="btn sm ghost" onclick="uiDelSlot(' + i + ')">删除</button>' : '') +
      '</div></div>';
  }
  openModal('<div class="modal-card saves"><h2>存 档</h2>' +
    '<div class="slot-row"><div class="slot-info"><b>自动存档</b><small>每次操作自动保存</small></div>' +
    '<div class="slot-acts"><button class="btn sm" onclick="uiLoadAuto()">读取</button></div></div>' +
    rows + '<button class="btn" onclick="closeModal()">关闭</button></div>');
}

function uiSaveSlot(i) { // 保存到指定槽位
  try {
    const data = JSON.parse(JSON.stringify(S));
    data.event = null;
    localStorage.setItem(SLOT_KEY + i, JSON.stringify({
      meta: { name: S.name, sect: S.sect ? SECTS[S.sect].name : '散人', level: S.party[0].level, day: S.day, books: S.books.length },
      data: data,
    }));
    save();
    uiToast('已保存到存档 ' + i);
    uiOpenSaves();
  } catch (e) { uiToast('保存失败'); }
}

function uiLoadSlot(i) { // 读取指定槽位
  try {
    const raw = localStorage.getItem(SLOT_KEY + i);
    if (!raw) return;
    S = JSON.parse(raw).data;
    S.event = null;
    if (!S.books) S.books = [];
    if (!S.masters) S.masters = [];
    if (typeof S.contribution !== 'number') S.contribution = 0;
    if (!S.battleStats) S.battleStats = { fights: 0, wins: 0 };
    if (typeof S.sel !== 'number') S.sel = 0;
    save();
    closeModal();
    render();
    uiToast('已读取存档 ' + i);
  } catch (e) { uiToast('读取失败'); }
}

function uiDelSlot(i) { // 删除指定槽位
  try { localStorage.removeItem(SLOT_KEY + i); } catch (e) { /* ignore */ }
  uiOpenSaves();
}

function uiLoadAuto() { // 读取自动存档
  if (load()) { closeModal(); render(); uiToast('已读取自动存档'); } else uiToast('没有自动存档');
}

/* ================= 商店 ================= */
function uiOpenShop() { // 打开当前地点的集市弹窗
  const loc = LOCATIONS[S.location]; // 当前地点
  if (!loc.shop || !loc.shop.length) return; // 没有商店返回
  const list = loc.shop.map(function (id) { // 生成商品列表
    const it = ITEMS[id]; // 物品定义
    return '<div class="shop-row">' + // 商品行
      '<div class="shop-info"><b class="q-' + it.quality + '">' + esc(it.name) + '</b><small>' + esc(it.desc || '') + '</small></div>' + // 名称与描述
      '<div class="shop-buy"><span class="price">' + it.price + ' 两</span>' + // 价格
      '<button class="btn sm" onclick="uiBuy(\'' + id + '\')">购买</button></div>' + // 购买按钮
      '</div>'; // 商品行结束
  }).join('');
  openModal('<div class="modal-card shop">' + // 商店弹窗
    '<h2>' + esc(loc.name) + ' · 集市</h2>' + // 标题
    '<div class="shop-money">银两：<b>' + S.silver + '</b></div>' + // 当前银两
    '<div class="shop-list">' + list + '</div>' + // 商品列表
    '<button class="btn" onclick="closeModal()">离开</button>' + // 关闭按钮
    '</div>');
}

function uiBuy(id) { // 购买商品
  const it = ITEMS[id]; // 物品定义
  if (!it) return; // 不存在返回
  if (S.silver < it.price) { uiToast('银两不足！'); return; } // 银两不足提示
  S.silver -= it.price; // 扣除银两
  giveItem(id, 1); // 发放物品
  addLog('你购买了「' + it.name + '」。'); // 写入日志
  save(); // 存档
  render(); // 刷新界面
  uiOpenShop(); // 刷新商店弹窗（更新银两）
  uiToast('购买成功：' + it.name); // 弹出提示
}

/* ================= 标题 / 创建角色 ================= */
const C = { name: '', origin: 'wanderer', attr: { str: 5, agi: 5, con: 5, int: 5, luk: 5, cha: 5, ding: 5 }, points: 30, sect: null, difficulty: 'normal' }; // 创建角色界面临时状态

function uiNewGame() { // 进入新游戏创建角色界面
  C.name = ''; // 清空名字
  C.origin = 'wanderer'; // 默认出身浪子
  C.attr = { str: 5, agi: 5, con: 5, int: 5, luk: 5, cha: 5, ding: 5 }; // 各属性初始 5 点
  C.points = 30; // 可自由分配 30 点
  C.sect = null; // 默认无门派
  C.difficulty = 'normal'; // 默认进阶难度
  renderCreate(); // 渲染创建界面
  showScreen('screen-create'); // 切换到创建界面
}

function uiContinue() { // 继续存档
  if (!hasSave()) { uiToast('没有找到存档'); return; } // 无存档提示
  if (load()) render(); // 读档成功后刷新界面
}

function renderCreate() { // 渲染创建角色界面
  const el = document.getElementById('screen-create'); // 容器
  if (!el) return; // 不存在返回
  const org = ORIGINS[C.origin]; // 当前选中出身
  const sec = C.sect ? SECTS[C.sect] : null; // 当前选中门派（可为空）

  const attrHtml = ATTR_KEYS.map(function (k) { // 生成属性分配控件
    const bonus = (org.bonus[k] || 0) + (sec ? (sec.bonus[k] || 0) : 0); // 出身+门派附加加成
    return '<div class="cattr">' + // 属性项
      '<span class="cattr-name">' + ATTR_NAMES[k] + '</span>' + // 属性名
      '<button class="btn xs" onclick="createAttr(\'' + k + '\',-1)">−</button>' + // 减点按钮
      '<b class="cattr-val">' + C.attr[k] + '</b>' + // 当前分配值
      '<button class="btn xs" onclick="createAttr(\'' + k + '\',1)">+</button>' + // 加点按钮
      '<span class="cattr-bonus">' + (bonus ? '+' + bonus : '') + '</span>' + // 附加加成显示
      '</div>'; // 属性项结束
  }).join('');

  const originHtml = Object.keys(ORIGINS).map(function (id) { // 生成出身选择卡片
    const o = ORIGINS[id]; // 出身定义
    const bonus = Object.keys(o.bonus).map(function (k) { return ATTR_NAMES[k] + '+' + o.bonus[k]; }).join(' '); // 加成文本
    return '<div class="origin-card' + (C.origin === id ? ' sel' : '') + '" onclick="createOrigin(\'' + id + '\')">' + // 出身卡片（选中高亮）
      '<div class="origin-name">' + esc(o.name) + '</div>' + // 出身名
      '<div class="origin-bonus">' + bonus + ' · 银两 ' + o.silver + '</div>' + // 加成与初始银两
      '<div class="origin-desc">' + esc(o.desc) + '</div>' + // 描述
      '</div>'; // 卡片结束
  }).join('');

  const sectHtml = '<div class="sect-card none' + (C.sect === null ? ' sel' : '') + '" onclick="createSect(null)">' + // 无门无派选项
    '<div class="sect-name">无门无派</div>' + // 名称
    '<div class="sect-bonus">江湖散人</div>' + // 定位
    '<div class="sect-desc">不受师门约束，可于江湖中择良师而拜。</div>' + // 描述
    '<div class="sect-skills">起始武学：罗汉拳、飞檐走壁</div>' + // 起始武学
    '</div>' +
    Object.keys(SECTS).map(function (id) { // 生成八大门派卡片
      const s = SECTS[id]; // 门派定义
      const bonus = Object.keys(s.bonus).map(function (k) { return ATTR_NAMES[k] + '+' + s.bonus[k]; }).join(' '); // 加成文本
      const skills = s.skills.map(function (x) { return SKILLS[x].name; }).join('、'); // 起始武学名
      return '<div class="sect-card' + (C.sect === id ? ' sel' : '') + '" onclick="createSect(\'' + id + '\')" style="--sc:' + s.color + '">' + // 门派卡片
        '<div class="sect-name">' + esc(s.name) + '</div>' + // 门派名
        '<div class="sect-bonus">' + bonus + '</div>' + // 属性加成
        '<div class="sect-desc">' + esc(s.desc) + '</div>' + // 描述
        '<div class="sect-skills">起始武学：' + esc(skills) + '</div>' + // 起始武学
        '</div>'; // 卡片结束
    }).join('');

  el.innerHTML = '<div class="create-wrap">' + // 创建界面包裹层
    '<h2>初 入 江 湖</h2>' + // 标题
    '<div class="create-row"><label>侠名</label>' + // 名字输入行
    '<input id="c-name" maxlength="8" placeholder="请输入你的名字" value="' + esc(C.name) + '" oninput="createName(this.value)"></div>' + // 输入框（最多 8 字）
    '<div class="create-block">' + // 出身区块
    '<div class="block-title">出身</div>' + // 区块标题
    '<div class="origin-grid">' + originHtml + '</div>' + // 出身卡片网格
    '</div>' + // 出身区块结束
    '<div class="create-block">' + // 属性分配区块
    '<div class="block-title">属性分配 <span class="tag warn">剩余点数：' + C.points + '</span></div>' + // 标题与剩余点数
    '<div class="cattr-grid">' + attrHtml + '</div>' + // 属性控件网格
    '<div class="hint">基础各 5 点，共 30 点自由分配，单项上限 25。出身与门派另有加成（灰色数字）。</div>' + // 说明
    '</div>' + // 属性区块结束
    '<div class="create-block">' + // 难度区块
    '<div class="block-title">难度（当前周目 ' + (function () { try { return localStorage.getItem(NG_KEY) || '1'; } catch (e) { return '1'; } })() + '）</div>' + // 标题与周目数
    '<div class="diff-grid">' + // 难度卡片网格
    Object.keys(DIFFICULTY).map(function (id) { // 遍历难度
      const d = DIFFICULTY[id]; // 难度定义
      return '<div class="diff-card' + (C.difficulty === id ? ' sel' : '') + '" onclick="createDifficulty(\'' + id + '\')">' + // 难度卡片
        '<div class="diff-name">' + d.name + '</div>' + // 难度名
        '<div class="diff-desc">' + d.desc + '</div>' + // 描述
        '</div>'; // 卡片结束
    }).join('') +
    '</div>' + // 难度网格结束
    '</div>' + // 难度区块结束
    '<div class="create-block">' + // 门派区块
    '<div class="block-title">选择门派</div>' + // 标题
    '<div class="sect-grid">' + sectHtml + '</div>' + // 门派卡片网格
    '</div>' + // 门派区块结束
    '<div class="create-actions">' + // 底部按钮组
    '<button class="btn ghost" onclick="showScreen(\'screen-title\')">返回</button>' + // 返回标题
    '<button class="btn primary big" onclick="uiCreateStart()">踏入江湖</button>' + // 开始游戏
    '</div>' + // 按钮组结束
    '</div>'; // 包裹层结束
}

function createName(v) { C.name = v; } // 记录输入的角色名

function createOrigin(id) { // 选择出身
  C.origin = id; // 记录出身
  renderCreate(); // 重新渲染（刷新加成显示）
}

function createAttr(k, d) { // 调整某属性点（d=+1/-1）
  const v = C.attr[k]; // 当前值
  if (d > 0) { // 加点
    if (C.points <= 0 || v >= 25) return; // 没点数或达到单项上限 25 则忽略
    C.attr[k]++; C.points--; // 属性 +1，剩余点数 -1
  } else { // 减点
    if (v <= 5) return; // 不能低于初始 5 点
    C.attr[k]--; C.points++; // 属性 -1，剩余点数 +1
  }
  renderCreate(); // 重新渲染
}

function createSect(id) { // 选择门派（null 表示无门无派）
  C.sect = id; // 记录门派
  renderCreate(); // 重新渲染
}

function createDifficulty(id) { // 选择难度
  C.difficulty = id; // 记录难度
  renderCreate(); // 重新渲染
}

function uiCreateStart() { // 点击“踏入江湖”校验并开始游戏
  const name = (C.name || '').trim(); // 去除首尾空白
  if (!name) { uiToast('请先输入侠名'); return; } // 名字必填
  if (C.points !== 0) { uiToast('还有 ' + C.points + ' 点属性未分配'); return; } // 属性点必须分完
  newGame(name, C.origin, C.sect, C.attr, C.difficulty); // 创建新游戏
}

function uiRestart() { // 重新开始：删除存档并回到标题
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ } // 删除本地存档
  S = null; // 清空当前状态
  closeModal(); // 关闭弹窗
  render(); // 刷新界面（回到标题页）
}

/* ================= 初始化 ================= */
window.addEventListener('DOMContentLoaded', function () { // 页面加载完成后执行
  const btn = document.getElementById('btn-continue'); // 标题页“继续江湖”按钮
  if (btn) btn.disabled = !hasSave(); // 无存档时禁用该按钮
  showScreen('screen-title'); // 显示标题界面
});
