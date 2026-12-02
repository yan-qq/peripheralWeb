import React from 'react';
import { Button } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import { formatDate, formatMoney } from '@/utils/request';
import type { ColumnsType } from 'antd/es/table';

export default function AssemblyList() {
  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', align: 'center', width: 60, render: (_, __, index) => index + 1},
    { title: '组装单号', dataIndex: 'order_no', width: 180, align: 'center' },
    { title: 'BOM 配方', dataIndex: 'bom_code', width: 140, align: 'center', render: (v, r) => `${v} ${r.bom_version || ''}` },
    { title: '产出成品', dataIndex: 'output_product_name', align: 'center', width: 200 },
    { title: '成品序列号', dataIndex: 'output_serial', width: 210, align: 'center', render: (v: string) => <a onClick={() => v && history.push(`/trace/${v}`)}>{v}</a> },
    { title: '组装师傅', dataIndex: 'worker_name', align: 'center', width: 120 },
    { title: '组装时间', dataIndex: 'assemble_time', align: 'center', width: 170, render: formatDate },
    { title: '物料成本', dataIndex: 'material_cost', width: 120, align: 'center', render: formatMoney },
    { title: '人工费', dataIndex: 'labor_cost', width: 110, align: 'center', render: formatMoney },
    { title: '批次', dataIndex: 'batch_no', width: 120, align: 'center', render: (v) => v || '-' },
    { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
  ];

  return (
    <div>
      <PageHeader title="组装单列表" description="每台客制成品可追溯到配方版本、领料批次、组装人员与日期" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => history.push('/assembly/create')}>组装开单</Button>} />
      <SearchTable api="/api/assemble/page" columns={columns} title="组装台账" fields={[
        { name: 'order_no', label: '组装单号' },
        { name: 'bom_code', label: 'BOM 编码' },
        { name: 'output_serial', label: '成品序列号' },
        { name: 'worker_name', label: '组装师傅' },
      ]} />
    </div>
  );
}
