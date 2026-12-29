/* =========================================================================
 * 渲染层：与册次数据解耦。新增 7下 / 8上 / 8下 时本文件无需改动。
 * 依赖：window.HIST_REGISTRY（册次）、window.HIST_DATA[册ID]（内容）、window.HIST_SKILLS（通用方法）
 * ========================================================================= */
(function () {
  'use strict';

  var REG = window.HIST_REGISTRY;
  var KEY = 'hist_open_book_v1';

  var state = {
    vol: REG.defaultVolume,
    tab: 'home',
    paperId: null,
    query: '',
    orderWork: {},   // 排序题暂存：qid -> [字母...]
    drill: null,
  };

  var db = {};
  try { db = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { db = {}; }

  function volDb(v) {
    db[v] = db[v] || { ans: {}, drillBest: 0 };
    return db[v];
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} }

  function D() { return (window.HIST_DATA && window.HIST_DATA[state.vol]) || {}; }
  function volMeta(id) { return REG.volumes.filter(function (v) { return v.id === id; })[0] || REG.volumes[0]; }
  function papers() { return D().papers || []; }
  function lessons() { return D().lessons || []; }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function hl(text, q) {
    var t = esc(text);
    if (!q) return t;
    var safe = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    try { return t.replace(new RegExp('(' + safe + ')', 'gi'), '<mark>$1</mark>'); } catch (e) { return t; }
  }

  /* ---------------- 答案记录 ---------------- */
  function rec(qid) { return volDb(state.vol).ans[qid]; }
  function setRec(qid, obj, done) {
    var r = volDb(state.vol).ans[qid] || {};
    for (var k in obj) r[k] = obj[k];
    if (done) r.done = true;
    volDb(state.vol).ans[qid] = r;
    save();
  }

  function eachQuestion(fn) {
    papers().forEach(function (p, pi) {
      (p.groups || []).forEach(function (g, gi) {
        (g.qs || []).forEach(function (q, qi) {
          fn(p, g, q, p.id + '.' + gi + '.' + qi);
        });
      });
    });
  }
  function paperStat(pid) {
    var total = 0, done = 0, right = 0, mcdone = 0;
    eachQuestion(function (p, g, q, qid) {
      if (p.id !== pid) return;
      total++;
      var r = rec(qid);
      if (!r || !r.done) return;
      done++;
      if (q.type === 'mcq') { mcdone++; if (r.ok) right++; }
    });
    return { total: total, done: done, right: right, mcdone: mcdone };
  }
  function volStat() {
    var total = 0, done = 0, right = 0, mcdone = 0;
    eachQuestion(function (p, g, q, qid) {
      total++;
      var r = rec(qid);
      if (!r || !r.done) return;
      done++;
      if (q.type === 'mcq') { mcdone++; if (r.ok) right++; }
    });
    return { total: total, done: done, right: right, mcdone: mcdone };
  }

  /* ================= 渲染入口 ================= */
  var view, navBox, tabsBox;

  function render(opts) {
    opts = opts || {};
    if (state.tab !== 'drill' && state.drill) stopDrill();
    renderChrome();
    var html = '';
    switch (state.tab) {
      case 'papers': html = state.paperId ? viewPaper(state.paperId) : viewPaperList(); break;
      case 'special': html = viewSpecial(); break;
      case 'review': html = viewReview(); break;
      case 'drill': html = viewDrill(); break;
      case 'search': html = viewSearch(); break;
      case 'skills': html = viewSkills(); break;
      case 'timeline': html = viewTimeline(); break;
      default: html = viewHome();
    }
    view.innerHTML = html;
    if (state.tab === 'drill' && state.drill) drillPaint();
    if (!opts.keepScroll) window.scrollTo(0, 0);
  }

  function renderChrome() {
    var tabs = [
      ['home', '首页'], ['review', '速查图册'], ['papers', '真题闯关'], ['special', '材料专项'],
      ['drill', '闪电闯关'], ['search', '课本速查'], ['skills', '答题模板'], ['timeline', '大事年表'],
    ];
    tabsBox.innerHTML = tabs.map(function (t) {
      return '<button class="tab" data-act="tab" data-tab="' + t[0] + '" aria-current="' +
        (state.tab === t[0] ? 'true' : 'false') + '">' + t[1] + '</button>';
    }).join('');

    navBox.innerHTML = REG.volumes.map(function (v) {
      var cls = 'vol-btn' + (v.status === 'ready' ? '' : ' soon');
      return '<button class="' + cls + '" data-act="vol" data-vol="' + v.id + '" aria-current="' +
        (state.vol === v.id ? 'true' : 'false') + '">' + v.short + '</button>';
    }).join('');
  }

  /* ================= 首页 ================= */
  function viewHome() {
    var vm = volMeta(state.vol);
    var st = volStat();
    var ex = D().examInfo || {};
    var pn = papers().length, ln = lessons().length, dn = (D().drill || []).length;
    var rv = D().review || {}, rvn = (rv.groups || []).reduce(function (n, g) { return n + (g.items || []).length; }, 0);
    var best = volDb(state.vol).drillBest || 0;
    var acc = st.mcdone ? Math.round(st.right / st.mcdone * 100) : 0;

    return '' +
      '<div class="card hero">' +
      '<div class="tagline">' + esc(REG.site.site) + ' · ' + esc(vm.name) + '</div>' +
      '<h1>历史开卷考试，<br>把课本变成你的“检索库”。</h1>' +
      '<p class="tagline" style="margin-top:10px">' + esc(vm.scope) + '</p>' +
      '<div class="exam-facts">' +
      '<div class="fact"><b>' + (ex.full || 30) + ' 分</b><span>满分</span></div>' +
      '<div class="fact"><b>' + (ex.minutes || 40) + ' 分钟</b><span>考试时长</span></div>' +
      '<div class="fact"><b>' + (ex.form || '开卷') + '</b><span>考试形式 · 只带课本</span></div>' +
      '<div class="fact"><b>' + pn + ' 套</b><span>上海各区真题</span></div>' +
      '</div>' +
      '<p style="margin-top:14px;font-size:13px;color:var(--muted)">规则：' + esc(ex.rule || '只允许携带教科书') + '</p>' +
      '</div>' +

      '<div class="grid g2 mt14">' +
      entryCard('速查图册', '朝代速查表（夏商周/秦汉/三国两晋南北朝）＋小论文范式、例题、范文，图片可放大。', '01', 'review', rvn + ' 张速查图 · 点击放大') +
      entryCard('真题闯关', '从期末真题切入：单选·判断·排序·材料题，答案与解析一键对照。', '02', 'papers', pn + ' 套试卷 · 已答 ' + st.done + '/' + st.total) +
      entryCard('材料专项', '18 道材料题专项训练，按单元排序，含材料、设问与参考答案。', '03', 'special', ((D().special || {}).items || []).length + ' 题 · 逐问看答案') +
      entryCard('闪电闯关', '随机抽 10 题，20 秒/题。练“看一眼就知道翻哪一课”。', '04', 'drill', dn + ' 道题 · 最高 ' + best + ' 分') +
      entryCard('课本速查', '4 单元 20 课，核心结论分点列出，支持关键词搜索。', '05', 'search', ln + ' 课 · 搜索即定位') +
      entryCard('答题模板', '史料类型、主客观、时序、观点论述分层赋分，全部套路化。', '06', 'skills', (window.HIST_SKILLS || []).length + ' 个题型模块') +
      entryCard('大事年表', '时间轴＋“第一 / 之最”速记＋时代特征速配，排序题与时代题必备。', '07', 'timeline', ((D().timeline || []).length) + ' 个节点 · ' + ((D().fastFacts || []).length) + ' 条速记') +
      '</div>' +

      '<div class="card pad mt20">' +
      '<h3 style="font-size:17px">开卷三步法</h3>' +
      '<div class="grid g3 mt14">' +
      stepCard('① 定位', '先看设问圈动词：指出 / 概括 / 分析 / 评价。只“据材料”的不必大段背书。') +
      stepCard('② 翻书', '按关键词翻到对应课，只读小标题＋黑体结论句，抄“课本原话”最稳。') +
      stepCard('③ 组答案', '分点写①②③：一半抄材料关键词，一半套课本结论，末句升华。') +
      '</div>' +
      '</div>' +

      '<div class="card pad mt20">' +
      '<h3 style="font-size:17px">你的进度</h3>' +
      '<div class="stat-row mt14">' +
      '<div class="stat"><b>' + st.done + ' / ' + st.total + '</b><span>已作答真题小问</span></div>' +
      '<div class="stat"><b>' + acc + '%</b><span>选择题正确率</span></div>' +
      '<div class="stat"><b>' + best + '</b><span>闪电闯关最高分</span></div>' +
      '<div class="stat"><b>' + ln + '</b><span>本册知识卡</span></div>' +
      '</div>' +
      '<p style="font-size:12px;color:var(--muted);margin-top:12px">记录保存在本机浏览器，换设备不同步。</p>' +
      '</div>' +

      '<div class="foot"><span>' + esc(REG.site.subtitle) + '</span><span>数据：' + esc(vm.year || '') + '</span></div>';
  }

  function entryCard(title, desc, num, tab, meta) {
    return '<button class="card entry" data-act="tab" data-tab="' + tab + '">' +
      '<span class="num">' + num + '</span>' +
      '<h3>' + title + '</h3>' +
      '<p>' + desc + '</p>' +
      '<p style="color:var(--jade);font-size:12.5px;margin-top:auto;padding-top:8px">' + meta + ' →</p>' +
      '</button>';
  }
  function stepCard(h, t) {
    return '<div><h4 style="font-size:15px;color:var(--red);margin-bottom:4px">' + h + '</h4>' +
      '<p style="font-size:13.5px;color:var(--ink-2)">' + t + '</p></div>';
  }

  /* ================= 试卷列表 ================= */
  function viewPaperList() {
    var list = papers();
    if (!list.length) return emptyBox('本册试卷还在整理中。');
    return '' +
      '<div class="section-head"><h2>真题闯关</h2><span class="sub">' + list.length + ' 套 · 上海各区期末真题</span></div>' +
      '<p class="lead">建议顺序：先做金山卷（有官方分层评分标准）→ 浦东卷 → 闵行卷 → 联考卷 → 惠南卷 → 模拟卷。做完一套再来核对“答案要点”，不要边看答案边做。</p>' +
      '<div class="card">' + list.map(function (p) {
        var s = paperStat(p.id);
        return '<div class="paper-item">' +
          '<div class="p-main">' +
          '<h3>' + esc(p.title) + '</h3>' +
          '<div class="p-meta">' +
          '<span>' + esc(p.district) + '</span><span>' + esc(p.year) + '</span>' +
          '<span>' + esc(p.meta.form) + ' · ' + p.meta.full + '分 · ' + p.meta.minutes + '分钟</span>' +
          '<span>' + esc(p.source) + '</span>' +
          '</div>' +
          '<div class="p-note">' + esc(p.note || '') + '</div>' +
          '<div class="progress-wrap" style="margin-top:10px"><div class="progress"><i style="width:' +
          (s.total ? (s.done / s.total * 100) : 0) + '%"></i></div><small>' + s.done + '/' + s.total + '</small></div>' +
          '</div>' +
          '<button class="paper-open" data-act="open-paper" data-pid="' + p.id + '">' +
          (s.done ? '继续作答' : '开始作答') + '</button>' +
          '</div>';
      }).join('') + '</div>';
  }

  /* ================= 单套试卷 ================= */
  function viewPaper(pid) {
    var p = papers().filter(function (x) { return x.id === pid; })[0];
    if (!p) return emptyBox('未找到试卷。');
    var s = paperStat(pid);
    var html = '' +
      '<button class="back-link" data-act="tab" data-tab="papers">← 返回试卷列表</button>' +
      '<div class="card paper-head">' +
      '<h2>' + esc(p.title) + '</h2>' +
      '<div class="meta">' +
      '<span class="badge">' + esc(p.meta.form) + '</span>' +
      '<span class="badge">' + p.meta.full + ' 分</span>' +
      '<span class="badge">' + p.meta.minutes + ' 分钟</span>' +
      '<span class="badge gold">' + esc(p.source) + '</span>' +
      '<span class="badge red">' + esc(p.district) + '</span>' +
      '</div>' +
      '<div class="progress-wrap"><div class="progress"><i id="pbar" style="width:' +
      (s.total ? (s.done / s.total * 100) : 0) + '%"></i></div><small id="ptxt">已答 ' + s.done + '/' + s.total + '</small>' +
      (s.done ? '' : '<button class="btn sm ghost" id="pclear" data-act="reset-paper" style="display:none">清空本卷</button>') +
      (s.done ? '<button class="btn sm ghost" id="pclear" data-act="reset-paper">清空本卷</button>' : '') +
      '</div>' +
      '</div>';

    p.groups.forEach(function (g, gi) {
      html += '<div class="group"><div class="group-head"><h3>' + esc(g.title) + '</h3></div>';
      if (g.intro) html += '<div class="group-intro">' + esc(g.intro) + '</div>';
      html += figsHtml(g.figs, g.figCols);
      g.qs.forEach(function (q, qi) {
        html += qCard(q, p.id + '.' + gi + '.' + qi, qi + 1);
      });
      html += '</div>';
    });

    html += '<div class="foot"><span>提示：材料题请先在纸上作答，再点“看答案”自评，效果最好。</span></div>';
    return html;
  }

  function qCard(q, qid, no) {
    var r = rec(qid) || {};
    var done = !!r.done;
    var typeName = { mcq: '单项选择', judge: '判断正误', order: '时序排列', open: '材料·简答' }[q.type] || '';
    var body = figsHtml(q.figs, q.figCols);

    if (q.type === 'mcq') {
      var hasFig = !!(q.optFigs && q.optFigs.length);
      body += '<div class="opts' + (hasFig ? ' fig-opts' : '') + '">' + q.opts.map(function (o, i) {
        var st = '';
        if (done) {
          if (i === q.a) st = 'right';
          else if (i === r.pick) st = 'wrong';
          else st = 'muted';
        }
        return '<button class="opt' + (hasFig && q.optFigs[i] ? ' opt-fig' : '') + '" data-state="' + st +
          '" data-act="opt" data-qid="' + qid + '" data-i="' + i + '"' + (done ? ' disabled' : '') + '>' +
          '<span class="k">' + 'ABCD'[i] + '</span>' +
          (hasFig && q.optFigs[i] ? '<img src="' + esc(q.optFigs[i]) + '" alt="选项' + 'ABCD'[i] + '" loading="lazy">' : '') +
          (o ? '<span class="ot">' + esc(o) + '</span>' : '') +
          '</button>';
      }).join('') + '</div>';
      if (done) body += answerBox('解析', esc(q.ex || ''), null);
    }

    if (q.type === 'judge') {
      body += '<div>' + q.items.map(function (it, i) {
        var rr = (r.items || {})[i];
        var revealed = rr !== undefined;
        return '<div class="judge-item' + (revealed ? ' revealed' : '') + '">' +
          '<div class="js">' + esc(it.s) + '</div>' +
          '<div class="judge-btns">' +
          '<button class="j-btn" data-v="1" aria-pressed="' + (rr === true) + '" data-act="judge" data-qid="' + qid + '" data-i="' + i + '"' + (revealed ? ' disabled' : '') + '>正确</button>' +
          '<button class="j-btn" data-v="0" aria-pressed="' + (rr === false) + '" data-act="judge" data-qid="' + qid + '" data-i="' + i + '"' + (revealed ? ' disabled' : '') + '>错误</button>' +
          '</div>' +
          '<div class="jex">' + (revealed ? (rr === !!it.a ? '✔ 判断正确。' : '✘ 判断有误。') + esc(it.ex) : '') + '</div>' +
          '</div>';
      }).join('') + '</div>';
    }

    if (q.type === 'order') {
      var work = state.orderWork[qid] || r.seq || [];
      body += '<div class="order-board">' + q.items.map(function (it) {
        var pos = work.indexOf(it.k);
        var okAttr = '';
        if (done) {
          var correctPos = q.a.indexOf(it.k);
          okAttr = ' data-ok="' + (pos === correctPos ? 1 : 0) + '"';
        }
        return '<button class="chip" data-used="' + (pos > -1 ? 1 : 0) + '"' + okAttr +
          ' data-act="chip" data-qid="' + qid + '" data-k="' + it.k + '"' + (done ? ' disabled' : '') + '>' +
          (pos > -1 ? '<span class="seq">' + (pos + 1) + '</span>' : '') +
          '<b style="font-family:var(--mono);font-size:12px">' + it.k + '</b> ' + esc(it.label) + '</button>';
      }).join('') + '</div>';

      if (!done) {
        body += '<div class="q-actions">' +
          '<span class="lbl" style="font-size:12px;color:var(--muted)">已选：' + (work.length ? work.join(' → ') : '—') + '</span>' +
          '<button class="btn sm ghost" data-act="order-reset" data-qid="' + qid + '">重选</button>' +
          '<button class="btn sm primary" data-act="order-check" data-qid="' + qid + '">核对顺序</button>' +
          '</div>';
      } else {
        body += answerBox('正确顺序', q.a.join(' → ') + (r.ok ? '　✔ 全部正确' : '　✘ 顺序有误'), esc(q.ex || ''));
      }
    }

    if (q.type === 'open') {
      if (done) {
        var sc = (r.score != null ? r.score : 0);
        var max = q.score || 2;
        body += answerBox('参考答案', esc(q.ans),
          (q.points && q.points.length ? '<ul>' + q.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') +
          (q.ex ? '<div class="ex">' + esc(q.ex) + '</div>' : ''));
        body += '<div class="score-row"><span class="lbl">对照要点自评：</span>' +
          '<button class="j-btn" data-act="self" data-qid="' + qid + '" data-s="full" aria-pressed="' + (sc === max) + '">满分 ' + max + '</button>' +
          '<button class="j-btn" data-act="self" data-qid="' + qid + '" data-s="half" aria-pressed="' + (sc === Math.ceil(max / 2)) + '">部分 ' + Math.ceil(max / 2) + '</button>' +
          '<button class="j-btn" data-act="self" data-qid="' + qid + '" data-s="zero" aria-pressed="' + (sc === 0) + '">未得 0</button>' +
          '<span class="lbl">当前：' + sc + ' / ' + max + '</span>' +
          '</div>';
      } else {
        body += '<div class="q-actions">' +
          '<span class="lbl" style="font-size:12px;color:var(--muted)">' + (q.score ? '本题 ' + q.score + ' 分' : '') + '</span>' +
          '<button class="btn sm primary" data-act="reveal" data-qid="' + qid + '">看参考答案</button>' +
          '</div>';
      }
    }

    return '<div class="q' + (done ? ' done' : '') + '" id="q-' + qid + '">' +
      '<div class="q-head">' +
      '<div class="q-no">' + no + '</div>' +
      '<div class="q-text">' + esc(q.q) + '<div class="q-hint">' + typeName + '</div></div>' +
      '</div>' + body +
      (done ? '<div class="q-actions"><button class="btn sm ghost" data-act="redo" data-qid="' + qid + '">↺ 重做本题</button></div>' : '') +
      '</div>';
  }

  function answerBox(title, main, extra) {
    return '<div class="ans-box"><div class="ans-h">' + title + '</div>' +
      '<div class="ans-main">' + main + '</div>' + (extra || '') + '</div>';
  }

  /* 材料图片组：figs=[{src, cap, wide?}]，cols 为列数（移动端自动变 2 列；单图默认 1 列） */
  function figsHtml(figs, cols) {
    if (!figs || !figs.length) return '';
    var c = cols || (figs.length === 1 ? 1 : 3);
    return '<div class="figs cols-' + c + '" style="--cols:' + c + '">' + figs.map(function (f) {
      return '<figure class="fig' + (f.wide ? ' wide' : '') + '">' +
        '<img src="' + esc(f.src) + '" alt="' + esc(f.cap || '') + '" loading="lazy" data-act="zoom" data-cap="' + esc(f.cap || '') + '">' +
        (f.cap ? '<figcaption>' + esc(f.cap) + '</figcaption>' : '') +
        '</figure>';
    }).join('') + '</div>';
  }

  function emptyBox(t) { return '<div class="card"><div class="empty">' + t + '</div></div>'; }

  /* ================= 材料题专项 ================= */
  function viewSpecial() {
    var sp = D().special;
    if (!sp || !sp.items || !sp.items.length) return emptyBox('本册的专项训练还在整理中。');
    var html = '<div class="section-head"><h2>' + esc(sp.title || '专项训练') + '</h2>' +
      '<span class="sub">' + sp.items.length + ' 题 · ' + esc(sp.source || '') + '</span></div>' +
      '<p class="lead">' + esc(sp.note || '') + '</p>';
    sp.items.forEach(function (it, idx) {
      html += '<div class="card sp-card" id="sp-' + esc(it.id) + '">' +
        '<div class="sp-head"><span class="sp-no">' + (idx + 1) + '</span>' +
        '<h3>' + esc(it.title) + '</h3>' +
        '<span class="badge gold">' + esc(it.theme || '') + '</span></div>' +
        (it.materials || []).map(function (m) {
          return '<div class="sp-mat"><b>' + esc(m.h) + '</b>' + esc(m.t).replace(/\n/g, '<br>') + '</div>';
        }).join('') +
        (it.qs || []).map(function (q, qi) {
          return '<div class="sp-q"><div class="sp-qt">' + esc(q.q) + '</div>' +
            '<div class="q-actions"><button class="btn sm ghost" data-act="sp-toggle" data-id="' + esc(it.id) +
            '" data-i="' + qi + '">看参考答案</button></div>' +
            '<div class="ans-box" hidden><div class="ans-h">参考答案</div><div class="ans-main">' +
            esc(q.a).replace(/\n/g, '<br>') + '</div></div></div>';
        }).join('') +
        '</div>';
    });
    return html;
  }

  /* ================= 复习资料（速查图册） ================= */
  function viewReview() {
    var rv = D().review;
    if (!rv || !rv.groups || !rv.groups.length) return emptyBox('本册的速查图册还在整理中。');
    var all = [];
    rv.groups.forEach(function (g) { (g.items || []).forEach(function (it) { all.push(it); }); });
    var html = '<div class="section-head"><h2>' + esc(rv.title || '速查图册') + '</h2>' +
      '<span class="sub">' + all.length + ' 张图 · ' + esc(rv.source || '') + '</span></div>' +
      '<p class="lead">' + esc(rv.note || '') + '</p>' +
      '<div class="rv-nav">' + all.map(function (it, i) {
        return '<button class="chip" data-act="jump" data-id="' + esc(it.id) + '">' + (i + 1) + '. ' + esc(it.short || it.cap) + '</button>';
      }).join('') + '</div>';
    rv.groups.forEach(function (g) {
      html += '<div class="group rv-group"><div class="group-head"><h3>' + esc(g.title) + '</h3></div>';
      if (g.sub) html += '<div class="group-intro">' + esc(g.sub) + '</div>';
      html += (g.items || []).map(function (it) {
        return '<figure class="rv-fig" id="rv-' + esc(it.id) + '">' +
          '<img src="' + esc(it.src) + '" alt="' + esc(it.cap) + '" loading="lazy" data-act="zoom" data-cap="' + esc(it.cap) + '">' +
          '<figcaption><b>' + esc(it.cap) + '</b><span>' + esc(it.desc || '') + '</span></figcaption>' +
          '</figure>';
      }).join('');
      html += '</div>';
    });
    return html;
  }

  /* ================= 闪电闯关 ================= */
  function viewDrill() {
    var pool = D().drill || [];
    if (!pool.length) return emptyBox('本册闯关题库还在整理中。');
    var best = volDb(state.vol).drillBest || 0;
    if (!state.drill) {
      return '<div class="drill-wrap">' +
        '<div class="section-head"><h2>闪电闯关</h2></div>' +
        '<p class="lead">随机 10 题，每题 20 秒。答对 +10 分，答错或超时不计分——目的是把“关键词 → 课次”的反应速度练出来。</p>' +
        '<div class="card pad">' +
        '<div class="stat-row">' +
        '<div class="stat"><b>' + pool.length + '</b><span>题库题量</span></div>' +
        '<div class="stat"><b>' + best + '</b><span>你的最高分</span></div>' +
        '<div class="stat"><b>100</b><span>满分</span></div>' +
        '</div>' +
        '<div class="q-actions" style="margin-top:18px"><button class="btn primary" data-act="drill-start">开始闯关</button></div>' +
        '</div></div>';
    }
    return '<div class="drill-wrap" id="drill-box"></div>';
  }

  function drillPaint() {
    var box = document.getElementById('drill-box');
    if (!box || !state.drill) return;
    var d = state.drill;
    var pool = D().drill || [];

    if (d.i >= d.idx.length) {
      var correct = d.correct || 0;
      var total = d.idx.length;
      var best = volDb(state.vol).drillBest || 0;
      if (d.score > best) { volDb(state.vol).drillBest = d.score; save(); }
      box.innerHTML = '<div class="card pad">' +
        '<div class="section-head"><h2>闯关结束</h2></div>' +
        '<div class="result-big">' + d.score + ' 分</div>' +
        '<p style="color:var(--muted);font-size:13.5px;margin-top:4px">答对 ' + correct + ' / ' + total + ' 题</p>' +
        '<div class="q-actions" style="margin-top:16px">' +
        '<button class="btn primary" data-act="drill-start">再来一局</button>' +
        '<button class="btn ghost" data-act="tab" data-tab="search">去课本速查</button>' +
        '</div>' +
        (d.wrong.length ? '<div style="margin-top:20px"><h3 style="font-size:16px">错题回顾</h3>' + d.wrong.map(function (w) {
          var q = pool[w];
          return '<div class="wrong-item"><div class="wq">' + esc(q.q) + '</div>' +
            '<div class="wa">正确答案：' + 'ABCD'[q.a] + '. ' + esc(q.opts[q.a]) + '</div>' +
            '<div class="we">' + esc(q.ex) + '</div></div>';
        }).join('') + '</div>' : '<div style="margin-top:16px" class="badge">全对，可以直接上考场了</div>') +
        '</div>';
      return;
    }

    var q = pool[d.idx[d.i]];
    var sel = d.picked;
    var answered = sel !== undefined && sel !== null;
    var letters = ['A', 'B', 'C', 'D'];
    box.innerHTML = '<div class="card pad">' +
      '<div class="drill-top">' +
      '<div class="drill-time' + (d.left <= 5 ? ' warn' : '') + '" id="drill-clock">' + Math.ceil(d.left) + 's</div>' +
      '<div class="progress"><i id="drill-bar" style="width:' + ((d.i / d.idx.length) * 100) + '%"></i></div>' +
      '<div class="drill-score">第 ' + (d.i + 1) + '/' + d.idx.length + ' 题 · ' + d.score + ' 分</div>' +
      '</div>' +
      '<div class="drill-q">' + esc(q.q) + '</div>' +
      '<div class="badge">' + esc(q.tag || '') + '</div>' +
      '<div class="opts">' + q.opts.map(function (o, i) {
        var st = '';
        if (answered) {
          if (i === q.a) st = 'right';
          else if (i === sel) st = 'wrong';
          else st = 'muted';
        }
        return '<button class="opt" data-state="' + st + '" data-act="drill-opt" data-i="' + i + '"' +
          (answered ? ' disabled' : '') + '><span class="k">' + letters[i] + '</span><span>' + esc(o) + '</span></button>';
      }).join('') + '</div>' +
      (answered ? '<div class="ans-box"><div class="ans-h">' + (d.timeout ? '时间到 · 正确答案与解析' : '解析') + '</div><div class="ans-main">' + esc(q.ex) + '</div></div>' : '') +
      (answered ? '<div class="q-actions"><button class="btn primary" data-act="drill-next">下一题 →</button></div>' : '') +
      '</div>';
  }

  function drillStart() {
    stopClock();
    var pool = D().drill || [];
    var idx = pool.map(function (_, i) { return i; });
    for (var i = idx.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = idx[i]; idx[i] = idx[j]; idx[j] = t;
    }
    idx = idx.slice(0, Math.min(10, idx.length));
    state.drill = { idx: idx, i: 0, score: 0, correct: 0, wrong: [], left: 20, picked: null, timeout: false, deadline: 0, timer: null };
    render();
    startClock();
  }
  /* 以截止时间戳计算剩余秒数：不受 setInterval 漂移与后台标签页降频影响 */
  function startClock() {
    var d = state.drill;
    if (!d) return;
    stopClock();
    d.left = 20;
    d.deadline = Date.now() + 20 * 1000;
    d.timer = setInterval(function () {
      if (state.drill !== d) { stopClock(); return; }
      d.left = Math.max((d.deadline - Date.now()) / 1000, 0);
      var c = document.getElementById('drill-clock');
      if (c) {
        c.textContent = Math.ceil(d.left) + 's';
        c.classList.toggle('warn', d.left <= 5);
      }
      if (d.left <= 0) { stopClock(); drillAnswer(-1); }
    }, 100);
  }
  function stopClock() {
    var d = state.drill;
    if (d && d.timer) { clearInterval(d.timer); d.timer = null; }
  }
  function stopDrill() { stopClock(); state.drill = null; }

  function drillAnswer(i) {
    var d = state.drill;
    if (!d || d.picked !== null) return;
    stopClock();                       // 作答后立刻停表，避免读解析时仍在倒计时
    d.left = i === -1 ? 0 : Math.max((d.deadline - Date.now()) / 1000, 0);
    var pool = D().drill || [];
    var q = pool[d.idx[d.i]];
    d.picked = i;
    d.timeout = i === -1;
    if (i === q.a) { d.score += 10; d.correct += 1; }
    else d.wrong.push(d.idx[d.i]);
    drillPaint();
  }
  function drillNext() {
    var d = state.drill;
    if (!d) return;
    stopClock();
    d.i += 1; d.picked = null; d.timeout = false;
    drillPaint();
    if (d.i < d.idx.length) startClock();
  }

  /* ================= 课本速查 ================= */
  function viewSearch() {
    var ls = lessons(), us = D().units || [], q = state.query.trim();
    var pool = ls;
    if (q) {
      pool = ls.filter(function (l) {
        var s = l.no + ' ' + l.title + ' ' + (l.tags || []).join(' ') + ' ' +
          (l.points || []).map(function (p) { return p[0] + p[1]; }).join(' ');
        return s.toLowerCase().indexOf(q.toLowerCase()) > -1;
      });
    }
    var sug = ['分封制', '商鞅变法', '汉武帝', '丝绸之路', '孝文帝', '齐民要术', '甲骨文', '西域都护'];
    var body = '<div class="section-head"><h2>课本速查</h2><span class="sub">' + ls.length + ' 课 · ' +
      (q ? '命中 ' + pool.length + ' 课' : '按单元浏览') + '</span></div>' +
      '<p class="lead">开卷考试的真正功夫在这里：把“题目关键词”和“课次”连起来。搜一个词，直接看到该课必背结论句。</p>' +
      '<div class="search-box"><input class="search-input" id="sq" placeholder="搜关键词，如：推恩令 / 干栏式 / 圆周率" value="' + esc(state.query) + '"></div>' +
      '<div class="suggest">' + sug.map(function (s) {
        return '<button class="chip" data-act="sug" data-k="' + s + '">' + s + '</button>';
      }).join('') + '</div>';

    if (!pool.length) {
      return body + '<div class="card mt14"><div class="empty">没有找到相关内容，换个关键词试试（如“郡县”“民族交融”）。</div></div>';
    }

    us.forEach(function (u) {
      var items = pool.filter(function (l) { return l.unit === u.no; });
      if (!items.length) return;
      body += '<div class="unit-block"><div class="unit-title"><span class="dot" style="background:' + u.color + '"></span>' +
        '<h3>第' + u.no + '单元 · ' + esc(u.title) + '</h3><span class="feat">' + esc(u.feature) + '</span></div>';
      items.forEach(function (l) {
        var openAttr = q ? ' open' : '';
        body += '<details class="lesson"' + openAttr + '><summary>' +
          '<span class="ln">' + esc(l.no) + '</span>' +
          '<span class="lt">' + hl(l.title, q) + '</span>' +
          '<span class="tag-mini">' + (l.points || []).length + ' 个考点</span>' +
          '</summary><div class="body">' +
          (l.points || []).map(function (p) {
            return '<div class="pt"><span class="pk">' + hl(p[0], q) + '</span><span class="pv">' + hl(p[1], q) + '</span></div>';
          }).join('') +
          '</div></details>';
      });
      body += '</div>';
    });
    return body;
  }

  /* ================= 答题模板 ================= */
  function viewSkills() {
    var list = window.HIST_SKILLS || [];
    var body = '<div class="section-head"><h2>答题模板</h2><span class="sub">' + list.length + ' 个模块 · 全年级通用</span></div>' +
      '<p class="lead">这些模板是把“主观题”变成“填空题”的工具。考试时按模块套结构，比临场组织语言更稳。</p>';
    list.forEach(function (s, i) {
      body += '<div class="card pad mt14"><div class="section-head"><h3 style="font-size:18px">' +
        (i + 1) + '. ' + esc(s.title) + '</h3></div>' +
        '<p style="font-size:13.5px;color:var(--muted)">' + esc(s.lead || '') + '</p>';
      (s.blocks || []).forEach(function (b) {
        body += '<div class="skill-block"><h4>' + esc(b.h) + '</h4>';
        if (b.text) body += '<p>' + esc(b.text) + '</p>';
        if (b.list) body += '<ul>' + b.list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
        if (b.table) {
          body += '<table class="tb"><thead><tr>' + b.table.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') +
            '</tr></thead><tbody>' + b.table.rows.map(function (r) {
              return '<tr>' + r.map(function (c) { return '<td>' + esc(c) + '</td>'; }).join('') + '</tr>';
            }).join('') + '</tbody></table>';
        }
        body += '</div>';
      });
      body += '</div>';
    });
    return body;
  }

  /* ================= 大事年表 ================= */
  function viewTimeline() {
    var tl = D().timeline || [], ff = D().fastFacts || [], us = D().units || [];
    var body = '<div class="section-head"><h2>大事年表</h2><span class="sub">' + tl.length + ' 个节点 · ' + ff.length + ' 条高频速记</span></div>' +
      '<p class="lead">排序题和“时代特征”题都靠这张表。建议把每条的“关键词”抄在课本目录页对应课号旁边。</p>';

    body += '<div class="grid g2"><div class="card pad"><h3 style="font-size:16.5px">本册时间轴</h3><div class="tl">';
    tl.forEach(function (t) {
      var u = us.filter(function (x) { return x.no === t.u; })[0];
      body += '<div class="tl-item"><div class="tt">' + esc(t.t) + '</div><div class="te">' + esc(t.e) + '</div></div>';
    });
    body += '</div></div>';

    body += '<div class="card pad"><h3 style="font-size:16.5px">“第一 / 之最”清单</h3>' +
      '<table class="tb"><thead><tr><th style="width:45%">问法</th><th>答案</th></tr></thead><tbody>' +
      ff.map(function (f) { return '<tr><td>' + esc(f.k) + '</td><td>' + esc(f.v) + '</td></tr>'; }).join('') +
      '</tbody></table></div></div>';

    body += '<div class="card pad mt14"><h3 style="font-size:16.5px">时代特征速配（选择题最爱考）</h3>' +
      '<table class="tb"><thead><tr><th>时期</th><th>时代特征</th></tr></thead><tbody>' +
      us.map(function (u) {
        return '<tr><td>第' + u.no + '单元 · ' + esc(u.title.split('：')[0]) + '</td><td>' + esc(u.feature) + '</td></tr>';
      }).join('') +
      '<tr><td>易混：明清</td><td>皇权强化、闭关锁国</td></tr>' +
      '</tbody></table></div>';
    return body;
  }

  /* ================= 事件 ================= */
  function onClick(e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');

    if (act === 'zoom') {
      var cap = t.getAttribute('data-cap') || '';
      var mask = document.createElement('div');
      mask.className = 'zoom-mask';
      mask.innerHTML = '<img src="' + esc(t.getAttribute('src')) + '" alt="' + esc(cap) + '">' +
        '<span>' + esc(cap) + ' · 点击关闭</span>';
      mask.addEventListener('click', function () { mask.remove(); });
      document.body.appendChild(mask);
      return;
    }
    if (act === 'tab') {
      var tb = t.getAttribute('data-tab');
      if (tb === state.tab && !state.paperId) return;
      state.paperId = null;      // 切到“真题闯关”或点“返回试卷列表”都回到列表
      state.tab = tb;
      render();
      return;
    }
    if (act === 'vol') {
      var v = t.getAttribute('data-vol');
      var meta = volMeta(v);
      if (meta.status !== 'ready') { toast(meta.name + ' 内容待补充，先专注当前这一册'); return; }
      state.vol = v; state.paperId = null; state.query = ''; stopDrill();
      render();
      return;
    }
    if (act === 'open-paper') {
      state.paperId = t.getAttribute('data-pid'); state.tab = 'papers'; render(); return;
    }

    /* ---- 试卷题 ---- */
    var qid = t.getAttribute('data-qid');
    if (act === 'opt') {
      var q = findQ(qid); if (!q || rec(qid)) return;
      var i = +t.getAttribute('data-i');
      setRec(qid, { pick: i, ok: i === q.a }, true);
      refreshQ(qid); touchProgress(); return;
    }
    if (act === 'judge') {
      var qj = findQ(qid); if (!qj) return;
      var ii = +t.getAttribute('data-i');
      var r = rec(qid) || {};
      var items = r.items || {};
      if (items[ii] !== undefined) return;
      items[ii] = t.getAttribute('data-v') === '1';
      var allDone = qj.items.every(function (_, k) { return items[k] !== undefined; });
      var allRight = qj.items.every(function (it, k) { return items[k] === !!it.a; });
      setRec(qid, { items: items, ok: allDone ? allRight : undefined }, allDone);
      refreshQ(qid); if (allDone) touchProgress(); return;
    }
    if (act === 'chip') {
      var qo = findQ(qid); if (!qo || rec(qid)) return;
      var k = t.getAttribute('data-k');
      var w = state.orderWork[qid] || [];
      var p = w.indexOf(k);
      if (p > -1) w.splice(p, 1); else if (w.length < qo.items.length) w.push(k);
      state.orderWork[qid] = w;
      refreshQ(qid); return;
    }
    if (act === 'order-reset') {
      state.orderWork[qid] = []; refreshQ(qid); return;
    }
    if (act === 'order-check') {
      var qc = findQ(qid); if (!qc) return;
      var seq = state.orderWork[qid] || [];
      if (seq.length < qc.items.length) { toast('还有材料没排进去'); return; }
      var ok = seq.join('') === qc.a.join('');
      setRec(qid, { seq: seq, ok: ok }, true);
      state.orderWork[qid] = seq;
      refreshQ(qid); touchProgress(); return;
    }
    if (act === 'reveal') {
      var qr = findQ(qid); if (!qr) return;
      setRec(qid, { score: 0 }, true);
      refreshQ(qid); touchProgress(); return;
    }
    if (act === 'self') {
      var qs = findQ(qid); if (!qs) return;
      var val = t.getAttribute('data-s');
      var max = qs.score || 2;
      var got = val === 'full' ? max : val === 'half' ? Math.ceil(max / 2) : 0;
      setRec(qid, { score: got }, true);
      refreshQ(qid); return;
    }
    if (act === 'redo') {
      delete volDb(state.vol).ans[qid];
      delete state.orderWork[qid];
      save(); refreshQ(qid); touchProgress(); return;
    }
    if (act === 'reset-paper') {
      if (!state.paperId) return;
      var pid = state.paperId;
      Object.keys(volDb(state.vol).ans).forEach(function (k) {
        if (k.indexOf(pid + '.') === 0) { delete volDb(state.vol).ans[k]; delete state.orderWork[k]; }
      });
      save(); render(); toast('本卷作答记录已清空'); return;
    }

    if (act === 'jump') {
      var jt = document.getElementById('rv-' + t.getAttribute('data-id'));
      if (jt) {
        var y = jt.getBoundingClientRect().top + window.pageYOffset - 76;
        window.scrollTo({ top: Math.max(y, 0), behavior: 'smooth' });
      }
      return;
    }

    /* ---- 材料专项 ---- */
    if (act === 'sp-toggle') {
      var btn = t;
      var ans = btn.parentNode.nextElementSibling;
      if (!ans) return;
      var show = ans.hasAttribute('hidden');
      if (show) ans.removeAttribute('hidden'); else ans.setAttribute('hidden', '');
      btn.textContent = show ? '收起答案' : '看参考答案';
      return;
    }

    /* ---- 闯关 ---- */
    if (act === 'drill-start') { drillStart(); return; }
    if (act === 'drill-opt') { drillAnswer(+t.getAttribute('data-i')); return; }
    if (act === 'drill-next') { drillNext(); return; }

    /* ---- 搜索建议 ---- */
    if (act === 'sug') {
      state.query = t.getAttribute('data-k');
      render();
      var inp = document.getElementById('sq');
      if (inp) inp.focus();
    }
  }

  function findQ(qid) {
    // qid = paperId.gi.qi
    var parts = qid.split('.');
    var pmap = {};
    papers().forEach(function (p) { pmap[p.id] = p; });
    var p = pmap[parts[0]];
    if (!p) return null;
    var g = p.groups[+parts[1]];
    if (!g) return null;
    return g.qs[+parts[2]];
  }

  function refreshQ(qid) {
    var node = document.getElementById('q-' + qid);
    if (!node) return;
    var q = findQ(qid);
    var holder = document.createElement('div');
    holder.innerHTML = qCard(q, qid, node.querySelector('.q-no').textContent);
    node.replaceWith(holder.firstChild);
  }

  function touchProgress() {
    if (!state.paperId) return;
    var s = paperStat(state.paperId);
    var bar = document.getElementById('pbar'), txt = document.getElementById('ptxt');
    if (bar) bar.style.width = (s.total ? s.done / s.total * 100 : 0) + '%';
    if (txt) txt.textContent = '已答 ' + s.done + '/' + s.total;
    var cb = document.getElementById('pclear');
    if (cb) cb.style.display = s.done ? '' : 'none';
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  /* ================= 计时器（40分钟） ================= */
  var clock = { total: 40 * 60, left: 40 * 60, running: false, t: null };

  function paintClock() {
    var el = document.getElementById('timer');
    if (!el) return;
    var m = Math.floor(clock.left / 60), s = Math.floor(clock.left % 60);
    el.querySelector('.tt').textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
    el.querySelector('.ti').textContent = clock.running ? '进行中' : '点击开始';
    el.classList.toggle('warn', clock.left <= 5 * 60);
  }
  function tickClock() {
    if (!clock.running) return;
    clock.left -= 1;
    if (clock.left <= 0) {
      clock.left = 0; clock.running = false; clearInterval(clock.t);
      paintClock(); toast('时间到！交卷前检查有没有漏答的小问');
      return;
    }
    paintClock();
  }

  /* ================= 启动 ================= */
  function boot() {
    view = document.getElementById('view');
    navBox = document.getElementById('vol-switch');
    tabsBox = document.getElementById('tabs');

    var vm = volMeta(state.vol);
    clock.total = (vm.exam && vm.exam.minutes ? vm.exam.minutes : 40) * 60;
    clock.left = clock.total;

    document.addEventListener('click', onClick);

    var tm = document.getElementById('timer');
    tm.addEventListener('click', function (e) {
      if (e.target.closest('[data-reset]')) {
        clock.running = false; clearInterval(clock.t); clock.left = clock.total; paintClock(); return;
      }
      clock.running = !clock.running;
      if (clock.running) clock.t = setInterval(tickClock, 1000);
      else clearInterval(clock.t);
      paintClock();
    });

    document.addEventListener('input', function (e) {
      if (e.target.id === 'sq') {
        state.query = e.target.value;
        clearTimeout(window.__sqT);
        window.__sqT = setTimeout(function () {
          var y = window.scrollY;
          var cur = document.getElementById('sq');
          var pos = cur ? cur.selectionStart : null;
          render({ keepScroll: true });
          var nx = document.getElementById('sq');
          if (nx) { nx.focus(); try { nx.setSelectionRange(pos, pos); } catch (err) {} }
          window.scrollTo(0, y);
        }, 220);
      }
    });

    document.getElementById('brand').addEventListener('click', function () {
      state.tab = 'home'; state.paperId = null; render();
    });

    paintClock();
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
