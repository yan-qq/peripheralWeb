import React, { useEffect, useState } from 'react';
import { Alert, Spin } from 'antd';
import { ReportHeader, StatCards, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';

export default function ReportSummary() {
  const { range, setRange, params } = useTimeRange();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any>('/api/report/summary', params, { silent: true }).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [params.start_time, params.end_time]);

  const items = [
    { title: '收购金额', value: data?.purchase_amount, prefix: '¥' },
    { title: '销售金额', value: data?.sale_amount, prefix: '¥', color: '#1677ff' },
    { title: '销售已到账', value: data?.received_amount, prefix: '¥' },
    { title: '销售未到账', value: data?.pending_amount, prefix: '¥', color: '#faad14' },
    { title: '在途订单', value: data?.in_transit_amount, prefix: '¥', color: '#13c2c2' },
    { title: '退款金额', value: data?.refund_amount, prefix: '¥', color: '#ff4d4f' },
    { title: '费用损失（平台费 / 运费）', value: data?.nonrefundable_fees, prefix: '¥', color: '#d46b08' },
    { title: '毛利额', value: data?.gross_profit, prefix: '¥', color: Number(data?.gross_profit || 0) < 0 ? '#ff4d4f' : '#52c41a' },
    { title: '净利润', value: data?.net_profit, prefix: '¥', color: Number(data?.net_profit || 0) < 0 ? '#ff4d4f' : '#389e0d' },
    { title: '毛利率', value: data?.gross_rate, suffix: '%' },
    { title: '维修耗材成本', value: data?.repair_material_cost, prefix: '¥', color: '#fa8c16' },
    { title: '组装人工成本', value: data?.assemble_labor_cost, prefix: '¥', color: '#722ed1' },
    { title: '报废损失', value: data?.scrap_loss, prefix: '¥', color: '#ff4d4f' },
    { title: '已到账单据数', value: data?.order_count, precision: 0 },
  ];

  return (
    <div>
      <ReportHeader title="经营汇总" description="区间内收购、销售、毛利与各项成本损失汇总" range={range} setRange={setRange} onExport={() => doExport('经营汇总.csv', [{ title: '指标', dataIndex: 'title' }, { title: '数值', dataIndex: 'value' }], items.map((i) => ({ title: i.title, value: i.value ?? 0 })))} />
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="利润口径：仅已到账确认毛利。毛利、毛利率仅统计已完成平台结算、资金实际回款的销售订单；销售未到账与在途订单只统计应收金额，不确认收入、不结转成本、不影响当期利润，仅作应收资金展示。费用按到账比例计入平台费与卖家运费，收入侧同时还原平台费、不重复扣减。毛利为负属正常业务结果。"
      />
      <Spin spinning={loading}><StatCards items={items} /></Spin>
    </div>
  );
}
