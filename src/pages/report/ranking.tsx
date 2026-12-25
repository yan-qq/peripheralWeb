import React, { useEffect, useMemo, useState } from 'react';
import { Segmented, Spin, Tag } from 'antd';
import { BarChartOutlined, DollarOutlined } from '@ant-design/icons';
import { ReportHeader, ReportTable, doExport, useTimeRange } from './shared';
import { request } from '@/utils/request';
import './ranking.css';

type SortBy = 'qty' | 'amount';

export default function RankingReport() {
  const { range, setRange, params } = useTimeRange();
  const [rows, setRows] = useState<any[]>([]);
  const [sortBy, setSortBy] = useState<SortBy>('qty');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any[]>('/api/report/category_stat', params, { silent: true }).then((res) => setRows(Array.isArray(res) ? res : [])).catch(() => setRows([])).finally(() => setLoading(false));
  }, [params.start_time, params.end_time]);

  // 按所选指标从高到低排序（同值按另一指标兜底），排名由前端按当前排序重新生成，供表格与导出共用
  const rankedRows = useMemo(() => {
    const metric = (row: any, key: SortBy) => Number(row?.[key] || 0) || 0;
    const other: SortBy = sortBy === 'qty' ? 'amount' : 'qty';
    return [...rows]
      .sort((a, b) => metric(b, sortBy) - metric(a, sortBy) || metric(b, other) - metric(a, other))
      .map((row, i) => ({ ...row, rank: i + 1 }));
  }, [rows, sortBy]);

  const columns = [
    { title: '排名', dataIndex: 'rank', width: 70, render: (v: any) => <Tag color={(Number(v) || 0) <= 3 ? 'blue' : 'default'}>{v}</Tag> },
    { title: '商品', dataIndex: 'product_name' },
    { title: '类型', dataIndex: 'item_type', render: (v: string) => v === 'part' ? '配件' : '整机' },
    { title: sortBy === 'qty' ? '销量 ↓' : '销量', dataIndex: 'qty', render: (v: any) => Number(v || 0).toLocaleString() },
    { title: sortBy === 'amount' ? '销售额 ↓' : '销售额', dataIndex: 'amount', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
  ];

  const sortLabel = sortBy === 'qty' ? '按销量' : '按销售额';

  return (
    <div>
      <ReportHeader
        title="商品排行"
        description={`按品类统计商品${sortBy === 'qty' ? '销量（销量降序）' : '销售额（销售额降序）'}`}
        range={range}
        setRange={setRange}
        extra={
          <Segmented<SortBy>
            className="rank-sort-segmented"
            value={sortBy}
            onChange={(v) => setSortBy(v)}
            options={[
              { label: <span className="rank-sort-label"><BarChartOutlined />按销量</span>, value: 'qty' },
              { label: <span className="rank-sort-label"><DollarOutlined />按销售额</span>, value: 'amount' },
            ]}
          />
        }
        onExport={() => doExport(`商品排行-${sortLabel}.csv`, columns, rankedRows)}
      />
      <Spin spinning={loading}><ReportTable columns={columns} rows={rankedRows} /></Spin>
    </div>
  );
}
