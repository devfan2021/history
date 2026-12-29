# 历史・开卷速查

上海初中历史（沪教版五四制《中国历史》）期末复习站。纯静态站，双击 `index.html` 即可离线使用，也可直接部署到 GitHub Pages。

目标场景：**开卷考试只准带课本**。所以站点的核心不是“刷题量”，而是三件事——

1. **真题怎么问**：收录上海各区期末真题，按原卷大题结构还原，附参考答案与解析。
2. **答案在哪一课**：20 课知识卡 + 关键词搜索，练“关键词 → 课次”的定位速度。
3. **怎么写才得分**：史料类型、主客观辨别、时序排法、观点论述分层赋分等模板。

## 站点结构

```
index.html            入口（导航 + 计时器 + 视图容器）
assets/app.css        样式（宣纸/墨色主题，含移动端适配）
assets/app.js         渲染层：按题型分发渲染，册次无关
data/registry.js      册次注册表（7上 / 7下 / 8上 / 8下）
data/skills.js        通用答题方法（全年级共用）
data/7a.js            七上：单元轴、20 课知识卡、考试信息、大事年表、第一/之最
data/7a-papers.js     七上：6 套上海各区期末真题
data/7a-drill.js      七上：闪电闯关题库
data/7a-special.js    七上：材料题专项训练（18 题，含材料与参考答案）
resources/            本地教辅 PDF（不入库，见 .gitignore）
```

## 数据契约（扩展 7下 / 8上 / 8下 只需加数据，不改代码）

册次注册（`data/registry.js`）：

```js
{ id:'8a', name:'八年级上册', short:'8上', grade:8, term:'上',
  status:'ready',                       // soon 时页面显示“待补”，不可切入
  exam:{ form:'开卷', full:30, minutes:40, rule:'只允许携带教科书' },
  scope:'中国近代史：鸦片战争 → 新中国成立' }
```

分册内容（`data/8a.js` → 挂到 `window.HIST_DATA['8a']`）：

| 字段 | 作用 |
| --- | --- |
| `units[]` | `{no, title, feature, color}` 单元轴；`feature` 用于“时代特征速配” |
| `lessons[]` | `{id, unit, no, title, tags[], points[[小标题, 结论句]]}` |
| `examInfo` | `{full, minutes, form, rule, structure[], skills[]}` |
| `timeline[]` | `{t, e, u}` 大事年表，`u` 关联单元号 |
| `fastFacts[]` | `{k, v}` “第一 / 之最”速记 |
| `papers[]` | 见下 |
| `drill[]` | `{q, opts[], a, ex, tag}` 单选闯关题 |
| `special` | 材料题专项训练（见下） |
| `review` | 复习资料/速查图册：`{ title, source, note, groups:[{ title, sub, items:[{ id, short, src, cap, desc }] }] }`，图片放 `assets/img/review/`，点击可放大 |

材料题专项训练（`data/7a-special.js`）：

```js
special = {
  title: '材料题专项训练', source: '《上海七年级上册历史材料题专题》18 题', note: '页面导语',
  items: [{
    id: 'sp01', theme: '史前 · 文明起源', title: '新石器时代——中华文明的奠基',
    materials: [{ h: '材料一', t: '正文，\\n 换行' }],
    qs: [{ q: '（1）设问', a: '参考答案，\\n 换行' }],
  }],
}
```

页面按 `items` 顺序渲染题卡，每个设问自带「看参考答案」开关（不依赖 localStorage，纯对照自评）。

试卷与题目：

```js
{ id:'pd2025', title, district, year, source, note,
  meta:{ full:30, minutes:40, form:'开卷' },
  groups:[{ title:'一、科技文化成就（9分）', intro:'材料导语',
            figCols:3,                        // 可选：材料图列数
            figs:[{ src:'assets/img/xx/a.jpg', cap:'材料一 何尊' }],   // 可选：材料图
            qs:[ ... ] }] }
```

| 题型 | 字段 |
| --- | --- |
| `mcq` 单选 | `{type, q, opts[], a:索引, ex, optFigs?[]}`；`optFigs` 与 `opts` 等长，给选项配图（如方位示意图、史料书影） |
| `judge` 判断 | `{type, q, items:[{s, a:true/false, ex}]}` |
| `order` 时序 | `{type, q, items:[{k:'A', label}], a:['B','D',...], ex}` |
| `open` 材料简答 | `{type, q, ans, points[], ex?, score}` |

图片字段（组级 `g.figs` 或题级 `q.figs` 均可，`figCols` 控制列数，默认 3；只放 1 张图时自动单列）：

```js
figs: [{ src:'assets/img/mh/q1-1-hezun.jpg', cap:'材料一 何尊', wide:false }],
optFigs: ['assets/img/ly/q5-a.jpg', 'assets/img/ly/q5-b.jpg']   // mcq 的图片选项
```

`src` 为相对站点根目录的路径，目前 6 套卷均已配图，存放于 `assets/img/{pd,ly,hn,mh,js,mock}/`（均从对应原卷 PDF 提取压缩）。材料图点击可放大查看。

新增题型：在 `assets/app.js` 的 `qCard()` 加一个分支即可，其余部分（进度、自评、重做）自动生效。

## 新增一册的四步

1. `data/registry.js` 里把对应册次改成 `status:'ready'` 并填 `exam`、`scope`。
2. 新建 `data/8a.js`、`data/8a-papers.js`、`data/8a-drill.js`（可先只有 `units` + `lessons`）。
3. `index.html` 底部按顺序引入这三个文件。
4. 打开页面 → 顶部册次切换即可看到新册内容。

## 本地运行

直接双击 `index.html`（无构建、无依赖），或：

```bash
python3 -m http.server 8788
# http://127.0.0.1:8788
```

作答记录与闯关最高分保存在浏览器 `localStorage`，键名 `hist_open_book_v1`，按册次隔离。

## 素材说明

`resources/` 内为本地购买/收集的教辅与真题 PDF，仅用于整理题目，**不纳入仓库**（`.gitignore` 已排除）。站点中的题目文本为整理后的教学用途内容，解析为站点自撰。
