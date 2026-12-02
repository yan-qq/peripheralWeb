import React from 'react';
import { Alert } from 'antd';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney } from '@/utils/request';

export default function RedLetter() {
  const columns: any[] = [
    { title: '序号', dataIndex: 'index', width: 60, align: 'center', render: (_: any, __: any, index: any) => index + 1 },
    { title: '单据号', dataIndex: 'order_no', align: 'center', width: 190 },
    { title: '单据类型', dataIndex: 'doc_type', align: 'center', width: 120, render: (v: any) => v || '收购单' },
    { title: '买家/卖家', dataIndex: 'customer_name', align: 'center', width: 150, render: (v: any, r: any) => v || r.seller_name || '-' },
    { title: '原金额', dataIndex: 'total_amount', width: 130, align: 'center', render: formatMoney },
    { title: '状态', dataIndex: 'status', align: 'center', width: 110, render: (v: any) => <StatusTag value={v} type="docStatus" /> },
    { title: '业务时间', dataIndex: 'purchase_time', align: 'center', width: 180, render: formatDate },
    { title: '冲红原因', dataIndex: 'remark', align: 'center', ellipsis: true },
  ];

  return (
    <div>
      <PageHeader title="冲红单" description="已审核单据不得直接删除或修改，须由管理员通过冲红单更正并留痕" />
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="冲红操作仅管理员可执行；冲红后原单据状态变为「已冲红」，影响范围请提前核对。" />
      <SearchTable api="/api/purchase/page" columns={columns} title="可冲红单据" fixedConditions={{ status: { op: 'eq', values: ['audited'] } }} fields={[{ name: 'order_no', label: '单据号' }, { name: 'seller_name', label: '卖家' }]} />
    </div>
  );
}
