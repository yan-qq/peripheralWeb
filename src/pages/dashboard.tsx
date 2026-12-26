import React, { useEffect, useState } from 'react';
import { Button, DatePicker, Empty, Select, Spin, Tag, Tooltip, Typography } from 'antd';
import {
  AppstoreOutlined, ShoppingCartOutlined, ToolOutlined, InboxOutlined, WarningOutlined,
  AuditOutlined, BarChartOutlined, DatabaseOutlined, BuildOutlined, DeleteOutlined,
  QuestionCircleOutlined, ArrowRightOutlined, ReloadOutlined, ClockCircleOutlined,
  FundOutlined, FileTextOutlined, LineChartOutlined, ThunderboltOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { history } from 'umi';
import { eq, formatDate, formatMoney, pageQuery, request } from '@/utils/request';
import './dashboard.css';

const { Text } = Typography;

const TipIcon = ({ tip }: { tip: string }) => (
  <Tooltip title={tip}>
    <QuestionCircleOutlined style={{ color: '#94a3b8', fontSize: 12, cursor: 'help' }} />
  </Tooltip>
);

type RangeKey = 'today' | 'week' | 'month' | 'lastMonth' | 'custom';

type Metric = {
  title: string;
  value: any;
  prefix?: string;
  suffix?: string;
  precision?: number;
  color: string;
  tip: string;
};

const rangeOptions = [
  { label: '今日', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '上月', value: 'lastMonth' },
  { label: '自定义', value: 'custom' },
];

const quickLinks = [
  { title: '收购开单', desc: '登记回收商品', icon: <ShoppingCartOutlined />, color: '#1677ff', tint: '#e8f2ff', path: '/purchase/create' },
  { title: '待检队列', desc: '验机判定流向', icon: <AuditOutlined />, color: '#722ed1', tint: '#f3ebff', path: '/inspection/pending' },
  { title: '组装开单', desc: '按 BOM 领料装配', icon: <BuildOutlined />, color: '#13c2c2', tint: '#e6fafa', path: '/assembly/create' },
  { title: '销售开单', desc: '选品锁单出库', icon: <AppstoreOutlined />, color: '#52c41a', tint: '#eaf8e8', path: '/sales/create' },
  { title: '序列号追溯', desc: '查看全生命周期', icon: <DatabaseOutlined />, color: '#fa8c16', tint: '#fff3e6', path: '/trace' },
  { title: '经营报表', desc: '毛利与库存分析', icon: <BarChartOutlined />, color: '#eb2f96', tint: '#fdebf5', path: '/report/summary' },
];

const flowSteps = [
  { title: '收购审核通过', desc: '商品进入待检仓，尚未进入可售库存', color: '#1677ff', tint: '#e8f2ff' },
  { title: '质检判定', desc: '良品转可售；故障品转维修；无修复价值转拆件或报废', color: '#fa8c16', tint: '#fff3e6' },
  { title: '组装成品', desc: '按 BOM 自动扣减配件库存并生成客制序列号', color: '#13c2c2', tint: '#e6fafa' },
  { title: '销售开单', desc: '整机序列号即时锁定，付款后扫码出库，杜绝重复售出', color: '#52c41a', tint: '#eaf8e8' },
  { title: '序列号追溯', desc: '任一环节均可查看完整单据链路（关键验收项）', color: '#64748b', tint: '#f1f5f9' },
];

const weekNames = ['日', '一', '二', '三', '四', '五', '六'];

function resolveRange(key: RangeKey, custom: [Dayjs, Dayjs]): [Dayjs, Dayjs] {
  switch (key) {
    case 'today': return [dayjs().startOf('day'), dayjs().endOf('day')];
    case 'week': {
      const daysFromMonday = (dayjs().day() + 6) % 7;
      return [dayjs().subtract(daysFromMonday, 'day').startOf('day'), dayjs().endOf('day')];
    }
    case 'lastMonth': {
      const last = dayjs().subtract(1, 'month');
      return [last.startOf('month'), last.endOf('month')];
    }
    case 'custom': return custom;
    default: return [dayjs().startOf('month'), dayjs().endOf('day')];
  }
}

const timeText = (d: Dayjs) => d.format('YYYY-MM-DDTHH:mm:ss+08:00');

function formatMetricValue(value: any, precision?: number) {
  if (typeof value === 'string') return value;
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '--';
  const p = precision === undefined ? 2 : precision;
  return num.toLocaleString('zh-CN', { minimumFractionDigits: p, maximumFractionDigits: p });
}

export default function Dashboard() {
  const user = (() => { try { return JSON.parse(localStorage.getItem('peripheral_user') || '{}'); } catch { return {}; } })();
  const isAdmin = user?.role === 'admin';

  const [rangeKey, setRangeKey] = useState<RangeKey>('month');
  const [customRange, setCustomRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs()]);
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(dayjs());
  const [counts, setCounts] = useState<any>({
    pendingQc: 0, pendingRepair: 0, locked: 0, warn: 0, pendingDisasm: 0, saleable: 0,
  });
  const [summary, setSummary] = useState<any>(null);
  const [stockValue, setStockValue] = useState<any>(null);
  const [flowStats, setFlowStats] = useState<any[]>([]);
  const [warnList, setWarnList] = useState<any[]>([]);
  const [recentDocs, setRecentDocs] = useState<any[]>([]);
  const [salesQty, setSalesQty] = useState(0);
  const [purchaseCount, setPurchaseCount] = useState(0);
  const [pendingSaleAmount, setPendingSaleAmount] = useState(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setRefreshing(true);
      try {
        const [start, end] = resolveRange(rangeKey, customRange);
        const time = { start_time: timeText(start), end_time: timeText(end) };
        const dateCond = { op: 'between', values: [timeText(start), timeText(end)] };

        const [
          qc, repair, saleable, locked, pendingDisasm, warn,
          sum, stock, flow, cats, purchases, sales,
        ] = await Promise.all([
          pageQuery('/api/device/page', { pageSize: 1, conditions: { status: eq('pending_qc') } }).catch(() => ({ total: 0 })),
          pageQuery('/api/device/page', { pageSize: 1, conditions: { status: { op: 'in', values: ['pending_repair', 'repairing'] } } }).catch(() => ({ total: 0 })),
          pageQuery('/api/device/page', { pageSize: 1, conditions: { status: eq('saleable') } }).catch(() => ({ total: 0 })),
          pageQuery('/api/device/page', { pageSize: 1, conditions: { lock_status: eq(1) } }).catch(() => ({ total: 0 })),
          pageQuery('/api/device/page', { pageSize: 1, conditions: { status: eq('pending_disasm') } }).catch(() => ({ total: 0 })),
          request<any[]>('/api/product/warn_list', {}, { silent: true }).catch(() => []),
          request<any>('/api/report/summary', time, { silent: true }).catch(() => null),
          request<any>('/api/report/stock_value', {}, { silent: true }).catch(() => null),
          request<any[]>('/api/report/flow_stat', { ...time, granularity: 'day' }, { silent: true }).catch(() => []),
          request<any[]>('/api/report/category_stat', time, { silent: true }).catch(() => []),
          pageQuery('/api/purchase/page', { pageSize: 7, sort: 'purchase_time desc', conditions: { purchase_time: dateCond } }).catch(() => ({ total: 0, list: [] })),
          pageQuery('/api/sale/page', { pageSize: 1000, sort: 'sale_time desc', conditions: { sale_time: dateCond } }).catch(() => ({ total: 0, list: [] })),
        ]);

        if (!active) return;
        const warnRows = Array.isArray(warn) ? warn : [];
        setCounts({
          pendingQc: qc.total || 0,
          pendingRepair: repair.total || 0,
          saleable: saleable.total || 0,
          locked: locked.total || 0,
          pendingDisasm: pendingDisasm.total || 0,
          warn: warnRows.length,
        });
        setWarnList(warnRows);
        setSummary(sum);
        setStockValue(stock);
        setFlowStats(Array.isArray(flow) ? flow : []);
        setSalesQty((cats || []).reduce((n: number, r: any) => n + Number(r.qty || 0), 0));
        setPurchaseCount(purchases.total || 0);
        // 销售未到账优先取后端汇总(全量准确)；本地聚合仅作接口降级 fallback
        const validSales = (sales.list || []).filter((r: any) => r.status !== 'void' && r.ship_status !== 'closed');
        const localPending = validSales.reduce((sum: number, r: any) => {
          const pending = r.pending_amount != null
            ? Number(r.pending_amount)
            : Number(r.receivable_amount || 0)
              - Number(r.settled_amount ?? r.received_amount ?? 0)
              - Number(r.writeoff_amount || 0);
          return sum + Math.max(0, Number.isFinite(pending) ? pending : 0);
        }, 0);
        const summaryPending = sum?.pending_amount != null ? Number(sum.pending_amount) : null;
        setPendingSaleAmount(
          summaryPending != null && Number.isFinite(summaryPending)
            ? summaryPending
            : Number(localPending.toFixed(2)),
        );

        const docs = [
          ...(purchases.list || []).filter((r: any) => r.status !== 'void').map((r: any) => ({
            key: `purchase-${r.record_id}`, type: '收购单', color: 'blue', no: r.order_no,
            amount: r.total_amount, time: r.purchase_time, path: `/purchase/detail/${r.record_id}`,
          })),
          ...(sales.list || []).filter((r: any) => r.status !== 'void').map((r: any) => ({
            key: `sale-${r.record_id}`, type: '销售单', color: 'green', no: r.order_no,
            amount: r.total_amount, time: r.sale_time, path: `/sales/detail/${r.record_id}`,
          })),
        ].sort((a, b) => dayjs(b.time).valueOf() - dayjs(a.time).valueOf()).slice(0, 7);
        setRecentDocs(docs);
        setLastRefresh(dayjs());
      } finally {
        if (active) setRefreshing(false);
      }
    };
    load();
    return () => { active = false; };
  }, [rangeKey, customRange.join(','), reloadKey]);
  // eslint-disable-next-line react-hooks/exhaustive-deps

  const todos = [
    { title: '待质检单品', value: counts.pendingQc, unit: '件', color: '#fa8c16', tint: '#fff3e6', icon: <AuditOutlined />, path: '/inspection/pending', tip: '收购入库待检测品相、功能的商品', risk: false },
    { title: '待维修工单', value: counts.pendingRepair, unit: '单', color: '#ff7a45', tint: '#fff1ea', icon: <ToolOutlined />, path: '/repair', tip: '待维修/维修中的在库设备（与未结维修工单一一对应）', risk: false },
    { title: '待出库锁单', value: counts.locked, unit: '件', color: '#faad14', tint: '#fffbe6', icon: <InboxOutlined />, path: '/sales', tip: '已开销售单、库存锁定等待发货出库', risk: false },
    { title: '配件库存预警', value: counts.warn, unit: 'SKU', color: '#ff4d4f', tint: '#fff1f0', icon: <WarningOutlined />, path: '/inventory/warning', tip: '配件库存低于安全库存，建议及时补货', risk: true },
    { title: '待报废/待拆件', value: counts.pendingDisasm, unit: '件', color: '#cf1322', tint: '#ffebe9', icon: <DeleteOutlined />, path: '/inventory/units', tip: '质检判定待拆件或报废的商品', risk: false },
  ];

  const saleAmount = Number(summary?.sale_amount || 0);
  const receivedAmount = Number(summary?.received_amount || 0);
  const unreceivedAmount = pendingSaleAmount;
  const grossProfit = Number(summary?.gross_profit || 0);
  const netProfit = Number(summary?.net_profit ?? grossProfit);
  const nonrefundableFees = Number(summary?.nonrefundable_fees || 0);
  const grossRate = summary?.gross_rate != null && Number.isFinite(Number(summary.gross_rate))
    ? Number(summary.gross_rate) : null;
  const metrics: Metric[] = [
    { title: '收购金额', value: summary?.purchase_amount ?? 0, prefix: '¥', color: '#1677ff', tip: '筛选周期内已审核收购单商品金额合计' },
    { title: '销售已到账', value: receivedAmount, prefix: '¥', color: '#52c41a', tip: `已完成平台结算、资金实际回款，参与毛利与净利润计算；销售总额 ${formatMoney(saleAmount)}` },
    { title: '销售未到账', value: unreceivedAmount, prefix: '¥', color: '#faad14', tip: '应收资金指标：签收后平台尚未结算的余额，只统计应收，不确认收入、不结转成本、不影响当期利润' },
    { title: '在途订单', value: summary?.in_transit_amount ?? 0, prefix: '¥', color: '#13c2c2', tip: `已发货未签收 ${summary?.in_transit_count ?? 0} 单，仅作应收资金展示，不确认收入与毛利` },
    ...(isAdmin ? [
      { title: '毛利额', value: grossProfit, prefix: '¥', color: grossProfit < 0 ? '#ff4d4f' : '#fa8c16', tip: '仅已到账订单确认毛利：确认收入（到账净额+还原平台费）− 退款 − 按到账比例结转的净成本与费用（平台费+卖家运费）；为负表示本单亏损，属正常业务结果' },
      { title: '净利润', value: netProfit, prefix: '¥', color: netProfit < 0 ? '#ff4d4f' : '#389e0d', tip: '仅已到账口径的统计毛利 − 维修耗材 − 报废损失；未到账与在途订单不参与；可为负' },
      { title: '毛利率', value: grossRate ?? '--', suffix: grossRate != null ? '%' : undefined, precision: 2, color: '#722ed1', tip: grossRate != null ? '毛利额 ÷ 已到账收入；可为负' : '暂无已到账收入，无法计算毛利率' },
      { title: '费用损失（平台费 / 运费）', value: nonrefundableFees, prefix: '¥', color: '#d46b08', tip: '跟随订单回款，按到账比例结转的平台费与卖家承担运费；收入侧同时还原平台费，不重复扣减，未到账部分不计' },
      { title: '维修耗材', value: summary?.repair_material_cost ?? 0, prefix: '¥', color: '#eb2f96', tip: '筛选周期内维修、组装工单消耗配件的成本总和' },
      { title: '报废损失', value: summary?.scrap_loss ?? 0, prefix: '¥', color: '#ff4d4f', tip: '筛选周期内质检判定报废、损坏商品成本' },
      { title: '冲红退货金额', value: summary?.refund_amount ?? 0, prefix: '¥', color: '#fa541c', tip: '筛选周期内售后退款金额，仅用于冲减销售净收入，不直接扣减利润' },
      { title: '库存总价值', value: Number(stockValue?.device_cost || 0) + Number(stockValue?.part_cost || 0), prefix: '¥', color: '#1677ff', tip: '在库整机成本与配件库存成本合计' },
    ] as Metric[] : []),
    { title: '销售出库件数', value: salesQty, suffix: '件', precision: 0, color: '#52c41a', tip: '筛选周期内非冲红销售单商品数量合计' },
    { title: '收购单数', value: purchaseCount, suffix: '单', precision: 0, color: '#1677ff', tip: '筛选周期内收购单数量' },
  ];

  const statusRows = [
    { label: '良品可售', value: counts.saleable, hex: '#52c41a', path: '/inventory/units' },
    { label: '待质检', value: counts.pendingQc, hex: '#fa8c16', path: '/inspection/pending' },
    { label: '待维修/维修中', value: counts.pendingRepair, hex: '#fa541c', path: '/repair' },
    { label: '库存锁定', value: counts.locked, hex: '#722ed1', path: '/sales/reserve' },
    { label: '待报废/待拆件', value: counts.pendingDisasm, hex: '#ff4d4f', path: '/inventory/units' },
  ];
  const stockTotal = isAdmin && stockValue
    ? stockValue.device_count || 0
    : counts.saleable + counts.pendingQc + counts.pendingRepair + counts.pendingDisasm;

  const trend = (flowStats || []).slice(-7);
  const trendMax = Math.max(1, ...trend.map((r) => Math.max(Number(r.income || 0), Number(r.outcome || 0))));
  const rangeLabel = rangeOptions.find((o) => o.value === rangeKey)?.label || '';
  const displayName = user?.realname || user?.username || '用户';
  const today = dayjs();

  const go = (path: string) => history.push(path);
  const onEnter = (path: string) => (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      history.push(path);
    }
  };

  return (
    <div className="dash-page">
      <section className="dash-hero">
        <div className="dash-hero-main">
          <div className="dash-hero-badge"><ThunderboltOutlined /> 工作台 · 实时业务概览</div>
          <h1 className="dash-hero-title">你好，{displayName}</h1>
          <div className="dash-hero-sub">
            今天是 {today.format('YYYY年M月D日')} 星期{weekNames[today.day()]} · 欢迎回到 cisax 外设业务工作台
          </div>
          <div className="dash-hero-meta">
            <ClockCircleOutlined /> 数据最后刷新：{lastRefresh.format('YYYY-MM-DD HH:mm')} · 数据来自实时库存与单据统计
          </div>
        </div>
        <div className="dash-hero-actions">
          <Select value={rangeKey} onChange={(v) => setRangeKey(v)} options={rangeOptions} style={{ width: 108 }} />
          {rangeKey === 'custom' && (
            <DatePicker.RangePicker
              value={customRange}
              allowClear={false}
              onChange={(v) => { if (v?.[0] && v?.[1]) setCustomRange([v[0], v[1]]); }}
            />
          )}
          <Button className="pill-action-btn" icon={<ReloadOutlined />} loading={refreshing} onClick={() => setReloadKey((k) => k + 1)}>
            刷新数据
          </Button>
        </div>
      </section>

      <Spin spinning={refreshing}>
        <div className="dash-page" style={{ gap: 16 }}>
          <div className="dash-todo-grid">
            {todos.map((t) => (
              <div
                key={t.title}
                role="button"
                tabIndex={0}
                className={`dash-todo-card${t.risk && t.value ? ' is-risk' : ''}`}
                onClick={() => go(t.path)}
                onKeyDown={onEnter(t.path)}
              >
                <div className="dash-todo-top">
                  <div className="dash-todo-icon" style={{ color: t.value ? t.color : '#94a3b8', background: t.value ? t.tint : '#f1f5f9' }}>
                    {t.icon}
                  </div>
                  <div className="dash-todo-title-wrap">
                    <div className="dash-todo-title">{t.title}</div>
                    <div className="dash-todo-tip">{t.tip}</div>
                  </div>
                  <TipIcon tip={t.tip} />
                </div>
                <div className="dash-todo-value-row">
                  <span className="dash-todo-value" style={{ color: t.value ? t.color : '#94a3b8' }}>{t.value}</span>
                  <span className="dash-todo-unit">{t.unit}</span>
                  <span className="dash-todo-go">去处理 <ArrowRightOutlined /></span>
                </div>
              </div>
            ))}
          </div>

          <div className="dash-main-grid">
            <section className="dash-panel">
              <div className="dash-panel-head">
                <div className="dash-panel-title">
                  <span className="dash-panel-icon"><FundOutlined /></span>
                  核心指标
                  <span className="dash-panel-sub">{rangeLabel}</span>
                </div>
                <Tag color="blue" bordered={false} style={{ marginInlineEnd: 0 }}>仅已到账确认毛利</Tag>
              </div>
              <div className="dash-metric-grid">
                {metrics.map((m) => (
                  <div className="dash-metric" key={m.title}>
                    <div className="dash-metric-label">
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.title}</span>
                      <TipIcon tip={m.tip} />
                    </div>
                    <div className="dash-metric-value" style={{ color: m.color }}>
                      {typeof m.value !== 'string' && m.prefix && <span className="dash-metric-affix">{m.prefix}</span>}
                      {formatMetricValue(m.value, m.precision)}
                      {m.suffix && <span className="dash-metric-unit">{m.suffix}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="dash-panel">
              <div className="dash-panel-head">
                <div className="dash-panel-title">
                  <span className="dash-panel-icon"><DatabaseOutlined /></span>
                  业务状态
                  <span className="dash-panel-sub">在库结构</span>
                </div>
              </div>
              <div className="dash-status-list">
                {statusRows.map((i) => (
                  <div className="dash-status-row" key={i.label} role="button" tabIndex={0} onClick={() => go(i.path)} onKeyDown={onEnter(i.path)}>
                    <span className="dash-status-dot" style={{ background: i.hex, boxShadow: `0 0 0 3px ${i.hex}1f` }} />
                    <span className="dash-status-label">{i.label}</span>
                    <span className="dash-status-value" style={{ color: i.value ? i.hex : '#94a3b8' }}>{i.value}</span>
                    <ArrowRightOutlined className="dash-status-arrow" />
                  </div>
                ))}
              </div>
              <div className="dash-status-total">
                <span>在库总件数</span>
                <strong>{stockTotal}</strong>
              </div>
            </section>
          </div>

          <div className="dash-three-grid">
            {isAdmin && (
              <section className="dash-panel">
                <div className="dash-panel-head">
                  <div className="dash-panel-title">
                    <span className="dash-panel-icon"><LineChartOutlined /></span>
                    近 7 天收支趋势
                  </div>
                  <div className="dash-legend">
                    <span><i style={{ background: '#1677ff' }} />收购额</span>
                    <span><i style={{ background: '#52c41a' }} />销售到账</span>
                  </div>
                </div>
                {trend.length ? (
                  <div className="dash-trend">
                    {trend.map((r) => (
                      <div className="dash-trend-item" key={r.period}>
                        <div className="dash-trend-bars">
                          <div
                            className="dash-trend-bar is-outcome"
                            title={`收购支出：${formatMoney(r.outcome)}`}
                            style={{ height: `${Math.max(2, Number(r.outcome || 0) / trendMax * 100)}%` }}
                          />
                          <div
                            className="dash-trend-bar is-income"
                            title={`销售到账：${formatMoney(r.income)}`}
                            style={{ height: `${Math.max(2, Number(r.income || 0) / trendMax * 100)}%` }}
                          />
                        </div>
                        <span className="dash-trend-date">{String(r.period).slice(5)}</span>
                      </div>
                    ))}
                  </div>
                ) : <Empty description="暂无流水数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
              </section>
            )}

            <section className="dash-panel">
              <div className="dash-panel-head">
                <div className="dash-panel-title">
                  <span className="dash-panel-icon"><FileTextOutlined /></span>
                  最近单据流水
                  <span className="dash-panel-sub">近 7 条</span>
                </div>
              </div>
              {recentDocs.length ? (
                <div className="dash-doc-list">
                  {recentDocs.map((d: any) => (
                    <div className="dash-doc-row" key={d.key} role="button" tabIndex={0} onClick={() => go(d.path)} onKeyDown={onEnter(d.path)}>
                      <span className={`dash-doc-type ${d.type === '销售单' ? 'is-sale' : 'is-purchase'}`}>{d.type}</span>
                      <div className="dash-doc-main">
                        <div className="dash-doc-no">{d.no}</div>
                        <div className="dash-doc-time">{formatDate(d.time)}</div>
                      </div>
                      <span className="dash-doc-amount">{formatMoney(d.amount)}</span>
                      <ArrowRightOutlined className="dash-doc-arrow" />
                    </div>
                  ))}
                </div>
              ) : <Empty description="暂无单据" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </section>

            <section className="dash-panel">
              <div className="dash-panel-head">
                <div className="dash-panel-title">
                  <span className={`dash-panel-icon${warnList.length ? ' is-danger' : ''}`}><WarningOutlined /></span>
                  库存预警明细
                  <span className="dash-panel-sub">低于安全库存</span>
                </div>
                <Tag color={warnList.length ? 'red' : 'default'} bordered={false} style={{ marginInlineEnd: 0 }}>{warnList.length} 项</Tag>
              </div>
              {warnList.length ? (
                <div className="dash-warn-list">
                  {warnList.map((w: any) => (
                    <div className="dash-warn-row" key={w.record_id || w.code}>
                      <div>
                        <div className="dash-warn-name">{w.name}</div>
                        <div className="dash-warn-meta">{w.code} · 可用 {w.qty_available ?? 0} / 阈值 {w.warn_threshold ?? 0}</div>
                      </div>
                      <span className="dash-warn-badge">需补货</span>
                    </div>
                  ))}
                </div>
              ) : <Empty description="暂无预警" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </section>
          </div>

          <section className="dash-panel">
            <div className="dash-panel-head">
              <div className="dash-panel-title">
                <span className="dash-panel-icon"><AppstoreOutlined /></span>
                快捷入口
                <span className="dash-panel-sub">常用业务一键直达</span>
              </div>
            </div>
            <div className="dash-quick-grid">
              {quickLinks.map((l) => (
                <div className="dash-quick" key={l.path} role="button" tabIndex={0} onClick={() => go(l.path)} onKeyDown={onEnter(l.path)}>
                  <div className="dash-quick-icon" style={{ color: l.color, background: l.tint }}>{l.icon}</div>
                  <div>
                    <div className="dash-quick-title">{l.title}</div>
                    <div className="dash-quick-desc">{l.desc}</div>
                  </div>
                  <ArrowRightOutlined className="dash-quick-arrow" />
                </div>
              ))}
            </div>
          </section>

          <section className="dash-panel">
            <div className="dash-panel-head">
              <div className="dash-panel-title">
                <span className="dash-panel-icon"><ThunderboltOutlined /></span>
                业务流转提示
                <span className="dash-panel-sub">从收购到售出的全链路</span>
              </div>
            </div>
            <div className="dash-flow-grid">
              {flowSteps.map((f, i) => (
                <div className="dash-flow-step" key={f.title}>
                  <div className="dash-flow-no" style={{ color: f.color, background: f.tint }}>{String(i + 1).padStart(2, '0')}</div>
                  <div className="dash-flow-title">{f.title}</div>
                  <div className="dash-flow-desc">{f.desc}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </Spin>
    </div>
  );
}
