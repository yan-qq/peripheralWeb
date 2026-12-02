const fs = require('fs');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  Header, Footer, AlignmentType, LevelFormat, TableOfContents,
  HeadingLevel, BorderStyle, WidthType, ShadingType, PageNumber, PageBreak,
} = require('docx');

const FONT = 'Microsoft YaHei';
const CW = 9638; // A4 (11906) - left/right margins (1134 x 2)
const border = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };
const borders = { top: border, bottom: border, left: border, right: border };

const numberingConfigs = [{
  reference: 'bullets',
  levels: [{
    level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT,
    style: { paragraph: { indent: { left: 600, hanging: 300 } } },
  }],
}];
let listSeq = 0;

const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const h2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const h3 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(t)] });
const p = (t, opts = {}) => new Paragraph({ spacing: { after: 120, line: 320 }, children: [new TextRun({ text: t, size: 21, ...opts })] });
const tip = (t) => new Paragraph({ spacing: { before: 80, after: 160, line: 300 }, children: [new TextRun({ text: '提示：', bold: true, size: 21, color: '1F4E79' }), new TextRun({ text: t, size: 21, color: '444444' })] });
const warn = (t) => new Paragraph({ spacing: { before: 80, after: 160, line: 300 }, children: [new TextRun({ text: '注意：', bold: true, size: 21, color: 'C00000' }), new TextRun({ text: t, size: 21, color: '444444' })] });

const bullet = (t) => new Paragraph({ numbering: { reference: 'bullets', level: 0 }, spacing: { after: 60, line: 300 }, children: [new TextRun({ text: t, size: 21 })] });

function steps(items) {
  const ref = `s${listSeq++}`;
  numberingConfigs.push({
    reference: ref,
    levels: [{
      level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
      style: { paragraph: { indent: { left: 720, hanging: 360 } } },
    }],
  });
  return items.map((t) => new Paragraph({
    numbering: { reference: ref, level: 0 },
    spacing: { after: 80, line: 300 },
    children: [new TextRun({ text: t, size: 21 })],
  }));
}

function cell(text, width, head = false) {
  const lines = String(text == null ? '' : text).split('\n');
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: head ? { fill: 'D9EAF7', type: ShadingType.CLEAR } : undefined,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    verticalAlign: 'center',
    children: lines.map((line) => new Paragraph({
      spacing: { after: 0, line: 280 },
      children: [new TextRun({ text: line, size: head ? 20 : 20, bold: head })],
    })),
  });
}

function table(headers, rows, widths) {
  const w = widths || headers.map(() => Math.floor(CW / headers.length));
  const fix = w.slice();
  fix[fix.length - 1] = CW - fix.slice(0, -1).reduce((a, b) => a + b, 0);
  return new Table({
    width: { size: CW, type: WidthType.DXA },
    columnWidths: fix,
    rows: [
      new TableRow({ tableHeader: true, children: headers.map((hd, i) => cell(hd, fix[i], true)) }),
      ...rows.map((r) => new TableRow({ children: r.map((v, i) => cell(v, fix[i])) })),
    ],
  });
}

const children = [];

/* ---------------- 封面 ---------------- */
children.push(
  new Paragraph({ spacing: { before: 2200, after: 200 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: '二手外设与客制化键盘', size: 52, bold: true, color: '1F4E79' })] }),
  new Paragraph({ spacing: { after: 300 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: '进销存系统', size: 52, bold: true, color: '1F4E79' })] }),
  new Paragraph({ spacing: { after: 900 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: '使 用 说 明 书', size: 40, bold: true })] }),
  table(['项目', '内容'], [
    ['文档版本', 'V1.0'],
    ['编制日期', '2026 年 11 月 21 日'],
    ['适用系统', 'peripheral-web 网页端'],
    ['适用对象', '收购员、质检维修员、组装师傅、销售客服、仓库管理员、管理员'],
  ], [2400, 7238]),
  new Paragraph({ spacing: { before: 1000 }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: '收购 · 质检 · 组装 · 库存 · 销售 · 追溯', size: 22, color: '666666' })] }),
  new Paragraph({ children: [new PageBreak()] }),
);

/* ---------------- 目录 ---------------- */
children.push(
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: '目  录', size: 32, bold: true })] }),
  new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: '（在 Word 中打开后，右键目录选择“更新域”可刷新页码）', size: 18, color: '888888' })] }),
  new TableOfContents('目录', { hyperlink: true, headingStyleRange: '1-3' }),
  new Paragraph({ children: [new PageBreak()] }),
);

