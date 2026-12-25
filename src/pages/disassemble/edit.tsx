import React, { useEffect, useState } from 'react';
import { Alert, AutoComplete, Button, Card, DatePicker, Descriptions, Form, Input, InputNumber, message, Select, Space, Spin, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import { formatMoney, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import dayjs from 'dayjs';

const { Text } = Typography;

export default function DisassembleEdit() {
  const { sn } = useParams<{ sn: string }>();
  const [form] = Form.useForm();
  const [device, setDevice] = useState<any>(null);
  const [devices, setDevices] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [bomDetail, setBomDetail] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const watchedType: string = Form.useWatch('disasm_type', form);
  const isCustom = watchedType === 'custom' || device?.object_type === 'custom';
  const bomItems = bomDetail?.items || [];

  useEffect(() => {
    Promise.all([loadOptions.device(), loadOptions.product('part')]).then(([d, p]) => { setDevices(d); setProducts(p); });
    if (sn) {
      request<any>('/api/device/by_serial', { serial_no: sn }).then((d) => {
        setDevice(d);
        form.setFieldsValue({ device_id: d.record_id, disasm_type: d.object_type === 'custom' ? 'custom' : 'device' });
      }).catch(() => {});
    }
  }, [sn]);

  useEffect(() => {
    if (device?.object_type === 'custom' && device?.bom_id) {
      request<any>('/api/bom/one', { record_id: device.bom_id }).then(setBomDetail).catch(() => setBomDetail(null));
    } else {
      setBomDetail(null);
    }
  }, [device?.record_id, device?.bom_id, device?.object_type]);

  const loadDeviceInfo = async (recordId: string) => {
    try {
      const d = await request<any>('/api/device/one', { record_id: recordId });
      setDevice(d);
      form.setFieldsValue({ disasm_type: d.object_type === 'custom' ? 'custom' : 'device' });
    } catch { /* 已提示 */ }
  };

  const customBlocked = isCustom && (!device || device.object_type !== 'custom' || device.status !== 'saleable' || device.lock_status === 1 || !device.bom_id);

  const validateCustomItems = () => {
    if (!isCustom) return null;
    if (!bomItems.length) return '客制改配必须存在设备来源 BOM';
    for (const it of items) {
      if (!it.product_id) return '请选择拆出物料';
      const bomItem = bomItems.find((x: any) => x.product_id === it.product_id);
      if (!bomItem) return '拆出物料必须属于设备来源 BOM';
      const used = items.filter((x) => x.product_id === it.product_id).reduce((sum, x) => sum + Number(x.qty || 0), 0);
      if (used > Number(bomItem.qty || 0)) return `物料「${bomItem.product_name || it.product_id}」累计拆出数量不能超过 BOM 用量 ${bomItem.qty}`;
    }
    return null;
  };

  const submit = async (values: any) => {
    if (!items.length) return message.warning('请至少添加一项产出配件');
    if (customBlocked) return message.warning('客制改配设备必须为可售、未锁定且存在来源 BOM');
    const invalid = validateCustomItems();
    if (invalid) return message.warning(invalid);
    setLoading(true);
    try {
      const res = await request<any>('/api/disassembly/create', {
        ...values,
        disasm_time: values.disasm_time ? values.disasm_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        items,
      });
      message.success(`拆件单 ${res.order_no} 已生效，配件已回库，原序列号退出库存`);
      history.push('/inventory/units');
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const customProductOptions = isCustom && bomItems.length
    ? products.filter((p) => bomItems.some((x: any) => x.product_id === p.value))
    : products;

  return (
    <div>
      <PageHeader title="拆件单" description="无法修复的整机拆解为可用配件；客制改配只能拆出设备来源 BOM 中的物料，已锁定设备禁止拆件" />
      <Spin spinning={loading}>
        {device && <Card title="待拆件单品" style={{ marginBottom: 16 }}>
          <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small">
            <Descriptions.Item label="序列号" span={2}><Text code copyable>{device.serial_no}</Text></Descriptions.Item>
            <Descriptions.Item label="商品">{device.product_name}</Descriptions.Item>
            <Descriptions.Item label="当前状态">{OPTIONS.deviceStatus.find((o) => o.value === device.status)?.label || device.status}</Descriptions.Item>
            <Descriptions.Item label="账面成本">{formatMoney(Number(device.cost || 0) + Number(device.extra_cost || 0))}</Descriptions.Item>
            <Descriptions.Item label="锁定状态">{device.lock_status === 1 ? <Text type="danger">已锁定，禁止拆件</Text> : '未锁定'}</Descriptions.Item>
            <Descriptions.Item label="来源 BOM">{device.bom_id ? bomDetail?.bom?.bom_code ? `${bomDetail.bom.bom_code} ${bomDetail.bom.version}` : device.bom_id : '-'}</Descriptions.Item>
          </Descriptions>
        </Card>}
        <Card>
          {device?.lock_status === 1 && <Alert type="error" showIcon style={{ marginBottom: 16 }} message="该设备已被销售单锁定，无法拆件。" />}
          {isCustom && (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
              message="客制改配校验：只允许拆出来源 BOM 中的启用配件，同一物料累计拆出数量不能超过 BOM 用量；允许少拆。"
              description={bomItems.length ? `来源配方：${bomDetail?.bom?.bom_code || ''} ${bomDetail?.bom?.version || ''}` : '未识别到来源 BOM，无法提交客制改配拆件。'}
            />
          )}
          <Form form={form} layout="vertical" onFinish={submit} initialValues={{ disasm_type: 'device', disasm_time: dayjs() }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>
              <Form.Item name="device_id" label="拆解设备" rules={[{ required: true, message: '请选择设备' }]}>
                <Select showSearch options={devices} placeholder="选择序列号" onChange={(v) => loadDeviceInfo(v)} />
              </Form.Item>
              <Form.Item name="disasm_type" label="拆件类型" rules={[{ required: true }]}><Select options={OPTIONS.disasmType} /></Form.Item>
              <Form.Item name="disassembler_name" label="拆解人"><Input placeholder="默认当前登录人" /></Form.Item>
              <Form.Item name="disasm_time" label="拆解时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="loss_amount" label="报废损失（留空自动按账面差额计算；填 0 表示零损失）"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
            </div>
            <Card size="small" title="产出配件清单" extra={<Text type="secondary">配件按账面成本加权平均回补库存；单价留空自动取账面成本，填 0 表示零成本</Text>}>
              {items.map((it, i) => (
                <Space key={i} style={{ display: 'flex', marginBottom: 8 }}>
                  <Select showSearch style={{ width: 260 }} options={customProductOptions} value={it.product_id} placeholder="选择配件 SKU" onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, product_id: v } : x))} />
                  <InputNumber min={1} value={it.qty} onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, qty: v } : x))} />
                  <InputNumber min={0} precision={2} placeholder="账面单价（留空自动，0 为显式零成本）" value={it.unit_cost} onChange={(v) => setItems(items.map((x, idx) => idx === i ? { ...x, unit_cost: v } : x))} />
                  <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setItems(items.filter((_, idx) => idx !== i))} />
                </Space>
              ))}
              <Button type="dashed" icon={<PlusOutlined />} onClick={() => setItems([...items, { qty: 1 }])}>添加产出配件</Button>
            </Card>
            <Form.Item name="remark" label="备注" style={{ marginTop: 16 }}><Input.TextArea rows={2} /></Form.Item>
            <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading} disabled={device?.lock_status === 1 || customBlocked}>提交拆件单</Button>
          </Form>
        </Card>
      </Spin>
    </div>
  );
}
