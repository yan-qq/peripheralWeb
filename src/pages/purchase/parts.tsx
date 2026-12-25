import React, { useEffect, useState } from 'react';
import { Alert, AutoComplete, Button, Card, DatePicker, Form, Input, InputNumber, message, Radio, Select, Space, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import PageHeader from '@/components/PageHeader';
import { eq, pageQuery, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import { useOptions } from '@/hooks/useOptions';
import type { Option } from '@/constants';
import dayjs from 'dayjs';

const { Text } = Typography;

type PartCategory = Option & { objectType?: string };
type AttrRow = { key: string; value: string };

export default function PartsPurchase() {
  const [form] = Form.useForm();
  const [sellers, setSellers] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<PartCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [attributesMap, setAttributesMap] = useState<Record<number, AttrRow[]>>({});
  const [productArchives, setProductArchives] = useState<any[]>([]);
  const { options: sourceTypes } = useOptions('sourceType');

  const setAttrRows = (index: number, rows: AttrRow[]) => setAttributesMap((prev) => ({ ...prev, [index]: rows }));
  const addAttr = (index: number) => setAttrRows(index, [...(attributesMap[index] || []), { key: '', value: '' }]);
  const updateAttr = (index: number, attrIndex: number, patch: Partial<AttrRow>) =>
    setAttrRows(index, (attributesMap[index] || []).map((row, i) => (i === attrIndex ? { ...row, ...patch } : row)));
  const removeAttr = (index: number, attrIndex: number) =>
    setAttrRows(index, (attributesMap[index] || []).filter((_, i) => i !== attrIndex));
  const reindexAttributes = (removedIndex: number) => setAttributesMap((prev) => {
    const next: Record<number, AttrRow[]> = {};
    Object.keys(prev).map(Number).sort((a, b) => a - b).forEach((key) => {
      if (key === removedIndex) return;
      next[key > removedIndex ? key - 1 : key] = prev[key];
    });
    return next;
  });

  useEffect(() => {
    Promise.all([loadOptions.customer('seller'), loadOptions.brand(), loadOptions.categoryWithType()]).then(([s, b, c]) => {
      setSellers(s);
      setBrands(b);
      setCategories((c || []).filter((x: any) => x.objectType === 'part'));
    });
    pageQuery<any>('/api/product/page', {
      pageSize: 1000,
      conditions: { object_type: eq('part'), status: eq('enabled') },
    }).then((res) => setProductArchives(res.list || [])).catch(() => {});
  }, []);

  const partArchiveOptions = productArchives.map((p) => ({
    label: `${p.name}${p.code ? ` · ${p.code}` : ''}`,
    value: p.name,
    product: p,
  }));

  const handleArchiveSelect = (index: number, option: any) => {
    const product = option?.product;
    if (!product) return;
    const items = [...(form.getFieldValue('items') || [])];
    const current = { ...(items[index] || {}) };
    current.category_code = product.category_code || current.category_code;
    current.brand_name = product.brand_name || current.brand_name;
    current.model = product.model || current.model;
    current.spec = product.spec || current.spec;
    items[index] = current;
    form.setFieldsValue({ items });
  };

  const submit = async (values: any) => {
    setLoading(true);
    try {
      await request('/api/purchase/create', {
        ...values,
        purchase_time: values.purchase_time ? values.purchase_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        items: values.items.map((it: any, index: number) => ({
          item_type: 'part',
          category_code: it.category_code,
          product_name: it.product_name,
          brand_name: it.brand_name,
          model: it.model,
          spec: it.spec,
          attributes: JSON.stringify((attributesMap[index] || []).reduce((acc: Record<string, string>, row) => {
            if (row.key?.trim()) acc[row.key.trim()] = row.value || '';
            return acc;
          }, {})),
          qty: it.qty || 1,
          price: it.price,
          arrival_status: it.arrival_status || 'unarrived',
        })),
      });
      message.success('散件收购单已创建，审核通过后按分类+名称+品牌+型号+规格自动建档入库');
      form.resetFields();
      setAttributesMap({});
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  return (
    <div>
      <PageHeader title="散件收购入库" description="手工填写名称与外设描述并选择配件分类，审核后按分类+名称+品牌+型号+规格自动建档并按加权平均成本入库" onRefresh={() => location.reload()} />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="散件收购与整机共用收购单；品牌/型号/规格/更多属性将在审核时同步写入配件档案，配件入库单价为入账成本 ÷ 数量。" />
      <Card>
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ purchase_time: dayjs(), apportion_type: 'by_count', items: [{ qty: 1, arrival_status: 'unarrived' }] }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 0, columnGap: 16 }}>
            <Form.Item name="seller_name" label="卖家" rules={[{ required: true, message: '请输入卖家' }]}>
              <AutoComplete options={sellers.map((s) => ({ value: s.label }))} placeholder="选择或输入卖家" />
            </Form.Item>
            <Form.Item name="source_type" label="收购来源" rules={[{ required: true }]}>
              <Select options={sourceTypes} />
            </Form.Item>
            <Form.Item name="purchase_time" label="收购时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="purchaser_name" label="收购员"><Input placeholder="默认当前登录人" /></Form.Item>
            <Form.Item name="fee_amount" label="附加运费"><InputNumber min={0} precision={2} style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="apportion_type" label="费用分摊"><Radio.Group options={OPTIONS.apportionType} /></Form.Item>
          </div>
          <Card size="small" title="配件明细" extra={<Text type="secondary">同一配件可多行录入不同批次单价</Text>}>
            <Form.List name="items">
              {(fields, { add, remove }) => (
                <>
                  {fields.map((field, i) => (
                    <Card key={field.key} size="small" title={<Text type="secondary">第 {i + 1} 项</Text>} extra={<Button type="link" danger icon={<DeleteOutlined />} onClick={() => { remove(field.name); reindexAttributes(field.name); }} />} style={{ marginBottom: 8 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', columnGap: 16 }}>
                        <Form.Item {...field} name={[field.name, 'category_code']} label="配件分类" rules={[{ required: true, message: '请选择分类' }]}>
                          <Select showSearch options={categories} placeholder="选择配件分类" />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'product_name']} label="商品名称" rules={[{ required: true, message: '请选择商品档案或填写商品名称' }]}>
                          <AutoComplete
                            options={partArchiveOptions}
                            placeholder="选择商品档案或输入，如：螺丝"
                            maxLength={100}
                            filterOption
                            onSelect={(_, option) => handleArchiveSelect(field.name, option)}
                          />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'brand_name']} label="品牌">
                          <AutoComplete options={brands.map((b) => ({ value: String(b.value) }))} placeholder="选择或输入品牌" filterOption allowClear />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'model']} label="型号">
                          <Input placeholder="如：M2x6" maxLength={100} />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'spec']} label="规格">
                          <Input placeholder="如：不锈钢/十字" maxLength={200} />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'arrival_status']} label="到货状态">
                          <Select options={OPTIONS.purchaseArrivalStatus} />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'qty']} label="数量" rules={[{ required: true }]}>
                          <InputNumber min={1} max={100000} style={{ width: '100%' }} />
                        </Form.Item>
                        <Form.Item {...field} name={[field.name, 'price']} label="入库单价" rules={[{ required: true }]}>
                          <InputNumber min={0.01} precision={2} style={{ width: '100%' }} prefix="¥" />
                        </Form.Item>
                      </div>
                      <Form.Item label="更多属性">
                        <div style={{ background: '#fafafa', padding: 12, borderRadius: 6 }}>
                          {(attributesMap[field.name] || []).map((row, attrIndex) => (
                            <Space key={attrIndex} style={{ display: 'flex', marginBottom: 8 }}>
                              <Input
                                style={{ width: 220 }}
                                placeholder="属性名，如 头型"
                                value={row.key}
                                onChange={(e) => updateAttr(field.name, attrIndex, { key: e.target.value })}
                              />
                              <Input
                                style={{ width: 280 }}
                                placeholder="属性值，如 圆头"
                                value={row.value}
                                onChange={(e) => updateAttr(field.name, attrIndex, { value: e.target.value })}
                              />
                              <Button type="text" danger icon={<DeleteOutlined />} onClick={() => removeAttr(field.name, attrIndex)} />
                            </Space>
                          ))}
                          <Button type="dashed" icon={<PlusOutlined />} onClick={() => addAttr(field.name)}>添加属性</Button>
                          <div style={{ marginTop: 8 }}>
                            <Text type="secondary" style={{ fontSize: 12 }}>自定义扩展属性，JSON格式保存，用于追溯、报表筛选，不参与档案匹配</Text>
                          </div>
                        </div>
                      </Form.Item>
                    </Card>
                  ))}
                  <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ qty: 1, arrival_status: 'unarrived' })}>添加配件</Button>
                </>
              )}
            </Form.List>
          </Card>
          <Form.Item name="remark" label="备注" style={{ marginTop: 16 }}><Input.TextArea rows={2} /></Form.Item>
          <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>创建散件收购单</Button>
        </Form>
      </Card>
    </div>
  );
}
