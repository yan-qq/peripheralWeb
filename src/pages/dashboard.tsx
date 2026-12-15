import React, { useEffect, useState } from 'react';
import {
  Avatar, Button, Card, Collapse, Col, DatePicker, Empty, List, Row, Select, Space, Spin,
  Statistic, Tag, Timeline, Tooltip, Typography,
} from 'antd';
import {
  AppstoreOutlined, ShoppingCartOutlined, ToolOutlined, InboxOutlined, WarningOutlined,
  AuditOutlined, BarChartOutlined, DatabaseOutlined, BuildOutlined, DeleteOutlined, QuestionCircleOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import { eq, formatDate, formatMoney, pageQuery, request } from '@/utils/request';

const { Text } = Typography;

const TipIcon = ({ tip }: { tip: string }) => (
  <Tooltip title={tip}>
    <QuestionCircleOutlined style={{ color: '#bfbfbf', cursor: 'help' }} />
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
  { title: '收购开单', desc: '登记回收商品', icon: <ShoppingCartOutlined />, color: '#1677ff', path: '/purchase/create' },
  { title: '待检队列', desc: '验机判定流向', icon: <AuditOutlined />, color: '#722ed1', path: '/inspection/pending' },
  { title: '组装开单', desc: '按 BOM 领料装配', icon: <BuildOutlined />, color: '#13c2c2', path: '/assembly/create' },
  { title: '销售开单', desc: '选品锁单出库', icon: <AppstoreOutlined />, color: '#52c41a', path: '/sales/create' },
  { title: '序列号追溯', desc: '查看全生命周期', icon: <DatabaseOutlined />, color: '#fa8c16', path: '/trace' },
  { title: '经营报表', desc: '毛利与库存分析', icon: <BarChartOutlined />, color: '#eb2f96', path: '/report/summary' },
];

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
    { title: '待质检单品', value: counts.pendingQc, unit: '件', color: '#fa8c16', icon: <AuditOutlined />, path: '/inspection/pending', tip: '收购入库待检测品相、功能的商品' },
    { title: '待维修工单', value: counts.pendingRepair, unit: '单', color: '#ff7a45', icon: <ToolOutlined />, path: '/repair', tip: '待维修/维修中的在库设备（与未结维修工单一一对应）' },
    { title: '待出库锁单', value: counts.locked, unit: '件', color: '#faad14', icon: <InboxOutlined />, path: '/sales', tip: '已开销售单、库存锁定等待发货出库' },
    { title: '配件库存预警', value: counts.warn, unit: 'SKU', color: '#ff4d4f', icon: <WarningOutlined />, path: '/inventory/warning', tip: '配件库存低于安全库存，建议及时补货', risk: true },
    { title: '待报废/待拆件', value: counts.pendingDisasm, unit: '件', color: '#cf1322', icon: <DeleteOutlined />, path: '/inventory/units', tip: '质检判定待拆件或报废的商品' },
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
    { label: '良品可售', value: counts.saleable, color: 'green', path: '/inventory/units' },
    { label: '待质检', value: counts.pendingQc, color: 'orange', path: '/inspection/pending' },
    { label: '待维修/维修中', value: counts.pendingRepair, color: 'volcano', path: '/repair' },
    { label: '库存锁定', value: counts.locked, color: 'purple', path: '/sales/reserve' },
    { label: '待报废/待拆件', value: counts.pendingDisasm, color: 'red', path: '/inventory/units' },
  ];
  const stockTotal = isAdmin && stockValue
    ? stockValue.device_count || 0
    : counts.saleable + counts.pendingQc + counts.pendingRepair + counts.pendingDisasm;

  const trend = (flowStats || []).slice(-7);
  const trendMax = Math.max(1, ...trend.map((r) => Math.max(Number(r.income || 0), Number(r.outcome || 0))));

  return (
    <div>
      <PageHeader
        title={`你好，${user?.realname || user?.username || '用户'}，${dayjs().format('YYYY-MM-DD')}`}
        description={`今日业务概览与快捷入口，数据来自实时库存与单据统计 · 数据最后刷新：${lastRefresh.format('YYYY-MM-DD HH:mm')}`}
        refreshLoading={refreshing}
        onRefresh={() => setReloadKey((k) => k + 1)}
        extra={
          <Space wrap>
            <Select value={rangeKey} onChange={(v) => setRangeKey(v)} options={rangeOptions} style={{ width: 110 }} />
            {rangeKey === 'custom' && (
              <DatePicker.RangePicker
                value={customRange}
                allowClear={false}
                onChange={(v) => { if (v?.[0] && v?.[1]) setCustomRange([v[0], v[1]]); }}
              />
            )}
          </Space>
        }
      />

      <Spin spinning={refreshing}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
          {todos.map((t) => (
            <Card
              key={t.title}
              hoverable
              title={<Space><span style={{ color: t.value ? t.color : '#bfbfbf' }}>{t.icon}</span>{t.title}</Space>}
              extra={<TipIcon tip={t.tip} />}
              onClick={() => history.push(t.path)}
              style={t.risk ? { borderColor: '#ff7875', background: '#fff7f6' } : undefined}
            >
              <Statistic
                value={t.value}
                suffix={t.unit}
                valueStyle={{ color: t.value ? t.color : '#bfbfbf' }}
              />
              <div style={{ marginTop: 8 }}><Text type="secondary" style={{ fontSize: 12 }}>点击进入处理 →</Text></div>
            </Card>
          ))}
        </div>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          <Col xs={24} lg={16}>
            <Card title={`核心指标（${rangeOptions.find((o) => o.value === rangeKey)?.label || ''}）`} extra={<Tag color="blue">仅已到账确认毛利</Tag>}>
              <Row gutter={[16, 16]}>
                {metrics.map((m) => (
                  <Col xs={12} md={8} key={m.title}>
                    <Card title={m.title} size="small" extra={<TipIcon tip={m.tip} />} style={{ background: '#fafafa' }}>
                      <Statistic
                        value={m.value}
                        prefix={m.prefix}
                        suffix={m.suffix}
                        precision={m.precision}
                        valueStyle={{ color: m.color, fontSize: 22 }}
                      />
                    </Card>
                  </Col>
                ))}
              </Row>
            </Card>
          </Col>
          <Col xs={24} lg={8}>
            <Card title="业务状态" styles={{ body: { paddingTop: 8 } }}>
              <List
                size="small"
                dataSource={statusRows}
                renderItem={(i) => (
                  <List.Item
                    style={{ cursor: 'pointer' }}
                    onClick={() => history.push(i.path)}
                    actions={[<Text key="value" strong>{i.value}</Text>]}
                  >
                    <Tag color={i.color}>{i.label}</Tag>
                  </List.Item>
                )}
              />
              <div style={{ borderTop: '1px solid #f0f0f0', marginTop: 8, paddingTop: 8, textAlign: 'right' }}>
                <Text type="secondary">在库总件数：</Text><Text strong>{stockTotal}</Text>
              </div>
            </Card>
          </Col>
        </Row>

        <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
          {isAdmin && (
            <Col xs={24} lg={8}>
              <Card
                title="近 7 天收支趋势"
                size="small"
                extra={<TipIcon tip="蓝色为收购额，绿色为销售到账额（settled_amount）；数据来自收支流水统计" />}
              >
                {trend.length ? (
                  <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8, height: 130, paddingTop: 8 }}>
                    {trend.map((r) => (
                      <div key={r.period} style={{ flex: 1, textAlign: 'center' }}>
                        <div style={{ height: 100, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 2 }}>
                          <div style={{ width: 10, height: `${Math.max(2, Number(r.outcome || 0) / trendMax * 100)}%`, background: '#1677ff', borderRadius: 2 }} />
                          <div style={{ width: 10, height: `${Math.max(2, Number(r.income || 0) / trendMax * 100)}%`, background: '#52c41a', borderRadius: 2 }} />
                        </div>
                        <Text type="secondary" style={{ fontSize: 11 }}>{String(r.period).slice(5)}</Text>
                      </div>
                    ))}
                  </div>
                ) : <Empty description="暂无流水数据" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
              </Card>
            </Col>
          )}
          <Col xs={24} lg={isAdmin ? 8 : 12}>
            <Card title="最近单据流水" size="small">
              {recentDocs.length ? (
                <List
                  size="small"
                  style={{ maxHeight: 130, overflowY: 'auto' }}
                  dataSource={recentDocs}
                  renderItem={(d: any) => (
                    <List.Item actions={[<Button key="go" type="link" size="small" onClick={() => history.push(d.path)}>查看</Button>]}>
                      <List.Item.Meta
                        title={<Space><Tag color={d.color}>{d.type}</Tag><a onClick={() => history.push(d.path)}>{d.no}</a></Space>}
                        description={`${formatDate(d.time)} · ${formatMoney(d.amount)}`}
                      />
                    </List.Item>
                  )}
                />
              ) : <Empty description="暂无单据" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </Card>
          </Col>
          <Col xs={24} lg={isAdmin ? 8 : 12}>
            <Card title="库存预警明细" size="small">
              <Collapse
                ghost
                items={[{
                  key: 'warn',
                  label: <Text type="secondary">展开查看 {warnList.length} 条预警</Text>,
                  children: warnList.length ? (
                    <List
                      size="small"
                      dataSource={warnList}
                      renderItem={(w: any) => (
                        <List.Item>
                          <Space direction="vertical" size={0}>
                            <Text strong>{w.name}</Text>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {w.code} · 可用 {w.qty_available ?? 0} / 阈值 {w.warn_threshold ?? 0}
                            </Text>
                          </Space>
                        </List.Item>
                      )}
                    />
                  ) : <Empty description="暂无预警" image={Empty.PRESENTED_IMAGE_SIMPLE} />,
                }]}
              />
            </Card>
          </Col>
        </Row>

        <Card title="快捷入口" style={{ marginTop: 16 }}>
          <Row gutter={[16, 16]}>
            {quickLinks.map((l) => (
              <Col xs={24} sm={12} md={8} lg={4} key={l.path}>
                <Card size="small" hoverable onClick={() => history.push(l.path)} style={{ textAlign: 'center' }}>
                  <Avatar size={44} style={{ background: l.color, marginBottom: 8 }} icon={l.icon} />
                  <div><Text strong>{l.title}</Text></div>
                  <div><Text type="secondary" style={{ fontSize: 12 }}>{l.desc}</Text></div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>

        <Card title="业务流转提示" style={{ marginTop: 16 }}>
          <Timeline
            items={[
              { color: 'blue', children: <><Text strong>收购审核通过</Text> → 商品进入待检仓，尚未进入可售库存</> },
              { color: 'orange', children: <><Text strong>质检判定</Text> → 良品转可售；故障品转维修；无修复价值转拆件或报废</> },
              { color: 'cyan', children: <><Text strong>组装成品</Text> → 按 BOM 自动扣减配件库存并生成客制序列号</> },
              { color: 'green', children: <><Text strong>销售开单</Text> → 整机序列号即时锁定，付款后扫码出库，杜绝重复售出</> },
              { color: 'gray', children: <><Text strong>序列号追溯</Text> → 任一环节均可查看完整单据链路（关键验收项）</> },
            ]}
          />
        </Card>
      </Spin>
    </div>
  );
}
