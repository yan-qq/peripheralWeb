import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Descriptions, Form, Input, InputNumber, message, Select, Space, Spin, Table, Tag, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { formatMoney, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';

const { Text } = Typography;

export default function RepairEdit() {
  const { id } = useParams<{ id: string }>();
  const [createForm] = Form.useForm();
  const [finishForm] = Form.useForm();
  const [data, setData] = useState<any>(null);
  const [devices, setDevices] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      loadOptions.device({ status: { op: 'eq', values: ['pending_repair'] } }),
      loadOptions.product('part'),
    ]).then(([d, p]) => { setDevices(d); setProducts(p); });
  }, []);

  useEffect(() => {
    if (id) request<any>('/api/repair/one', { record_id: id }).then((res) => { setData(res); setItems(res.items || []); });
  }, [id, version]);

  const createOrder = async (values: any) => {
    setLoading(true);
    try {
      const res = await request<any>('/api/repair/create', values);
      message.success(`维修工单 ${res.order_no} 已创建，设备进入维修中`);
      history.push(`/repair/edit/${res.record_id}`);
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const finishOrder = async (values: any) => {
    setLoading(true);
    try {
      await request('/api/repair/finish', {
        record_id: id,
        ...values,
        items: items.map((i) => ({ product_id: typeof i.product_id === 'string' ? i.product_id : i.product_id, qty: i.qty })),
      });
      message.success('工单已结单，耗材成本已计入整机并扣减库存');
      setVersion((v) => v + 1);
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const itemColumns: ColumnsType<any> = [
    { title: '配件 SKU', dataIndex: 'product_id', render: (v) => products.find((p) => p.value === v)?.label || v },
    { title: '数量', dataIndex: 'qty', width: 100 },
    { title: '单价（加权平均）', dataIndex: 'unit_cost', width: 150, render: (v) => v ? formatMoney(v) : '结单时计算' },
    { title: '成本', dataIndex: 'cost', width: 120, render: (v) => v ? formatMoney(v) : '-' },
  ];

  const order = data?.order;
  return (
    <div>
      <PageHeader title={id ? '维修工单' : '新建维修工单'} description="仅待维修设备可建单；结单自动扣减配件库存并追加到整机成本" />
      {!id ? (
        <Card title="创建维修工单">
          <Alert type="info" showIcon style={{ marginBottom: 16 }} message="设备须经质检判定为「待维修」后才可创建维修工单。" />
          <Form form={createForm} layout="vertical" onFinish={createOrder}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', columnGap: 16 }}>
              <Form.Item name="device_id" label="待维修设备" rules={[{ required: true, message: '请选择设备' }]}>
                <Select showSearch options={devices} placeholder="选择序列号" />
              </Form.Item>
              <Form.Item name="fault_desc" label="故障描述" rules={[{ required: true, message: '请输入故障描述' }]}>
                <Input.TextArea rows={2} placeholder="质检结论与客户反馈的故障现象" />
              </Form.Item>
            </div>
            <Form.Item name="repair_items_desc" label="计划维修项目"><Input placeholder="如：清洁、换轴、补键帽、修接口" /></Form.Item>
            <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
            <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>创建工单</Button>
          </Form>
        </Card>
      ) : (
        <Spin spinning={loading}>
          {order && <>
            <Card style={{ marginBottom: 16 }} title={`工单 ${order.order_no}`} extra={<StatusTag value={order.status} type="repairStatus" />}>
              <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small">
                <Descriptions.Item label="序列号" span={2}>{order.serial_no}</Descriptions.Item>
                <Descriptions.Item label="状态"><StatusTag value={order.status} type="repairStatus" /></Descriptions.Item>
                <Descriptions.Item label="故障描述" span={2}>{order.fault_desc}</Descriptions.Item>
                <Descriptions.Item label="维修项目">{order.repair_items_desc || '-'}</Descriptions.Item>
                <Descriptions.Item label="工时费">{formatMoney(order.labor_cost)}</Descriptions.Item>
                <Descriptions.Item label="耗材成本">{formatMoney(order.material_cost)}</Descriptions.Item>
                <Descriptions.Item label="维修结果">{order.result ? <StatusTag value={order.result} type="repairResult" /> : '-'}</Descriptions.Item>
              </Descriptions>
            </Card>

            {order.status === 'repairing' ? (
              <Card title="结单登记">
                <Form form={finishForm} layout="vertical" onFinish={finishOrder} initialValues={{ result: 'fixed' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>
                    <Form.Item name="result" label="维修结果" rules={[{ required: true }]}><Select options={OPTIONS.repairResult} /></Form.Item>
                    <Form.Item name="labor_cost" label="维修工时费"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
                  </div>
                  <Card size="small" title="更换配件领用" extra={<Text type="secondary">按加权平均价扣减库存并计入整机成本</Text>}>
                    <Table rowKey={(_, i) => String(i)} columns={itemColumns} dataSource={items} pagination={false} size="small" />
                    <Space style={{ marginTop: 12, display: 'flex' }}>
                      <Select
                        id="new-part-id"
                        showSearch
                        style={{ width: 240 }}
                        options={products}
                        placeholder="选择配件 SKU"
                        onChange={(v) => { (window as any).__newPart = v; }}
                      />
                      <Button icon={<PlusOutlined />} onClick={() => {
                        const productId = (window as any).__newPart;
                        if (!productId) return message.warning('请先选择配件');
                        setItems([...items, { product_id: productId, qty: 1 }]);
                        (window as any).__newPart = undefined;
                      }}>添加</Button>
                    </Space>
                    {items.map((it, i) => (
                      <Space key={i} style={{ marginTop: 8 }}>
                        <Text style={{ width: 220 }}>{products.find((p) => p.value === it.product_id)?.label || it.product_id}</Text>
                        <InputNumber min={1} value={it.qty} onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, qty: v } : x))} />
                        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setItems(items.filter((_, idx) => idx !== i))} />
                      </Space>
                    ))}
                  </Card>
                  <Form.Item name="remark" label="结单备注" style={{ marginTop: 16 }}><Input.TextArea rows={2} /></Form.Item>
                  <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>确认结单</Button>
                </Form>
              </Card>
            ) : (
              <Card title="领用明细"><Table rowKey="record_id" columns={itemColumns} dataSource={items} pagination={false} /></Card>
            )}
          </>}
        </Spin>
      )}
    </div>
  );
}
