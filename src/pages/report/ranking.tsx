import React, { useEffect, useState } from 'react';
import { Spin, Tag } from 'antd';
import { ReportHeader, ReportTable, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';

export default function RankingReport() {
  const { range, setRange, params } = useTimeRange();
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any[]>('/api/report/category_stat', params, { silent: true }).then((res) => setRows(Array.isArray(res) ? res : [])).catch(() => setRows([])).finally(() => setLoading(false));
  }, [params.start_time, params.end_time]);

  const columns = [
    { title: '排名', width: 70, render: (_: any, __: any, i: number) => <Tag color={i < 3 ? 'blue' : 'default'}>{i + 1}</Tag> },
    { title: '商品', dataIndex: 'product_name' },
    { title: '类型', dataIndex: 'item_type', render: (v: string) => v === 'part' ? '配件' : '整机' },
    { title: '销量', dataIndex: 'qty', render: (v: any) => Number(v || 0).toLocaleString() },
    { title: '销售额', dataIndex: 'amount', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
  ];

  return (
    <div>
      <ReportHeader title="商品排行" description="按品类统计键盘、轴体、键帽等商品销量（数量降序）" range={range} setRange={setRange} onExport={() => doExport('商品排行.csv', columns, rows)} />
      <Spin spinning={loading}><ReportTable columns={columns} rows={rows} /></Spin>
    </div>
  );
}
