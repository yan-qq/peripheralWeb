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
    { title: '已到账金额', value: data?.received_amount, prefix: '¥' },
    { title: '退款金额', value: data?.refund_amount, prefix: '¥', color: '#ff4d4f' },
    { title: '毛利额', value: data?.gross_profit, prefix: '¥', color: '#52c41a' },
    { title: '毛利率', value: data?.gross_rate, suffix: '%' },
    { title: '维修耗材成本', value: data?.repair_material_cost, prefix: '¥', color: '#fa8c16' },
    { title: '组装人工成本', value: data?.assemble_labor_cost, prefix: '¥', color: '#722ed1' },
    { title: '报废损失', value: data?.scrap_loss, prefix: '¥', color: '#ff4d4f' },
    { title: '单据数量', value: data?.order_count, precision: 0 },
  ];

  return (
    <div>
      <ReportHeader title="经营汇总" description="区间内收购、销售、毛利与各项成本损失汇总" range={range} setRange={setRange} onExport={() => doExport('经营汇总.csv', [{ title: '指标', dataIndex: 'title' }, { title: '数值', dataIndex: 'value' }], items.map((i) => ({ title: i.title, value: i.value ?? 0 })))} />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="口径：销售类排除已冲红单据，收购类仅统计已审核单据；区间为双端包含。" />
      <Spin spinning={loading}><StatCards items={items} /></Spin>
    </div>
  );
}
