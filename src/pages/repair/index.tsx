import React, { useState } from 'react';
import { Button, Select, Space } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney } from '@/utils/request';
import { OPTIONS } from '@/constants';
import type { ColumnsType } from 'antd/es/table';

export default function RepairList() {
  const [status, setStatus] = useState<string | undefined>();
  const [version, setVersion] = useState(0);

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', width: 60, align: 'center', render: (v, r, i) => i + 1},
    { title: '工单号', dataIndex: 'order_no', align: 'center', width: 180, render: (v: string, r) => <a onClick={() => history.push(`/repair/edit/${r.record_id}`)}>{v}</a> },
    { title: '序列号', dataIndex: 'serial_no', align: 'center', width: 200 },
    { title: '故障描述', dataIndex: 'fault_desc', align: 'center', ellipsis: true, width: 200 },
    { title: '维修项目', dataIndex: 'repair_items_desc', align: 'center', ellipsis: true, width: 200 },
    { title: '工时费', dataIndex: 'labor_cost', width: 110, align: 'center', render: formatMoney },
    { title: '耗材成本', dataIndex: 'material_cost', width: 110, align: 'center', render: formatMoney },
    { title: '维修结果', dataIndex: 'result', width: 110, align: 'center', render: (v) => v ? <StatusTag value={v} type="repairResult" /> : '-' },
    { title: '状态', dataIndex: 'status', width: 110, align: 'center', render: (v) => <StatusTag value={v} type="repairStatus" /> },
    { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
    { title: '操作', key: 'op', width: 100, align: 'center', fixed: 'right', render: (_, r) => <Button type="link" onClick={() => history.push(`/repair/edit/${r.record_id}`)}>{r.status === 'repairing' ? '结单' : '详情'}</Button> },
  ];

  return (
    <div>
      <PageHeader
        title="维修单列表"
        description="待维修设备创建工单后领用配件，结单时自动扣减库存并将耗材成本计入整机"
        extra={<Select allowClear style={{ width: 160 }} placeholder="全部状态" options={OPTIONS.repairStatus} value={status} onChange={(v) => { setStatus(v); setVersion((x) => x + 1); }} />}
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <SearchTable
        api="/api/repair/page"
        columns={columns}
        title="维修工单"
        refreshKey={version}
        fixedConditions={status ? { status: { op: 'eq', values: [status] } } : undefined}
        fields={[
          { name: 'order_no', label: '工单号' },
          { name: 'serial_no', label: '序列号' },
          { name: 'result', label: '维修结果', type: 'select', options: OPTIONS.repairResult },
        ]}
      />
    </div>
  );
}