/* ---------------- 1 系统概述 ---------------- */
children.push(h1('1  系统概述'));
children.push(h2('1.1  系统简介'));
children.push(p('本系统面向二手外设与客制化键盘经营场景，覆盖从收货、验机、维修翻新、BOM 组装、多仓库存、渠道销售到售后退货的全流程。系统以“单据驱动库存、序列号贯穿生命周期”为核心设计：任何库存变动都必须有对应单据支撑，任何一台整机都可以通过序列号回溯其完整业务轨迹。'));
children.push(p('系统网页端采用左侧分组菜单导航，顶部提供面包屑、刷新与账号操作；列表页统一支持条件查询、分页、导出与详情查看。'));

children.push(h2('1.2  管理对象'));
children.push(table(['对象类型', '典型商品', '管理方式', '成本核算'], [
  ['整机单品', '二手键盘、鼠标、耳机、手柄、显示器等', '一物一码，按序列号建档，记录成色、故障、实拍图', '收购价 + 分摊运费 + 维修配件成本'],
  ['配件散件', '轴体、键帽、PCB、定位板、卫星轴、线材、外壳等', '按 SKU + 数量管理，支持按颗/按套出入库', '按入库单价加权平均'],
  ['客制成品', '按配列定制的组装键盘（60/65/75/87/98 等）', '由组装单产出，生成独立序列号并保留 BOM 版本', 'BOM 配件成本 + 组装人工成本'],
], [1500, 2800, 2800, 2538]));

children.push(h2('1.3  角色与职责'));
children.push(table(['角色', '主要职责', '关键权限'], [
  ['收购员 purchaser', '登记回收商品、拍摄实拍图、记录成色与故障、录入收购价', '新增/提交收购单，查看本人收购记录，不可改售价'],
  ['质检维修员 qc_repairer', '验机判定、更新成色故障、开维修工单、判定拆件或报废', '质检单、维修单、拆件单、报废单'],
  ['组装师傅 assembler', '调用 BOM 配方、领料组装、成品入库、按客户要求拆件改配', '组装单、拆装单、配件领用'],
  ['销售客服 sales', '销售开单、渠道定价、扫码出库、登记买家、受理退货', '销售单、退货单、预定锁单；不可改收购成本'],
  ['仓库管理员 keeper', '库存调拨、库位维护、盘点、报损、条码打印', '调拨单、盘点单、库存调整'],
  ['管理员 admin', '基础资料、权限配置、成本利润查看、报表导出、审批与冲红', '全部数据与配置权限'],
], [2100, 4200, 3338]));
children.push(tip('登录账号所属角色决定可见菜单与可操作按钮。成本、毛利等敏感字段仅管理员及授权角色可见。'));

children.push(h2('1.4  业务主流程'));
children.push(...steps([
  '收购收货并录入收购单，审核通过后商品进入待检仓（不是可售仓）。',
  '质检员对待检商品验机，判定为良品可售、待维修、待拆件或直接报废。',
  '故障品创建维修工单，领用配件并结单；修复后复检回流可售仓。',
  '无法修复的商品创建拆件单（配件回库）或报废单（计入损耗）。',
  '销售开单时整机按序列号锁定、配件按数量扣减；付款后扫码出库。',
  '发生退货时生成退货单，按退回后状态重新入库、转维修、转拆件或报废。',
]));
children.push(p('并行支线一：散件收购按 SKU 直接入配件仓；并行支线二：依据 BOM 配方领料组装为客制成品后入库销售。'));

/* ---------------- 2 快速开始 ---------------- */
children.push(h1('2  快速开始'));
children.push(h2('2.1  登录与退出'));
children.push(...steps([
  '打开浏览器访问系统地址，进入登录页（默认演示账号 admin / admin123）。',
  '输入账号与密码，点击“登录”。首次部署若用户表为空，系统会自动创建 admin 账号，登录后请立即修改密码。',
  '登录成功后自动进入工作台；JWT 有效期为 24 小时，过期需重新登录。',
  '点击右上角头像下拉菜单可进入“个人中心”修改密码，或选择“退出登录”。',
]));
children.push(warn('演示账号仅供初始体验。正式使用请在“基础资料与设置 → 用户管理”中按岗位创建账号并分配角色。'));

