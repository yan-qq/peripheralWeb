import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Form, Input, InputNumber, message, Select, Space, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import { request } from '@/utils/request';
import { loadOptions } from '@/constants';
import type { Option } from '@/constants';
import dayjs from 'dayjs';

const { Text } = Typography;

export default function AssemblyDismantle() {
  const [form] = Form.useForm();
  const [devices, setDevices] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      loadOptions.device({ status: { op: 'eq', values: ['saleable'] }, object_type: { op: 'eq', values: ['custom'] } }),
      loadOptions.product('part'),
    ]).then(([d, p]) => { setDevices(d); setProducts(p); });
  }, []);

  const submit = async (values: any) => {
    setLoading(true);
    try {
      const res = await request<any>('/api/disassembly/create', {
        ...values,
        disasm_type: 'custom',
        disasm_time: values.disasm_time ? values.disasm_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        items,
      });
      message.success(`拆装单 ${res.order_no} 已生效，拆出配件已回库，成本差额已调整`);
      history.push('/assembly');
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader title="拆装单（客制逆向拆件）" description="用于客户改配、换轴、换键帽等场景：成品库存扣减，拆出配件回库，成本差额记入单品调整" />
      <Card>
        <Alert type="info" showIcon style={{ marginBottom: 16 }} message="仅「良品可售」状态的客制成品可逆向拆装；已锁定成品禁止拆件。" />
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ disasm_type: 'custom', disasm_time: dayjs() }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', columnGap: 16 }}>
            <Form.Item name="device_id" label="客制成品序列号" rules={[{ required: true, message: '请选择成品' }]}>
              <Select showSearch options={devices} placeholder="选择客制成品" />
            </Form.Item>
            <Form.Item name="disassembler_name" label="操作师傅"><Input placeholder="默认当前登录人" /></Form.Item>
            <Form.Item name="disasm_time" label="拆装时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="loss_amount" label="成本差额（留空自动按账面差额计算）"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
          </div>
          <Card size="small" title="拆出配件回库">
            {items.map((_, i) => (
              <Space key={i} style={{ display: 'flex', marginBottom: 8 }}>
                <Select showSearch style={{ width: 260 }} options={products} placeholder="选择配件 SKU" value={items[i].product_id || undefined} onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, product_id: v } : x))} />
                <InputNumber min={1} value={items[i].qty || 1} onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, qty: v } : x))} />
                <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setItems(items.filter((__, idx) => idx !== i))} />
              </Space>
            ))}
            <Button type="dashed" icon={<PlusOutlined />} onClick={() => setItems([...items, { qty: 1 }])}>添加拆出配件</Button>
          </Card>
          <Form.Item name="remark" label="改配说明" style={{ marginTop: 16 }}><Input.TextArea rows={2} placeholder="如：客户要求更换为线性轴与 PBT 键帽" /></Form.Item>
          <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>提交拆装单</Button>
        </Form>
      </Card>
    </div>
  );
}
