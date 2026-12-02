import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Descriptions, Form, InputNumber, message, Spin, Switch } from 'antd';
import PageHeader from '@/components/PageHeader';
import { request } from '@/utils/request';

export default function SystemSettings() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ids, setIds] = useState<Record<string, string>>({});

  useEffect(() => {
    setLoading(true);
    request<any>('/api/basic/sys_param/page', { pagination: { offset: 0, limit: 100 }, conditions: {} }, { silent: true }).then((res) => {
      const rows = res?.list || [];
      const map: Record<string, string> = {};
      const values: any = { negative_stock: false, stagnant_days: 90 };
      rows.forEach((r: any) => {
        map[r.param_key] = r.record_id;
        if (r.param_key === 'part.negative.stock') values.negative_stock = r.param_value === '1';
        if (r.param_key === 'device.stagnant.days') values.stagnant_days = Number(r.param_value || 90);
      });
      setIds(map);
      form.setFieldsValue(values);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const save = async (values: any) => {
    setSaving(true);
    try {
      const payloads = [
        { record_id: ids['part.negative.stock'], param_value: values.negative_stock ? '1' : '0' },
        { record_id: ids['device.stagnant.days'], param_value: String(values.stagnant_days) },
      ].filter((p) => p.record_id);
      for (const p of payloads) await request('/api/basic/sys_param/update', p);
      message.success(payloads.length ? '系统参数已保存' : '参数记录未初始化，请联系管理员');
    } catch { /* 已提示 */ } finally { setSaving(false); }
  };

  return (
    <div>
      <PageHeader title="系统参数" description="库存控制与业务阈值配置；负库存开启需管理员授权" />
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="修改系统参数会影响全系统的库存与预警逻辑，请谨慎操作。" />
      <Spin spinning={loading}>
        <Card title="库存与预警" style={{ marginBottom: 16 }}>
          <Form form={form} layout="vertical" onFinish={save} initialValues={{ negative_stock: false, stagnant_days: 90 }}>
            <Form.Item name="negative_stock" label="允许配件负库存" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
            <Form.Item name="stagnant_days" label="整机呆滞库存天数阈值" rules={[{ required: true, message: '请输入天数' }]}>
              <InputNumber min={1} style={{ width: 220 }} addonAfter="天" />
            </Form.Item>
            <Form.Item>
              <Button type="primary" htmlType="submit" loading={saving}>保存参数</Button>
            </Form.Item>
          </Form>
        </Card>
      </Spin>
      <Card title="参数说明">
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="part.negative.stock">开启后配件允许负库存出库，每笔均记录日志并在报表中单独列示，补货入库后自动冲抵。</Descriptions.Item>
          <Descriptions.Item label="device.stagnant.days">可售仓中入库超过该天数的整机单品标记为呆滞库存，默认 90 天。</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}