children.push(h2('2.2  界面导航'));
children.push(bullet('左侧菜单按业务分为 9 个分组：工作台、收购管理、质检与维修、组装与 BOM、库存管理、销售与售后、档案管理、单据与追溯、报表中心、基础资料与设置。'));
children.push(bullet('点击分组标题展开/收起子菜单；点击子菜单项跳转对应页面。'));
children.push(bullet('顶部显示当前页面面包屑与角色标签，右侧提供“刷新当前页”按钮。'));
children.push(bullet('页面内的“刷新”按钮重新读取列表或详情数据，不会清空已填写条件。'));

children.push(h2('2.3  通用操作'));
children.push(table(['操作', '说明'], [
  ['查询', '在列表页顶部输入条件后点击“查询”；条件之间为“与”关系。日期字段使用起止区间。'],
  ['重置', '清空当前查询条件，恢复默认列表。'],
  ['分页', '列表底部切换页码与每页条数；大数据量请使用条件缩小范围。'],
  ['导出', '列表右上角“导出”按钮按当前条件导出 CSV 表格。'],
  ['详情/编辑', '表格行内“详情”“编辑”链接进入对应业务单据；部分单据仅允许查看。'],
  ['扫码', '待检队列、整机库存、销售出库、追溯页的序列号输入框支持 USB / 蓝牙扫码枪，扫描后回车即可定位。'],
], [1800, 7838]));

/* ---------------- 3 业务流程操作 ---------------- */
children.push(h1('3  业务流程操作指南'));

children.push(h2('3.1  收购管理'));
children.push(h3('3.1.1  整机收购开单'));
children.push(p('路径：收购管理 → 收购单列表 → 新建（或菜单“收购开单”）。'));
children.push(...steps([
  '填写单据信息：卖家名称/店铺、收购来源（个人上门/到店出售/同行批量）、收购时间、收购员。',
  '在“商品明细”中添加整机行，选择商品档案，逐台填写成色、故障标签、外观瑕疵描述、收购单价。',
  '上传验机实拍图（可多选），图片随明细保存，后续在详情与追溯页可回看。',
  '如有运费或交通费，填写“附加费用”与费用说明，并选择按件数或按金额分摊。',
  '填写备注后点击“保存草稿”或“保存并提交审核”。',
  '保存成功后自动跳转单据详情页，可查看单据号与分摊后的入账成本。',
]));
children.push(table(['字段', '是否必填', '说明'], [
  ['卖家名称', '必填', '可自动带出历史卖家档案'],
  ['收购来源', '必填', '个人上门 / 到店出售 / 同行批量'],
  ['商品明细', '至少 1 行', '整机数量强制为 1；故障标签整机必填'],
  ['成色', '整机必填', '99新/95新/9新/85新/8新/故障机，可在字典中维护'],
  ['故障标签', '整机必填', '按键失灵、轴体连击、灯效异常等；无故障也需选择一项并在瑕疵描述中说明'],
  ['附加费用与分摊', '有费用时必填', '按件数或按金额比例分摊到各明细'],
], [1900, 1400, 6338]));
children.push(tip('整机收购价不做整单统一定价，请逐台填写。审核通过后系统自动生成全局唯一序列号，商品进入待检仓。'));

children.push(h3('3.1.2  提交审核与审核入库'));
children.push(p('单据状态流转：草稿 draft → 待审核 pending → 已审核 audited；草稿/待审核可冲红为 void。'));
children.push(bullet('在列表或详情页点击“提交审核”，单据进入待审核。'));
children.push(bullet('审核通过后：附加费用按所选方式分摊；配件按加权平均成本入配件仓；整机生成序列号并以“待检”状态进入待检仓；卖家累计收购金额同步累加。'));
children.push(bullet('已审核单据不可直接修改或删除；如需更正须由管理员通过“单据与追溯 → 冲红单”处理。'));
children.push(warn('收购单接口不支持原位修改。菜单中的参照开单页会载入原单信息供参考，保存后生成一张新的草稿单。'));

children.push(h3('3.1.3  散件收购入库'));
children.push(p('路径：收购管理 → 散件收购入库。按 SKU 录入配件、数量与入库单价；审核通过后自动按加权平均成本计入配件库存。同一 SKU 可多行录入不同批次单价。'));

