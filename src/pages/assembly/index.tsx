import React from 'react';
import { Button, message, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import { exportRows, formatDate, formatMoney, pageQuery, request, type Conditions } from '@/utils/request';
import type { ColumnsType } from 'antd/es/table';

export default function AssemblyList() {
  // 导出实际领用物料明细，而不是 BOM 原始清单
  const exportDetail = async (conditions: Conditions) => {
    try {
      const res = await pageQuery<any>('/api/assemble/page', { current: 1, pageSize: 500, conditions });
      const orders = res.list || [];
      if (!orders.length) {
        message.warning('当前筛选条件下暂无可导出的组装单');
        return;
      }
      const rows: any[] = [];
      for (const o of orders) {
        const detail = await request<any>('/api/assemble/one', { record_id: o.record_id }).catch(() => null);
        (detail?.items || []).forEach((it: any) => {
          rows.push({
            order_no: o.order_no,
            bom_code: o.bom_code || '自由组装',
            output_product_name: o.output_product_name,
            output_serial: o.output_serial,
            worker_name: o.worker_name,
            assemble_time: formatDate(o.assemble_time),
            product_name: it.product_name,
            qty: it.qty,
            unit: it.unit || '',
            unit_cost: it.unit_cost,
            cost: it.cost,
            remark: it.remark || '',
          });
        });
      }
      exportRows('组装领料明细.csv', [
        { title: '组装单号', dataIndex: 'order_no' },
        { title: 'BOM 配方', dataIndex: 'bom_code' },
        { title: '产出成品', dataIndex: 'output_product_name' },
        { title: '成品序列号', dataIndex: 'output_serial' },
        { title: '组装师傅', dataIndex: 'worker_name' },
        { title: '组装时间', dataIndex: 'assemble_time' },
        { title: '物料', dataIndex: 'product_name' },
        { title: '用量', dataIndex: 'qty' },
        { title: '单位', dataIndex: 'unit' },
        { title: '单价', dataIndex: 'unit_cost' },
        { title: '成本', dataIndex: 'cost' },
        { title: '说明', dataIndex: 'remark' },
      ], rows);
    } catch { /* 已提示 */ }
  };

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', align: 'center', width: 60, render: (_, __, index) => index + 1},
    { title: '组装单号', dataIndex: 'order_no', width: 180, align: 'center' },
    {
      title: 'BOM 配方', dataIndex: 'bom_code', width: 150, align: 'center',
      render: (v, r) => (v ? `${v} ${r.bom_version || ''}` : <Tag color="default">自由组装</Tag>),
    },
    { title: '产出成品', dataIndex: 'output_product_name', align: 'center', width: 200 },
    { title: '成品序列号', dataIndex: 'output_serial', width: 210, align: 'center', render: (v: string) => <a onClick={() => v && history.push(`/trace/${v}`)}>{v}</a> },
    { title: '组装师傅', dataIndex: 'worker_name', align: 'center', width: 120 },
    { title: '组装时间', dataIndex: 'assemble_time', align: 'center', width: 170, render: formatDate },
    { title: '物料成本', dataIndex: 'material_cost', width: 120, align: 'center', render: formatMoney },
    { title: '人工费', dataIndex: 'labor_cost', width: 110, align: 'center', render: formatMoney },
    { title: '成品总成本', dataIndex: 'total_cost', width: 130, align: 'center', render: (v) => <b>{formatMoney(v)}</b> },
    { title: '批次', dataIndex: 'batch_no', width: 120, align: 'center', render: (v) => v || '-' },
    { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
  ];

  return (
    <div>
      <PageHeader title="组装单列表" description="记录每次组装实际领用的配件、成本与成品序列号；自由组装单不绑定 BOM 版本" extra={<Button className="pill-create-btn" type="primary" icon={<PlusOutlined />} onClick={() => history.push('/assembly/create')}>组装开单</Button>} />
      <SearchTable
        api="/api/assemble/page"
        columns={columns}
        title="组装台账"
        onExport={exportDetail}
        fields={[
          { name: 'order_no', label: '组装单号' },
          { name: 'bom_code', label: 'BOM 编码' },
          { name: 'output_serial', label: '成品序列号' },
          { name: 'worker_name', label: '组装师傅' },
          { name: 'free_only', label: 'BOM 类型', type: 'select', width: 160, options: [{ label: '仅自由组装', value: '1' }] },
        ]}
      />
    </div>
  );
}
