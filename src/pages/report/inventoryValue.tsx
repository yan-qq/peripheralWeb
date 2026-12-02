import React, { useEffect, useState } from 'react';
import { Spin, Tag } from 'antd';
import { history } from 'umi';
import { ReportHeader, ReportTable, StatCards, doExport } from './shared';
import { request } from '@/utils/request';

export default function InventoryValue() {
  const [data, setData] = useState<any>(null);
  const [stagnant, setStagnant] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      request<any>('/api/report/stock_value', {}, { silent: true }).catch(() => null),
      request<any[]>('/api/device/stagnant', { days: 0 }, { silent: true }).catch(() => []),
    ]).then(([d, s]) => { setData(d); setStagnant(Array.isArray(s) ? s : []); }).finally(() => setLoading(false));
  }, []);

  const total = Number(data?.device_cost || 0) + Number(data?.part_cost || 0);
  const columns = [
    { title: '序列号', dataIndex: 'serial_no', render: (v: string) => <a onClick={() => history.push(`/trace/${v}`)}>{v}</a> },
    { title: '商品', dataIndex: 'product_name' },
    { title: '成本', dataIndex: 'cost', render: (v: any) => `¥${Number(v || 0).toFixed(2)}` },
    { title: '仓位', dataIndex: 'warehouse_name' },
    { title: '入库时间', dataIndex: 'created_at' },
    { title: '标记', render: () => <Tag color="orange">呆滞库存</Tag> },
  ];

  return (
    <div>
      <ReportHeader title="库存价值" description="当前整机与配件成本合计及呆滞库存清单" onExport={() => doExport('库存价值.csv', columns, stagnant)} />
      <Spin spinning={loading}>
        <StatCards items={[
          { title: '库存总价值', value: total, prefix: '¥', color: '#1677ff' },
          { title: '整机成本', value: data?.device_cost, prefix: '¥' },
          { title: '整机数量', value: data?.device_count, precision: 0 },
          { title: '配件成本', value: data?.part_cost, prefix: '¥' },
          { title: '配件 SKU 数', value: data?.part_sku_count, precision: 0 },
          { title: '呆滞单品数', value: data?.stagnant_count ?? stagnant.length, precision: 0, color: '#fa8c16' },
        ]} />
        <ReportTable columns={columns} rows={stagnant} />
      </Spin>
    </div>
  );
}
