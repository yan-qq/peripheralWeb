import React, { useEffect, useState } from 'react';
import { Radio, Spin } from 'antd';
import { ReportHeader, ReportTable, StatCards, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';

export default function CashflowReport() {
  const { range, setRange, params } = useTimeRange();
  const [granularity, setGranularity] = useState<'day' | 'month'>('day');
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any[]>('/api/report/flow_stat', { ...params, granularity }, { silent: true }).then((res) => setRows(Array.isArray(res) ? res : [])).catch(() => setRows([])).finally(() => setLoading(false));
  }, [params.start_time, params.end_time, granularity]);

  const columns = [
    { title: '期间', dataIndex: 'period' },
    { title: '收入', dataIndex: 'income', render: (v: any) => <span style={{ color: '#52c41a' }}>¥{Number(v || 0).toFixed(2)}</span> },
    { title: '支出', dataIndex: 'outcome', render: (v: any) => <span style={{ color: '#ff4d4f' }}>¥{Number(v || 0).toFixed(2)}</span> },
    { title: '退款', dataIndex: 'refund', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
    { title: '净流入', dataIndex: 'income', render: (_: any, row: any) => {
      const net = Number(row.income || 0) - Number(row.outcome || 0) - Number(row.refund || 0);
      return <b style={{ color: net >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{net.toFixed(2)}</b>;
    } },
  ];

  return (
    <div>
      <ReportHeader
        title="经营流水"
        description="按日或按月汇总收支与退款"
        range={range}
        setRange={setRange}
        onExport={() => doExport('经营流水.csv', columns, rows)}
      />
      <div style={{ marginBottom: 16 }}><Radio.Group value={granularity} onChange={(e) => setGranularity(e.target.value)} options={[{ label: '按日', value: 'day' }, { label: '按月', value: 'month' }]} /></div>
      <Spin spinning={loading}>
        <StatCards items={[
          { title: '收入合计', value: rows.reduce((s, r) => s + Number(r.income || 0), 0), prefix: '¥', color: '#52c41a' },
          { title: '支出合计', value: rows.reduce((s, r) => s + Number(r.outcome || 0), 0), prefix: '¥', color: '#ff4d4f' },
          { title: '退款合计', value: rows.reduce((s, r) => s + Number(r.refund || 0), 0), prefix: '¥' },
        ]} />
        <ReportTable columns={columns} rows={rows} />
      </Spin>
    </div>
  );
}