children.push(h2('3.2  质检与维修'));
children.push(h3('3.2.1  待检队列与扫码'));
children.push(p('路径：质检与维修 → 待检队列。列表展示收购审核后进入待检仓的整机。可直接在输入框扫描或输入序列号后回车，进入该单品的质检单页面。'));

children.push(h3('3.2.2  质检单'));
children.push(p('在待检商品详情页点击“验机”，填写验收结论、修正成色、判定流向、质检人与质检时间，并可补充故障描述与备注。'));
children.push(table(['验收结论', '判定流向', '后续动作'], [
  ['合格 pass', '转入可售', '商品状态变为“良品可售”，进入可售仓，可被销售单选取'],
  ['不合格 fail', '转入维修', '状态变为“待维修”，需在维修工单列表中建单'],
  ['不合格 fail', '转入拆件', '状态变为“待拆件”，由仓库管理员登记拆件单'],
  ['不合格 fail', '直接报废', '状态变为“已报废”，进入报废仓并计入损耗'],
], [1700, 1700, 6238]));

children.push(h3('3.2.3  维修工单'));
children.push(p('路径：质检与维修 → 维修单列表 → 新建维修工单。仅“待维修”设备可建单。'));
children.push(...steps([
  '选择待维修设备，填写故障描述与计划维修项目，创建工单后设备进入“维修中”。',
  '在工单详情页点击“结单”，选择维修结果（修复完成/无法修复/建议拆件），填写工时费。',
  '在“更换配件领用”中选择配件与数量；结单时系统按加权平均价扣减配件库存，并将耗材成本计入整机成本。',
  '提交结单后工单状态变为“已结单”，修复完成的商品经复检转入可售仓。',
]));

children.push(h3('3.2.4  拆件单与报废单'));
children.push(bullet('拆件单：路径为待检队列/库存中选中设备后进入拆件单，登记产出配件与数量。提交后配件按账面成本回库，原序列号标记为“已拆解”并退出库存，报废部分计入损耗。已锁定设备禁止拆件。'));
children.push(bullet('报废单：路径“质检与维修 → 报废单”。登记报废对象（整机或配件）、报废原因、残值与经办人。账面成本计入损耗统计，不混入销售成本。'));

children.push(h2('3.3  BOM 组装与拆装'));
children.push(h3('3.3.1  BOM 配方'));
children.push(p('路径：组装与 BOM → BOM 配方 → 新建配方。填写配方编码、名称、版本、产出成品（客制成品类型）、标准人工费与兼容说明，并绑定物料清单（配件 SKU、用量、单位、说明）。配方支持多版本，历史组装单保留当时的配方快照。'));
children.push(tip('物料与配列适配关系由服务端校验，避免配列不匹配的物料被错误领用。停用后的配方不可用于新建组装单。'));

children.push(h3('3.3.2  组装开单'));
children.push(p('路径：组装与 BOM → 组装开单。'));
children.push(...steps([
  '选择启用中的 BOM 配方，系统自动带出物料清单与标准人工费。',
  '填写组装师傅、组装时间、批次号；人工费留空则取配方标准值。',
  '可填写客户定制要求（如换轴、换键帽）。',
  '点击“确认组装入库”。系统校验库存，不足时提示缺料明细；成功后扣减配件库存、生成客制成品序列号并记录成本。',
]));

children.push(h3('3.3.3  客制逆向拆装'));
children.push(p('路径：组装与 BOM → 拆装单。用于客户改配、换轴等场景。选择可售状态的客制成品，登记拆出配件与数量，提交后成品库存扣减、配件回库，成本差额记入单品调整记录。'));

children.push(h2('3.4  库存管理'));
children.push(table(['页面', '用途'], [
  ['整机库存', '序列号视图，查看成色、故障、成本、仓位、库位、状态与锁定标记；点击“追溯”查看全生命周期。'],
  ['配件库存', 'SKU 视图，查看可用/锁定数量、加权平均成本、库存水位与补货预警。'],
  ['库存预警', '配件低于阈值提示补货；整机超期入库按库龄列出呆滞库存。'],
  ['调拨单', '在待检仓、可售仓、维修仓、配件仓、报废仓之间流转，记录调出/调入仓与经手人。'],
  ['盘点单', '按仓位录入账面数量、实盘数量与差异原因；管理员审核后调整账面库存。'],
  ['库位管理', '按货架编号分组查看设备，支持调整库位，适配工作室式小仓储。'],
  ['条码打印', '选择整机序列号或配件 SKU，批量生成可打印标签，用于扫码入库、出库与盘点。'],
], [1900, 7738]));
children.push(warn('所有库存变动必须由单据驱动，禁止手工直接修改库存数量。整机序列号严禁负库存；配件负库存需管理员开启系统参数并留痕。'));

