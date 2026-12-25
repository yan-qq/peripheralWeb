import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, Descriptions, Form, Input, InputNumber, message, Row, Space, Spin, Switch, Upload } from 'antd';
import { UploadOutlined } from '@ant-design/icons';
import PageHeader from '@/components/PageHeader';
import { request } from '@/utils/request';
import { resolveFileUrl, uploadImage } from '@/utils/upload';
import type { FileRecord } from '@/utils/upload';

/** 商家联系信息：系统参数 key、表单字段名、中文名 */
const CONTACT_FIELDS = [
  { key: 'contact.wechat_id', name: 'wechat_id', label: '客服微信号' },
  { key: 'contact.qr_url', name: 'qr_url', label: '微信二维码' },
  { key: 'contact.subtitle', name: 'subtitle', label: '商家副标题' },
  { key: 'contact.service_time', name: 'service_time', label: '每日服务时间' },
  { key: 'contact.reply_time', name: 'reply_time', label: '平均回复时效' },
  { key: 'contact.online_text', name: 'online_text', label: '在线状态文字' },
  { key: 'contact.scan_title', name: 'scan_title', label: '扫码标题' },
  { key: 'contact.scan_hint', name: 'scan_hint', label: '扫码提示' },
  { key: 'contact.support_title', name: 'support_title', label: '服务范围标题' },
  { key: 'contact.support_desc', name: 'support_desc', label: '服务范围说明' },
  { key: 'contact.page_note', name: 'page_note', label: '商家页底部说明' },
];

const CONTACT_DEFAULTS: Record<string, string> = {
  wechat_id: 'cisax_Service',
  qr_url: '',
  subtitle: 'cisax 外设馆 · 在线客服',
  service_time: '09:00 - 22:00',
  reply_time: '5 分钟内',
  online_text: '客服在线',
  scan_title: '微信扫码咨询',
  scan_hint: '打开微信扫一扫，或截图后在微信中识别二维码',
  support_title: '全程支持',
  support_desc: '选购 · 售后咨询',
  page_note: '添加客服微信后可直接发送商品截图，获取一对一选购与售后建议',
};

