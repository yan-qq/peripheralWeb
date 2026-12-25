import React, { useEffect, useState } from 'react';
import {
  Alert, AutoComplete, Button, Card, Descriptions, Form, Input, message, Select,
  Space, Spin, Tag, Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import UploadImages from '@/components/UploadImages/UploadImages';
import { formatDate, formatMoney, parseJsonArray, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';

const { Text } = Typography;

export default function DeviceEdit() {
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [device, setDevice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [brands, setBrands] = useState<Option[]>([]);
  const [conditions, setConditions] = useState<Option[]>([]);
  const [faults, setFaults] = useState<Option[]>([]);
  const [attributes, setAttributes] = useState<{ key: string; value: string }[]>([]);

  useEffect(() => {
    Promise.all([
      loadOptions.brand(),
      loadOptions.dict('condition'),
      loadOptions.dict('fault'),
    ]).then(([b, c, f]) => { setBrands(b); setConditions(c); setFaults(f); });
  }, []);

  useEffect(() => {
    request<any>('/api/device/one', { record_id: id }).then((d) => {
      setDevice(d);
      let attrs: Record<string, any> = {};
      try { attrs = JSON.parse(d.attributes || '{}'); } catch { attrs = {}; }
      setAttributes(Object.entries(attrs || {}).map(([key, value]) => ({ key, value: String(value ?? '') })));
      form.setFieldsValue({
        brand_name: d.brand_name,
        model: d.model,
        spec: d.spec,
        condition_grade: d.condition_grade,
        flaw_desc: d.flaw_desc,
        faults: parseJsonArray(d.faults),
        photos: parseJsonArray(d.photos),
        location: d.location,
        remark: d.remark,
      });
    }).catch(() => {}).finally(() => setLoading(false));
  }, [id]);

  const submit = async (values: any) => {
    setSaving(true);
    try {
      const attrs = attributes.reduce((acc: Record<string, string>, row) => {
        if (row.key?.trim()) acc[row.key.trim()] = row.value || '';
        return acc;
      }, {});
      await request('/api/device/update', {
        record_id: id,
        brand_name: values.brand_name || undefined,
        model: values.model || undefined,
        spec: values.spec || undefined,
        attributes: JSON.stringify(attrs),
        condition_grade: values.condition_grade,
        flaw_desc: values.flaw_desc,
        faults: JSON.stringify(values.faults || []),
        photos: JSON.stringify((values.photos || []).map((p: any) => (typeof p === 'string' ? p : p.url))),
        location: values.location,
        remark: values.remark,
      });
      message.success('单品信息已更新');
      history.push(`/trace/${device?.serial_no || ''}`);
    } catch { /* 已提示 */ } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="整机单品维护" description="维护品牌、型号、规格、更多属性与验机信息；商品状态只能通过业务单据流转" />
      <Spin spinning={loading}>
        {!device ? <Alert type="error" showIcon message="单品不存在或加载失败" /> : <>
          <Card title="单品档案" style={{ marginBottom: 16 }} extra={<StatusTag value={device.status} type="deviceStatus" />}>
            <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small">
              <Descriptions.Item label="序列号" span={2}><Text copyable code>{device.serial_no}</Text></Descriptions.Item>
              <Descriptions.Item label="商品名称">{device.product_name}</Descriptions.Item>
              <Descriptions.Item label="分类编码">{device.category_code || '-'}</Descriptions.Item>
              <Descriptions.Item label="对象类型">{OPTIONS.objectType.find((o) => o.value === device.object_type)?.label || device.object_type}</Descriptions.Item>
              <Descriptions.Item label="收购卖家">{device.seller_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="收购时间">{formatDate(device.purchase_time)}</Descriptions.Item>
              <Descriptions.Item label="收购成本">{formatMoney(device.cost)}</Descriptions.Item>
              <Descriptions.Item label="追加成本">{formatMoney(device.extra_cost)}</Descriptions.Item>
              <Descriptions.Item label="当前仓位">{device.warehouse_name || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>
          <Card title="可维护信息">
            <Alert type="info" showIcon style={{ marginBottom: 16 }} message="序列号、成本、状态与仓位由业务单据维护，此处仅更新档案与验机描述。" />
            <Form form={form} layout="vertical" onFinish={submit}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>
                <Form.Item name="brand_name" label="品牌">
                  <AutoComplete options={brands.map((b) => ({ value: String(b.value) }))} placeholder="选择历史品牌或直接输入" filterOption allowClear />
                </Form.Item>
                <Form.Item name="model" label="型号"><Input placeholder="如：Keychron K8" maxLength={100} /></Form.Item>
                <Form.Item name="spec" label="规格"><Input placeholder="如：65 配列 / 铝壳 / 热插拔" maxLength={100} /></Form.Item>
                <Form.Item name="condition_grade" label="成色"><Select options={conditions} allowClear placeholder="选择成色" /></Form.Item>
                <Form.Item name="location" label="货位"><Input placeholder="如：A-03-02" /></Form.Item>
              </div>
              <Form.Item label="更多属性">
                <div style={{ background: '#fafafa', padding: 12, borderRadius: 6 }}>
                  {attributes.map((row, i) => (
                    <Space key={i} style={{ display: 'flex', marginBottom: 8 }}>
                      <Input style={{ width: 180 }} placeholder="属性名，如 轴体类型" value={row.key} onChange={(e) => setAttributes(attributes.map((x, idx) => idx === i ? { ...x, key: e.target.value } : x))} />
                      <Input style={{ width: 240 }} placeholder="属性值，如 线性轴" value={row.value} onChange={(e) => setAttributes(attributes.map((x, idx) => idx === i ? { ...x, value: e.target.value } : x))} />
                      <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setAttributes(attributes.filter((_, idx) => idx !== i))} />
                    </Space>
                  ))}
                  <Button type="dashed" icon={<PlusOutlined />} onClick={() => setAttributes([...attributes, { key: '', value: '' }])}>添加属性</Button>
                  <div style={{ marginTop: 8 }}><Text type="secondary" style={{ fontSize: 12 }}>以 JSON 对象串保存，可在追溯页查看。</Text></div>
                </div>
              </Form.Item>
              <Form.Item name="faults" label="故障标签"><Select mode="multiple" options={faults} placeholder="可多选" allowClear /></Form.Item>
              <Form.Item name="flaw_desc" label="瑕疵描述"><Input.TextArea rows={2} placeholder="外观瑕疵描述" /></Form.Item>
              <Form.Item name="photos" label="验机实拍图"><UploadImages /></Form.Item>
              <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
              <Space>
                <Button className="pill-create-btn" type="primary" htmlType="submit" loading={saving}>保存单品信息</Button>
                <Button onClick={() => history.back()}>返回</Button>
              </Space>
            </Form>
          </Card>
        </>}
      </Spin>
    </div>
  );
}
