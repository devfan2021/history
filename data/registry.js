/* =========================================================================
 * 教材册次注册表（唯一需要改动的地方：新增 7下 / 8上 / 8下 时在 volumes 里加一条）
 * -------------------------------------------------------------------------
 * 新增一册的步骤：
 *   1) 在下面 volumes 中追加 { id:'8a', ... , status:'ready' }
 *   2) 新建 data/8a.js（units / lessons / examInfo / timeline / fastFacts）
 *   3) 新建 data/8a-papers.js（真实试卷）、data/8a-drill.js（闪电题库，可选）
 *   4) 在 index.html 的 <head> 里按顺序引入这三个文件
 * 每个文件只需要往 window.HIST_DATA[册ID] 上挂字段，渲染层完全通用。
 * ========================================================================= */
window.HIST_REGISTRY = {
  site: {
    title: '历史・开卷速查',
    subtitle: '上海初中历史期末真题闯关',
    school: '沪教版（五四制）· 中国历史',
  },
  defaultVolume: '7a',
  volumes: [
    {
      id: '7a',
      name: '七年级上册',
      short: '7上',
      grade: 7,
      term: '上',
      dataFiles: ['data/7a.js', 'data/7a-papers.js', 'data/7a-drill.js'],
      status: 'ready',
      exam: { form: '开卷', full: 30, minutes: 40, rule: '只允许携带教科书，书中不得夹带任何材料' },
      scope: '中国历史 第一册：史前时期 → 三国两晋南北朝',
    },
    {
      id: '7b',
      name: '七年级下册',
      short: '7下',
      grade: 7,
      term: '下',
      dataFiles: [],
      status: 'soon',
      exam: { form: '开卷', full: 30, minutes: 40, rule: '只允许携带教科书，书中不得夹带任何材料' },
      scope: '中国历史 第二册：隋唐 → 明清（待补充）',
    },
    {
      id: '8a',
      name: '八年级上册',
      short: '8上',
      grade: 8,
      term: '上',
      dataFiles: [],
      status: 'soon',
      exam: { form: '开卷', full: 30, minutes: 40, rule: '只允许携带教科书，书中不得夹带任何材料' },
      scope: '中国近代史：鸦片战争 → 新中国成立（待补充）',
    },
    {
      id: '8b',
      name: '八年级下册',
      short: '8下',
      grade: 8,
      term: '下',
      dataFiles: [],
      status: 'soon',
      exam: { form: '开卷', full: 30, minutes: 40, rule: '只允许携带教科书，书中不得夹带任何材料' },
      scope: '中国现代史：新中国成立 → 新时代（待补充）',
    },
  ],
};

/* 题目类型约定（渲染层按 type 分发，新增题型只需在 app.js 加一个渲染器）
 *   mcq    单选：{ q, opts:[], a:索引, ex }
 *   judge  判断：{ q, items:[{ s, a:true|false, ex }] }
 *   order  时序：{ q, items:[{ k:'A', label }], a:['B','D',...], ex }
 *   open   材料/简答：{ q, ans, points:[], ex, score }
 */