children.push(h2('3.5  销售与售后'));
children.push(h3('3.5.1  销售开单'));
children.push(p('路径：销售与售后 → 销售开单。'));
children.push(...steps([
  '选择买家与销售渠道（闲鱼、抖音小店、抖音直播、微信私域、线下门店、同行批发），可填写外部订单号。',
  '在商品明细中添加整机或配件：整机按序列号选取，配件按 SKU 与数量录入。整机选取后即刻锁定。',
  '逐项填写单价，系统实时计算商品总额、优惠、应收净额、成本、毛利与毛利率。',
  '填写实收金额与售后备注；若毛利为负，提交时需管理员授权并留痕。',
  '点击“创建销售单并锁单”；如需先收款后发货，点击“创建预定单（先收款后发货）”。',
]));
children.push(tip('销售客服可看到成本用于定价参考，但不可修改收购成本。同一序列号被锁定后，其他渠道无法重复出库和开单。'));

children.push(h3('3.5.2  扫码出库'));
children.push(p('在销售单详情页，状态为“已锁定”时显示扫码出库区。扫描或输入整机序列号后点击“确认出库”，核销锁定并更新为“已出库”；配件按拣货数量扣减。'));

children.push(h3('3.5.3  预定锁单与退货'));
children.push(bullet('预定锁单：销售与售后 → 预定锁单，集中查看仍处锁定状态的销售单，点击“去发货”进入出库流程。'));
children.push(bullet('退货单：销售与售后 → 退货单。选择已出库的原销售单，录入退货明细与退款金额，指定退回去向（重新入库/转维修/转拆件/报废）。退回整机沿用原序列号，历史链路继续累积。'));

children.push(h2('3.6  卖家与买家档案'));
children.push(bullet('卖家档案：记录店铺名、联系方式、累计收购金额与“需留意”标记，供收货前查询；对隐瞒故障、虚报成色的卖家应做标记。'));
children.push(bullet('买家档案：记录联系方式、累计购买金额、常用配列与轴体偏好，用于私域复购与售后跟踪。'));
children.push(bullet('两类档案均支持新增、编辑、搜索与导出。'));

children.push(h2('3.7  单据中心与全链路追溯'));
children.push(h3('3.7.1  单据中心'));
children.push(p('路径：单据与追溯 → 单据中心。页面顶部选择单据类型（收购、质检、维修、组装、拆件、调拨、盘点、报废、销售、退货），下方统一检索该类型单据，并提供预览、打印与 PDF 导出入口。'));
children.push(p('已审核单据不得直接删除或修改，须由管理员在“冲红单”中登记更正。'));

children.push(h3('3.7.2  序列号追溯（关键验收项）'));
children.push(p('路径：单据与追溯 → 序列号追溯，或从整机库存/销售详情/报表点击序列号进入。输入或扫描整机序列号后，页面分两部分展示：'));
children.push(bullet('单品档案：序列号、商品名称、对象类型、成色、收购来源与卖家、收购成本、维修追加成本、当前仓位与库位、锁定状态、BOM 版本、外观瑕疵、故障标签与验机实拍图。'));
children.push(bullet('生命周期时间线：按时间顺序展示收购、质检、维修、组装/拆件、调拨、销售、退货、报废等单据，包含单据号、时间、操作人、动作与详情说明。'));
children.push(tip('退回、维修或拆件不会重新建档，同一序列号始终共用一条追溯链路。'));

children.push(h2('3.8  报表中心'));
children.push(table(['报表', '内容', '常用筛选'], [
  ['经营汇总', '区间内收购额、销售额、实收款、退款额、毛利、毛利率、维修耗材、组装人工与报废损失', '日期区间'],
  ['单品利润', '逐台列出成本、销售额、净利润，可跳转序列号追溯', '日期区间'],
  ['库存价值', '当前整机与配件成本合计、库存数量及呆滞库存清单', '—'],
  ['渠道分析', '各渠道订单数、销售额、毛利贡献与毛利率', '日期区间'],
  ['商品排行', '按品类统计销量与销售额（降序）', '日期区间'],
  ['经营流水', '按日或按月汇总收入、支出、退款与净流入', '日期区间 + 粒度'],
], [1600, 5600, 2438]));
children.push(p('所有报表均支持“导出表格”，导出文件为 CSV，可用 Excel 打开。'));

