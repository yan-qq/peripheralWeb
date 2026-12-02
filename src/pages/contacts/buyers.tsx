import React from 'react';
import { Form, Input, Tooltip, Typography } from 'antd';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';
import { formatMoney } from '@/utils/request';

const { Text } = Typography;

export default function Buyers() {
  return (
    <div>
      <PageHeader title="买家档案" description="记录联系方式、按销售到账结算累计的交易额、常用配列与轴体偏好，用于私域复购与售后跟踪" />
      <CrudPage
        title="买家"
        api="/api/customer"
        fixedConditions={{ customer_type: { op: 'eq', values: ['buyer'] } }}
        createExtra={(form, editing) => editing ? null : (
          <Form.Item name="customer_type" initialValue="buyer" hidden>
            <Input />
          </Form.Item>
        )}
        fields={[
          { name: 'name', label: '买家姓名', required: true },
          { name: 'phone', label: '联系方式' },
          { name: 'wechat', label: '微信号' },
          { name: 'address', label: '收货地址' },
          { name: 'preference', label: '偏好（配列/轴体）', type: 'textarea', placeholder: '如：65 配列、线性轴、PBT 键帽' },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '序号', dataIndex: 'index', align: 'center', width: 60, render: (_, __, index) => index + 1},
          { title: '买家姓名', dataIndex: 'name', align: 'center', width: 180 },
          { title: '联系方式', dataIndex: 'phone', align: 'center', width: 150 },
          { title: '微信', dataIndex: 'wechat', align: 'center', width: 150 },
          { title: <Tooltip title="按销售到账结算金额累计，退款到账后同步扣减">累计到账金额</Tooltip>, dataIndex: 'total_amount', width: 150, align: 'center', render: (v) => <Text strong>{formatMoney(v)}</Text> },
          { title: '偏好（配列/轴体）', dataIndex: 'preference', align: 'center', ellipsis: true },
          { title: '地址', dataIndex: 'address', align: 'center', ellipsis: true },
          { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
        ]}
        searchFields={['name', 'phone']}
      />
    </div>
  );
}
