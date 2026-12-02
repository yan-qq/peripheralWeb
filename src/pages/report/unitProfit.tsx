import React, { useEffect, useState } from 'react';
import { Spin } from 'antd';
import { history } from 'umi';
import { ReportHeader, ReportTable, StatCards, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';
import { OPTIONS } from '@/constants';

export default function UnitProfit() {
  const { range, setRange, params } = useTimeRange();
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any>('/api/report/device_profit', params, { silent: true }).then((res) => { setRows(res?.list || []); setTotal(res?.total_profit || 0); }).catch(() => { setRows([]); }).finally(() => setLoading(false));
  }, [params.start_time, params.end_time]);

  const columns = [
    { title: '序列号', dataIndex: 'serial_no', render: (v: string) => <a onClick={() => v && history.push(`/trace/${v}`)}>{v}</a> },
    { title: '商品名称', dataIndex: 'product_name' },
    { title: '类型', dataIndex: 'object_type', render: (v: string) => OPTIONS.objectType.find((o) => o.value === v)?.label || v },
    { title: '销售单号', dataIndex: 'sale_order_no' },
    { title: '渠道', dataIndex: 'channel_name' },
    { title: '销售时间', dataIndex: 'sale_time' },
    { title: '成本', dataIndex: 'cost', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
    { title: '销售额', dataIndex: 'sale_amount', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
    { title: '净利润', dataIndex: 'profit', render: (v: any) => <span style={{ color: Number(v) < 0 ? '#ff4d4f' : '#52c41a', fontWeight: 600 }}>¥{Number(v || 0).toFixed(2)}</span> },
  ];

  return (
    <div>
      <ReportHeader title="单品利润" description="逐台列出整机与客制成品的成本构成、售价与净利润" range={range} setRange={setRange} onExport={() => doExport('单品利润.csv', columns, rows)} />
      <Spin spinning={loading}>
        <StatCards items={[{ title: '净利润合计', value: total, prefix: '¥', color: '#52c41a' }, { title: '统计单品数', value: rows.length, precision: 0 }]} />
        <ReportTable columns={columns} rows={rows} />
      </Spin>
    </div>
  );
}