children.push(h2('3.9  基础资料与系统设置'));
children.push(table(['页面', '主要维护内容'], [
  ['商品分类', '分类编码（同时作为序列号前缀）、名称、对象类型、排序与启停'],
  ['品牌库', '品牌编码、名称与备注'],
  ['成色字典', '99新、95新等成色档位的编码、显示名与启停'],
  ['故障标签字典', '按键失灵、轴体连击等故障标签，用于按故障类型统计返修率'],
  ['渠道管理', '销售渠道与加价模板百分比'],
  ['仓库管理', '待检仓、可售仓、维修仓、配件仓、报废仓及库区位置'],
  ['商品档案', '三类商品的编码、名称、品牌、规格、参考价与库存预警阈值'],
  ['用户管理', '账号、姓名、角色、手机号与启停；密码重置由管理员操作'],
  ['角色与权限', '业务角色的菜单与动作授权（全量覆盖），需与登录角色区分'],
  ['单据编号规则', '各类单据前缀与编号格式说明'],
  ['系统参数', '配件负库存开关与整机呆滞天数阈值'],
  ['操作日志', '文件记录审计信息；完整业务日志需后端独立接口支持'],
], [1900, 7738]));

/* ---------------- 4 业务规则 ---------------- */
children.push(h1('4  业务规则与注意事项'));
children.push(...steps([
  '成本计算：二手整机成本 = 收购价 + 分摊运费 + 维修配件成本；客制成品成本 = BOM 配件成本 + 组装人工成本；拆件回库配件按拆解时点账面成本入账。',
  '单据驱动库存：所有库存变动必须有对应单据，维修换件、组装领料、拆件回库均通过单据完成。',
  '序列号生命周期：同一序列号共用一条链路；已报废或已拆解的序列号不得再次入库。',
  '负库存控制：整机严禁负库存；配件负库存需管理员授权开启，每笔留痕并在报表单独列示，补货后自动冲抵。',
  '报废与损耗：报废单独登记原因与残值，账面成本计入损耗，不混入正常销售成本。',
  '价格与权限隔离：收购成本仅管理员可查看修改；销售开单可见成本但不可改；低于成本出货需管理员授权并留痕。',
  '已审核单据不可直接删除，须通过冲红单更正；单据创建、修改、审核、冲红均记录操作人与时间。',
]));
children.push(tip('扫码枪使用：在支持扫码的输入框中直接扫描，条码内容会填入输入框；按回车触发定位或出库。无需额外驱动配置。'));

/* ---------------- 5 常见问题 ---------------- */
children.push(h1('5  常见问题'));
children.push(table(['问题', '处理方式'], [
  ['点击左侧菜单没有反应', '确认点击的是子菜单项而非分组标题；分组标题只负责展开/收起。若仍无效，请刷新页面或重新登录。'],
  ['提示“用户名或密码错误”', '检查账号与密码；账号被禁用会提示 403，请联系管理员恢复。'],
  ['销售单选不到某台设备', '设备必须处于“良品可售”且未被锁定；待检、维修中或已售出的设备不可选取。'],
  ['组装提交提示缺料', '按提示的配件 SKU 与数量补充库存，或拆分为多批次组装。'],
  ['收购单保存后想修改', '当前接口不支持原位修改；可打开“参照原单开新单”页面，系统会带入原单信息并生成新草稿。'],
  ['库存数量与实物不一致', '通过“盘点单”录入账面与实盘数量，填写差异原因，提交后由管理员审核调整。'],
  ['追溯页没有时间线记录', '确认输入的序列号完整正确；未产生业务单据的新建序列号可能暂无链路记录。'],
], [2600, 7038]));

