import React from 'react';
import { Form, Input, Tag, Typography } from 'antd';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';
import { formatMoney } from '@/utils/request';
import { OPTIONS } from '@/constants';

const { Text } = Typography;

export default function Sellers() {
  return (
    <div>
      <PageHeader title="卖家档案" description="记录历史出售明细与累计收购金额；对隐瞒故障、虚报成色的卖家标记「需留意」" />
      <CrudPage
        title="卖家"
        api="/api/customer"
        fixedConditions={{ customer_type: { op: 'eq', values: ['seller'] } }}
        createExtra={(form, editing) => editing ? null : (
          <Form.Item name="customer_type" initialValue="seller" hidden>
            <Input />
          </Form.Item>
        )}
        fields={[
          { name: 'name', label: '姓名/店铺名', required: true },
          { name: 'phone', label: '联系方式' },
          { name: 'wechat', label: '微信号' },
          { name: 'address', label: '地址' },
          { name: 'flag', label: '卖家标记', type: 'select', options: OPTIONS.customerFlag, initialValue: 'normal' },
          { name: 'preference', label: '货源偏好', type: 'textarea' },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '序号', dataIndex: 'index', align: 'center', width: 60, render: (_, __, index) => index + 1},
          { title: '卖家名称', dataIndex: 'name', align: 'center', width: 180 },
          { title: '联系方式', dataIndex: 'phone', align: 'center', width: 140, render: (v) => v || '-' },
          { title: '微信', dataIndex: 'wechat', align: 'center', width: 140, render: (v) => v || '-' },
          { title: '累计收购金额', dataIndex: 'total_amount', width: 140, align: 'center', render: (v) => <Text strong>{formatMoney(v)}</Text> },
          { title: '标记', dataIndex: 'flag', align: 'center', width: 110, render: (v) => <Tag color={v === 'caution' ? 'red' : 'green'}>{OPTIONS.customerFlag.find((o) => o.value === v)?.label || v}</Tag> },
          { title: '货源偏好', dataIndex: 'preference', align: 'center', ellipsis: true },
          { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
        ]}
        searchFields={['name', 'phone', 'flag']}
      />
    </div>
  );
}