function QrUploader({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  const [uploading, setUploading] = useState(false);
  const preview = value ? resolveFileUrl(value) : '';

  const doUpload = async (file: File) => {
    setUploading(true);
    try {
      await uploadImage({
        file,
        onSuccess: (record: FileRecord) => onChange?.(record.url),
        onError: () => undefined,
      } as any, 'H5 联系商家-微信二维码');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Space align="start" size={16} wrap>
      <div style={{
        width: 132, height: 132, borderRadius: 12, border: '1px solid #f0f0f0',
        background: '#fafafa', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
      }}>
        {preview
          ? <img src={preview} alt="二维码预览" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          : <span style={{ color: '#bfbfbf', fontSize: 12 }}>暂无二维码</span>}
      </div>
      <Space direction="vertical" size={10} style={{ width: 420, maxWidth: '100%' }}>
        <Upload
          accept="image/*"
          showUploadList={false}
          customRequest={(option) => { doUpload(option.file as File); }}
        >
          <Button icon={<UploadOutlined />} loading={uploading}>上传二维码图片</Button>
        </Upload>
        <Input
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder="也可直接填写图片地址，如 /files/xxx.png"
          allowClear
        />
        <span style={{ fontSize: 12, color: '#8c8c8c' }}>建议使用正方形二维码图片（PNG/JPG）；上传后自动填充地址。</span>
      </Space>
    </Space>
  );
}

export default function SystemSettings() {
  const [form] = Form.useForm();
  const [contactForm] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [ids, setIds] = useState<Record<string, string>>({});

  const loadParams = async () => {
    setLoading(true);
    try {
      const res = await request<any>('/api/basic/sys_param/page', {
        pagination: { offset: 0, limit: 200 },
        conditions: {},
      }, { silent: true });
      const rows = res?.list || [];
      const map: Record<string, string> = {};
      const values: any = { negative_stock: false, stagnant_days: 90 };
      const contactValues: Record<string, string> = { ...CONTACT_DEFAULTS };
      rows.forEach((r: any) => {
        map[r.param_key] = r.record_id;
        if (r.param_key === 'part.negative.stock') values.negative_stock = r.param_value === '1';
        if (r.param_key === 'device.stagnant.days') values.stagnant_days = Number(r.param_value || 90);
        if (typeof r.param_key === 'string' && r.param_key.startsWith('contact.')) {
          const field = r.param_key.slice('contact.'.length);
          if (field in CONTACT_DEFAULTS && r.param_value) contactValues[field] = r.param_value;
        }
      });
      setIds(map);
      form.setFieldsValue(values);
      contactForm.setFieldsValue(contactValues);
    } catch {
      /* 已提示 */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadParams();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const saveContact = async (values: any) => {
    setSavingContact(true);
    try {
      const nextIds = { ...ids };
      for (const f of CONTACT_FIELDS) {
        const raw = String(values[f.name] ?? '').trim();
        const paramValue = raw || CONTACT_DEFAULTS[f.name];
        if (!paramValue) continue;
        if (nextIds[f.key]) {
          await request('/api/basic/sys_param/update', { record_id: nextIds[f.key], param_value: paramValue });
        } else {
          const created = await request<any>('/api/basic/sys_param/create', {
            param_key: f.key,
            param_value: paramValue,
            remark: `H5 联系商家-${f.label}`,
          });
          if (created?.record_id) nextIds[f.key] = created.record_id;
        }
      }
      setIds(nextIds);
      message.success('商家联系信息已保存，H5 刷新后生效');
      await loadParams();
    } catch { /* 已提示 */ } finally { setSavingContact(false); }
  };

  return (
    <div>
      <PageHeader title="系统参数" description="商家联系信息展示配置、库存控制与业务阈值配置；负库存开启需管理员授权" />
      <Spin spinning={loading}>
        <Card title="商家联系信息（H5）" style={{ marginBottom: 16 }}>
          <Alert
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
            message="用于 H5 商家页（/merchant）与“联系商家”弹窗的二维码、微信号及服务说明，保存后刷新 H5 即生效。"
          />
          <Form form={contactForm} layout="vertical" onFinish={saveContact} initialValues={CONTACT_DEFAULTS}>
            <Row gutter={16}>
              <Col span={24}>
                <Form.Item
                  name="qr_url"
                  label="微信二维码"
                  rules={[{ required: true, message: '请上传二维码图片或填写图片地址' }]}
                >
                  <QrUploader />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="wechat_id" label="客服微信号" rules={[{ required: true, message: '请输入客服微信号' }]}>
                  <Input placeholder="如 cisax_Service" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="subtitle" label="商家副标题">
                  <Input placeholder="如 cisax 外设馆 · 在线客服" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="service_time" label="每日服务时间" rules={[{ required: true, message: '请输入每日服务时间' }]}>
                  <Input placeholder="如 09:00 - 22:00" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="reply_time" label="平均回复时效" rules={[{ required: true, message: '请输入平均回复时效' }]}>
                  <Input placeholder="如 5 分钟内" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="online_text" label="在线状态文字">
                  <Input placeholder="如 客服在线" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="scan_title" label="扫码标题">
                  <Input placeholder="如 微信扫码咨询" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24}>
                <Form.Item name="scan_hint" label="扫码提示">
                  <Input placeholder="如 打开微信扫一扫，或截图后在微信中识别二维码" maxLength={200} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="support_title" label="服务范围标题">
                  <Input placeholder="如 全程支持" maxLength={100} />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="support_desc" label="服务范围说明">
                  <Input placeholder="如 选购 · 售后咨询" maxLength={100} />
                </Form.Item>
              </Col>
              <Col span={24}>
                <Form.Item name="page_note" label="商家页底部说明">
                  <Input placeholder="展示在商家页面底部的提示文案" maxLength={200} />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button className="pill-create-btn" type="primary" htmlType="submit" loading={savingContact}>保存联系信息</Button>
            </Form.Item>
          </Form>
        </Card>

        <Card title="库存与预警" style={{ marginBottom: 16 }}>
          <Form form={form} layout="vertical" onFinish={save} initialValues={{ negative_stock: false, stagnant_days: 90 }}>
            <Form.Item name="negative_stock" label="允许配件负库存" valuePropName="checked">
              <Switch checkedChildren="开启" unCheckedChildren="关闭" />
            </Form.Item>
            <Form.Item name="stagnant_days" label="整机呆滞库存天数阈值" rules={[{ required: true, message: '请输入天数' }]}>
              <InputNumber min={1} style={{ width: 220 }} addonAfter="天" />
            </Form.Item>
            <Form.Item style={{ marginBottom: 0 }}>
              <Button className="pill-create-btn" type="primary" htmlType="submit" loading={saving}>保存参数</Button>
            </Form.Item>
          </Form>
        </Card>
      </Spin>
      <Card title="参数说明">
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="库存与预警参数会影响全系统的库存与预警逻辑，请谨慎操作。"
        />
        <Descriptions column={1} bordered size="small">
          <Descriptions.Item label="contact.qr_url">H5 商家页与联系弹窗展示的微信二维码图片地址，可上传生成。</Descriptions.Item>
          <Descriptions.Item label="contact.wechat_id">H5 展示并可一键复制的客服微信号。</Descriptions.Item>
          <Descriptions.Item label="contact.subtitle / online_text">商家副标题与在线状态标签文字。</Descriptions.Item>
          <Descriptions.Item label="contact.scan_title / scan_hint">二维码下方的扫码标题与操作提示。</Descriptions.Item>
          <Descriptions.Item label="contact.service_time / reply_time">每日服务时间与平均回复时效，同时用于弹窗底部说明。</Descriptions.Item>
          <Descriptions.Item label="contact.support_title / support_desc">商家页第三栏服务范围标题与说明。</Descriptions.Item>
          <Descriptions.Item label="contact.page_note">商家页底部的补充说明文案。</Descriptions.Item>
          <Descriptions.Item label="part.negative.stock">开启后配件允许负库存出库，每笔均记录日志并在报表中单独列示，补货入库后自动冲抵。</Descriptions.Item>
          <Descriptions.Item label="device.stagnant.days">可售仓中入库超过该天数的整机单品标记为呆滞库存，默认 90 天。</Descriptions.Item>
        </Descriptions>
      </Card>
    </div>
  );
}
