import React, { useState } from 'react';
import { Alert, Button, Card, Empty, Space, Statistic, Tag } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney } from '@/utils/request';
import type { ColumnsType } from 'antd/es/table';

export default function ReservePage() {
  const [version, setVersion] = useState(0);

  const columns: ColumnsType<any> = [
    { title: '销售单号', dataIndex: 'order_no', width: 180, render: (v: string, r) => <a onClick={() => history.push(`/sales/detail/${r.record_id}`)}>{v}</a> },
    { title: '买家', dataIndex: 'customer_name', width: 140 },
    { title: '渠道', dataIndex: 'channel_name', width: 120 },
    { title: '销售时间', dataIndex: 'sale_time', width: 170, render: formatDate },
    { title: '已到账', dataIndex: 'settled_amount', width: 120, align: 'right', render: formatMoney },
    { title: '状态', dataIndex: 'ship_status', width: 110, render: (v) => <StatusTag value={v} type="shipStatus" /> },
    { title: '备注', dataIndex: 'remark', ellipsis: true },
    { title: '操作', key: 'op', width: 110, render: (_, r) => <Button type="link" onClick={() => history.push(`/sales/detail/${r.record_id}`)}>{r.ship_status === 'locked' ? '去发货' : '详情'}</Button> },
  ];

  return (
    <div>
      <PageHeader title="预定锁单" description="先收款后发货的订单在此集中管理；预定期内商品保持锁定，任何渠道均不得重复出库" extra={<Button className="pill-create-btn" type="primary" icon={<PlusOutlined />} onClick={() => history.push('/sales/create')}>新建预定单</Button>} onRefresh={() => setVersion((v) => v + 1)} />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="新建预定单请在销售开单页选择「创建预定单（先收款后发货）」，系统将保持商品锁定直至扫码出库。" />
      <SearchTable api="/api/sale/page" columns={columns} title="锁定中的预定单" fixedConditions={{ ship_status: { op: 'eq', values: ['locked'] } }} refreshKey={version} />
    </div>
  );
}
