import React, { useEffect, useState } from 'react';
import { Spin } from 'antd';
import { ReportHeader, ReportTable, StatCards, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';

export default function ChannelReport() {
  const { range, setRange, params } = useTimeRange();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any[]>('/api/report/channel_stat', params, { silent: true }).then((res) => setRows(Array.isArray(res) ? res : [])).catch(() => setRows([])).finally(() => setLoading(false));
  }, [params.start_time, params.end_time]);

  const columns = [
    { title: '渠道', dataIndex: 'channel_name' },
    { title: '订单数', dataIndex: 'order_count', render: (v: any) => Number(v || 0).toLocaleString() },
    { title: '销售额', dataIndex: 'sale_amount', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
    { title: '毛利贡献', dataIndex: 'gross_profit', render: (v: any) => <span style={{ color: '#52c41a', fontWeight: 600 }}>¥{Number(v || 0).toFixed(2)}</span> },
    { title: '毛利率', dataIndex: 'gross_profit', render: (_: any, row: any) => `${(Number(row.gross_profit || 0) / Math.max(Number(row.sale_amount || 0), 0.01) * 100).toFixed(2)}%` },
  ];

  return (
    <div>
      <ReportHeader title="渠道分析" description="六类销售渠道的销售额与毛利贡献对比" range={range} setRange={setRange} onExport={() => doExport('渠道分析.csv', columns, rows)} />
      <Spin spinning={loading}>
        <StatCards items={[
          { title: '覆盖渠道数', value: rows.length, precision: 0 },
          { title: '销售额合计', value: rows.reduce((s, r) => s + Number(r.sale_amount || 0), 0), prefix: '¥' },
          { title: '毛利合计', value: rows.reduce((s, r) => s + Number(r.gross_profit || 0), 0), prefix: '¥', color: '#52c41a' },
        ]} />
        <ReportTable columns={columns} rows={rows} />
      </Spin>
    </div>
  );
}