/* ---------------- 附录 ---------------- */
children.push(h1('附录 A  菜单路径速查表'));
children.push(table(['一级菜单', '页面', '路由'], [
  ['工作台', '工作台', '/dashboard'],
  ['收购管理', '收购单列表 / 收购开单 / 散件收购入库', '/purchase、/purchase/create、/purchase/parts'],
  ['质检与维修', '待检队列 / 维修单列表 / 报废单', '/inspection/pending、/repair、/scrap'],
  ['组装与 BOM', 'BOM 配方 / 组装单列表 / 组装开单 / 拆装单', '/bom、/assembly、/assembly/create、/assembly/dismantle/create'],
  ['库存管理', '整机 / 配件 / 预警 / 调拨 / 盘点 / 库位 / 条码', '/inventory/*'],
  ['销售与售后', '销售单 / 销售开单 / 预定锁单 / 退货单', '/sales、/sales/create、/sales/reserve、/sales/return'],
  ['档案管理', '卖家档案 / 买家档案', '/contacts/sellers、/contacts/buyers'],
  ['单据与追溯', '单据中心 / 序列号追溯 / 冲红单', '/docs、/trace、/docs/red-letter'],
  ['报表中心', '经营汇总 / 单品利润 / 库存价值 / 渠道 / 排行 / 流水', '/report/*'],
  ['基础资料与设置', '各类基础资料、用户权限与系统参数', '/settings/*'],
], [1900, 4200, 3538]));

children.push(h1('附录 B  单据编号与常用枚举'));
children.push(table(['单据', '前缀', '示例'], [
  ['收购单', 'CG', 'CG20261119000123'],
  ['质检单', 'ZJ', 'ZJ20261119000123'],
  ['维修单', 'WX', 'WX20261119000123'],
  ['组装单', 'ZZ', 'ZZ20261119000123'],
  ['拆件单', 'CJ', 'CJ20261119000123'],
  ['调拨单', 'DB', 'DB20261119000123'],
  ['盘点单', 'PD', 'PD20261119000123'],
  ['报废单', 'BF', 'BF20261119000123'],
  ['销售单', 'XS', 'XS20261119000123'],
  ['退货单', 'TH', 'TH20261119000123'],
], [2400, 1800, 5438]));
children.push(p('整机序列号规则：分类编码（整机默认 DEV、客制成品默认 CK）+ 日期 + 随机串，全局唯一。'));

children.push(h1('附录 C  状态对照表'));
children.push(table(['对象', '状态（显示名 / 代码）'], [
  ['单据', '草稿 draft / 待审核 pending / 已审核 audited / 已冲红 void'],
  ['整机单品', '待检 pending_qc / 待维修 pending_repair / 维修中 repairing / 良品可售 saleable / 待拆件 pending_disasm / 已拆解 disassembled / 已报废 scrapped / 已售出 sold / 已退货 returned'],
  ['销售出库', '已锁定 locked / 已出库 shipped / 已退货 returned / 已关闭 closed'],
  ['维修工单', '维修中 repairing / 已结单 finished'],
], [1800, 7838]));

/* ---------------- 文档 ---------------- */
const doc = new Document({
  styles: {
    default: {
      document: {
        run: { font: FONT, size: 21 },
        paragraph: { spacing: { line: 320 } },
      },
    },
    paragraphStyles: [
      {
        id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 32, bold: true, font: FONT, color: '1F4E79' },
        paragraph: { spacing: { before: 320, after: 200 }, outlineLevel: 0 },
      },
      {
        id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 26, bold: true, font: FONT, color: '2E5F8A' },
        paragraph: { spacing: { before: 240, after: 140 }, outlineLevel: 1 },
      },
      {
        id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { size: 23, bold: true, font: FONT, color: '333333' },
        paragraph: { spacing: { before: 180, after: 100 }, outlineLevel: 2 },
      },
    ],
  },
  numbering: { config: numberingConfigs },
  sections: [{
    properties: {
      page: {
        size: { width: 11906, height: 16838 },
        margin: { top: 1440, right: 1134, bottom: 1440, left: 1134 },
      },
    },
    headers: {
      default: new Header({
        children: [new Paragraph({
          spacing: { after: 60 },
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '1F4E79', space: 4 } },
          children: [new TextRun({ text: '二手外设与客制化键盘进销存系统 · 使用说明书', size: 18, color: '666666' })],
        })],
      }),
    },
    footers: {
      default: new Footer({
        children: [new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new TextRun({ text: '第 ', size: 18, color: '666666' }),
            new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '666666' }),
            new TextRun({ text: ' 页', size: 18, color: '666666' }),
          ],
        })],
      }),
    },
    children,
  }],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync('d:/Project/react/peripheral/peripheral-web/docs/二手外设与客制化键盘进销存系统-使用说明书.docx', buffer);
  console.log('OK');
});
