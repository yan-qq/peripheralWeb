import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, AutoComplete, Button, Card, DatePicker, Form, Input, InputNumber, message, Radio, Select,
  Space, Tag, Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import UploadImages from '@/components/UploadImages/UploadImages';
import { useOptions } from '@/hooks/useOptions';
import { eq, pageQuery, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import dayjs from 'dayjs';

const { Text } = Typography;

type AttrRow = { key: string; value: string };

type Item = {
  item_type: string;
  category_code?: string;
  product_name?: string;
  goods_name?: string;
  brand_name?: string;
  model?: string;
  spec?: string;
  attributes?: string;
  condition_grade?: string;
  flaw_desc?: string;
  faults?: string[];
  photos?: string[];
  price?: number;
  qty?: number;
  arrival_status?: string;
  remark?: string;
};

export default function PurchaseEdit() {
  const { id } = useParams<{ id?: string }>();
  const [form] = Form.useForm();
  const [sellers, setSellers] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [conditionOptions, setConditionOptions] = useState<Option[]>([]);
  const [faultOptions, setFaultOptions] = useState<Option[]>([]);
  const { options: sourceOptions } = useOptions('sourceType');
  const [loading, setLoading] = useState(false);
  const [feeAmount, setFeeAmount] = useState(0);
  const [apportion, setApportion] = useState('by_count');
  const [orderStatus, setOrderStatus] = useState<string>();
  const [attributesMap, setAttributesMap] = useState<Record<number, AttrRow[]>>({});
  const [productArchives, setProductArchives] = useState<any[]>([]);
  const [selectedArchives, setSelectedArchives] = useState<Record<number, any>>({});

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

  const reindexArchives = (removedIndex: number) => setSelectedArchives((prev) => {
    const next: Record<number, any> = {};
    Object.keys(prev).map(Number).sort((a, b) => a - b).forEach((key) => {
      if (key === removedIndex) return;
      next[key > removedIndex ? key - 1 : key] = prev[key];
    });
    return next;
  });

  const watchedItems: any[] = Form.useWatch('items', form) || [];
  const hasUnarrived = watchedItems.some((it: any) => (it?.arrival_status || 'unarrived') !== 'arrived');

  const archiveOptionsFor = (itemType?: string) => productArchives
    .filter((p) => (itemType === 'part' ? p.object_type === 'part' : ['device'].includes(p.object_type)))
    .map((p) => ({
      label: `${p.name}${p.code ? ` · ${p.code}` : ''}`,
      value: p.name,
      product: p,
    }));

  const handleArchiveSelect = (index: number, option: any) => {
    const product = option?.product;
    if (!product) return;
    const items = [...(form.getFieldValue('items') || [])];
    const current = { ...(items[index] || {}) };
    current.product_name = product.name;
    current.category_code = product.category_code || current.category_code;
    current.brand_name = product.brand_name || current.brand_name;
    current.model = product.model || current.model;
    current.spec = product.spec || current.spec;
    items[index] = current;
    form.setFieldsValue({ items });
    setSelectedArchives((prev) => ({ ...prev, [index]: product }));
  };

  const archiveMatchFields = ['product_name', 'category_code', 'brand_name', 'model', 'spec'] as const;
  const archiveModifiedMap = useMemo(() => {
    const map: Record<number, boolean> = {};
    Object.keys(selectedArchives).map(Number).forEach((index) => {
      const archive = selectedArchives[index];
      const item = watchedItems[index];
      if (!archive || !item) return;
      map[index] = archiveMatchFields.some((key) => {
        const archiveValue = key === 'product_name' ? archive.name : archive[key];
        return (archiveValue || '') !== (item[key] || '');
      });
    });
    return map;
  }, [selectedArchives, watchedItems]);

  const markAllArrived = () => {
    const items = [...(form.getFieldValue('items') || [])];
    form.setFieldsValue({ items: items.map((it: any) => ({ ...it, arrival_status: 'arrived' })) });
    message.success('已将全部明细标记为已到货');
  };

  const handleItemTypeChange = (itemIndex: number, type: string) => {
    const items = [...(form.getFieldValue('items') || [])];
    const current = { ...(items[itemIndex] || {}) };
    current.category_code = undefined;
    current.goods_name = undefined;
    if (type === 'device') {
      current.qty = 1;
      current.condition_grade = current.condition_grade || undefined;
      current.faults = current.faults || [];
      current.photos = current.photos || [];
    } else {
      current.qty = Number(current.qty) > 0 ? current.qty : 1;
      current.condition_grade = undefined;
      current.faults = [];
      current.photos = [];
    }
    items[itemIndex] = current;
    form.setFieldsValue({ items });
    setSelectedArchives((prev) => {
      if (!(itemIndex in prev)) return prev;
      const next = { ...prev };
      delete next[itemIndex];
      return next;
    });
  };

  useEffect(() => {
    Promise.all([
      loadOptions.customer('seller'),
      loadOptions.brand(),
      loadOptions.categoryWithType(),
      loadOptions.dict('condition'),
      loadOptions.dict('fault'),
    ]).then(([s, b, c, cond, f]) => {
      setSellers(s); setBrands(b); setCategories(c); setConditionOptions(cond); setFaultOptions(f);
    });
    pageQuery<any>('/api/product/page', { pageSize: 1000, conditions: { status: eq('enabled') } })
      .then((res) => setProductArchives(res.list || []))
      .catch(() => {});
    if (id) {
      request<any>(`/api/purchase/one`, { record_id: id }).then(({ order, items }) => {
        const rowsMap: Record<number, AttrRow[]> = {};
        (items || []).forEach((it: any, idx: number) => {
          try {
            const obj = JSON.parse(it.attributes || '{}');
            rowsMap[idx] = Object.entries(obj || {}).map(([key, value]) => ({ key, value: String(value ?? '') }));
          } catch {
            rowsMap[idx] = [];
          }
        });
        setAttributesMap(rowsMap);
        form.setFieldsValue({
          ...order,
          purchase_time: order.purchase_time ? dayjs(order.purchase_time) : undefined,
          items: (items || []).map((it: any) => ({ ...it, faults: typeof it.faults === 'string' ? JSON.parse(it.faults || '[]') : it.faults, photos: typeof it.photos === 'string' ? JSON.parse(it.photos || '[]') : it.photos })),
        });
        setFeeAmount(order.fee_amount || 0);
        setApportion(order.apportion_type || 'by_count');
        setOrderStatus(order.status);
      });
    }
  }, [id]);

  const categoryOptions = (type?: string) => categories
    .filter((c) => (type === 'part' ? c.objectType === 'part' : ['device', 'custom'].includes(c.objectType)))
    .map((c) => ({ label: c.label, value: c.value }));

  const onFinish = async (values: any) => {
    if (id && orderStatus && !['draft', 'pending'].includes(orderStatus)) {
      message.error('仅草稿/待审核状态的收购单可编辑');
      return undefined;
    }
    setLoading(true);
    try {
      const payload = {
        ...values,
        seller_id: sellers.find((s) => s.label === values.seller_name)?.value,
        purchase_time: values.purchase_time ? values.purchase_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        items: (values.items || []).map((it: any, index: number) => ({
          item_type: it.item_type,
          category_code: it.category_code,
          product_name: it.product_name,
          goods_name: it.goods_name,
          brand_name: it.brand_name,
          model: it.model,
          spec: it.spec,
          attributes: JSON.stringify((attributesMap[index] || []).reduce((acc: Record<string, string>, row) => {
            if (row.key?.trim()) acc[row.key.trim()] = row.value || '';
            return acc;
          }, {})),
          condition_grade: it.condition_grade,
          flaw_desc: it.flaw_desc,
          faults: JSON.stringify(it.faults || []),
          photos: JSON.stringify((it.photos || []).map((p: any) => (typeof p === 'string' ? p : p.url))),
          price: it.price,
          qty: it.item_type === 'device' ? 1 : it.qty,
          arrival_status: it.arrival_status || 'unarrived',
          remark: it.remark,
        })),
      };
      if (id) {
        await request('/api/purchase/update', { record_id: id, ...payload });
        message.success('收购单已更新');
        return id;
      }
      const data = await request<any>('/api/purchase/create', payload);
      message.success('收购单已创建');
      return data.record_id;
    } catch { return undefined; } finally { setLoading(false); }
  };

  const saveAndRedirect = async (values: any) => {
    const recordId = await onFinish(values);
    if (recordId) history.push(`/purchase/detail/${recordId}`);
  };

  const submitDirect = async () => {
    if (hasUnarrived) {
      message.warning('存在未到货明细，请先在列表或本页将全部明细标记为已到货后再提交审核');
      return;
    }
    try {
      const values = await form.validateFields();
      const recordId = await onFinish(values);
      if (recordId) {
        await request('/api/purchase/submit', { record_id: recordId });
        message.success('已提交审核');
        history.push(`/purchase/detail/${recordId}`);
      }
    } catch { /* 已提示 */ }
  };

  return (
    <div>
      <PageHeader title={id ? '编辑收购单' : '收购开单'} description="一单多件录入，整机逐台登记成色、故障；配件批量录入；审核通过、到货状态为【已到货】后进入待检仓" onRefresh={() => location.reload()} />
      {id && (orderStatus && !['draft', 'pending'].includes(orderStatus)
        ? <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="仅草稿/待审核状态的收购单可编辑，当前单据不可修改。" />
        : <Alert type="info" showIcon style={{ marginBottom: 16 }} message="保存将全量替换原单明细并重新计算金额；单据号、状态与收购员保持不变。" />)}
      <Form form={form} layout="vertical" onFinish={saveAndRedirect} initialValues={{ purchase_time: dayjs(), apportion_type: 'by_count', items: [{ item_type: 'device', qty: 1, arrival_status: 'unarrived' }] }}>
        <Card title="单据信息" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 0, columnGap: 16 }}>
            <Form.Item name="seller_name" label="卖家名称/店铺" rules={[{ required: true, message: '请输入卖家' }]}>
              <AutoComplete placeholder="选择历史卖家或直接输入" options={sellers.map((s) => ({ value: s.label }))} filterOption />
            </Form.Item>
            <Form.Item name="source_type" label="收购来源" rules={[{ required: true }]}>
              <Select options={sourceOptions} placeholder={sourceOptions.length ? '请选择' : '请先在收购来源字典中配置'} />
            </Form.Item>
            <Form.Item name="purchase_time" label="收购时间">
              <DatePicker showTime style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="purchaser_name" label="收购员">
              <Input placeholder="默认当前登录人" />
            </Form.Item>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 0, columnGap: 16 }}>
            <Form.Item name="fee_amount" label="附加费用（运费/上门费）">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} onChange={(v) => setFeeAmount(Number(v || 0))} />
            </Form.Item>
            <Form.Item name="apportion_type" label="费用分摊方式">
              <Radio.Group options={OPTIONS.apportionType} onChange={(e) => setApportion(e.target.value)} />
            </Form.Item>
            <Form.Item name="fee_desc" label="费用说明">
              <Input placeholder="如：上门交通费" />
            </Form.Item>
          </div>
          {feeAmount > 0 && <Text type="secondary">附加费用 {feeAmount.toFixed(2)} 元将按{apportion === 'by_count' ? '件数' : '金额'}比例分摊到各商品成本，并计入各明细应付金额。</Text>}
        </Card>

        <Card title="商品明细" extra={<Text type="secondary">手工填写商品名称并选择分类；品牌、型号、规格、属性信息审核入库时写入整机 / 配件档案，档案匹配规则：分类编码 + 商品名称 + 品牌 + 型号 + 规格</Text>}>
          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field, index) => (
                  <Card key={field.key} size="small" title={<Space><Tag color="blue">#{index + 1}</Tag><Form.Item {...field} name={[field.name, 'goods_name']} noStyle><AutoComplete size="small" style={{ width: 220 }} placeholder={`商品 ${index + 1}（可选档案或输入）`} maxLength={100} allowClear options={archiveOptionsFor(watchedItems[index]?.item_type)} filterOption onSelect={(_, option) => handleArchiveSelect(index, option)} title="开单卡片展示名称，可选商品档案或自由输入" /></Form.Item></Space>} extra={<Button type="link" danger icon={<DeleteOutlined />} onClick={() => { remove(field.name); reindexAttributes(field.name); reindexArchives(field.name); }}>移除</Button>} style={{ marginBottom: 12, background: '#fafafa' }}>
                    {selectedArchives[index] && (
                      archiveModifiedMap[index] ? (
                        <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="商品信息已相对所选档案发生修改：保存草稿与提交审核不会建档，审核通过后将按「分类编码 + 商品名称 + 品牌 + 型号 + 规格」的新组合自动建立新商品档案，不会覆盖原档案。" />
                      ) : (
                        <Alert type="success" showIcon style={{ marginBottom: 12 }} message={`已匹配商品档案：${selectedArchives[index].name}${selectedArchives[index].code ? ` · ${selectedArchives[index].code}` : ''}；修改商品名称/品牌/型号/规格/分类后，审核通过时将自动建立新档案。`} />
                      )
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 0, columnGap: 16 }}>
                      <Form.Item {...field} name={[field.name, 'item_type']} label="商品类型" rules={[{ required: true }]}>
                        <Select options={[{ label: '整机单品', value: 'device' }, { label: '配件散件', value: 'part' }]} onChange={(v) => handleItemTypeChange(field.name, v)} />
                      </Form.Item>
                      <Form.Item shouldUpdate={(prev, cur) => prev.items?.[field.name]?.item_type !== cur.items?.[field.name]?.item_type}>
                        {() => {
                          const type = form.getFieldValue(['items', field.name, 'item_type']);
                          return (
                            <Form.Item {...field} name={[field.name, 'category_code']} label="商品分类" rules={[{ required: true, message: '请选择分类' }]}>
                              <Select showSearch options={categoryOptions(type)} placeholder="选择分类（编码将作为序列号前缀）" />
                            </Form.Item>
                          );
                        }}
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'product_name']} label="商品名称" rules={[{ required: true, message: '请手工填写商品名称' }]}>
                        <Input placeholder="如：机械键盘 / 螺丝" maxLength={100} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'brand_name']} label="品牌">
                        <AutoComplete options={brands.map((b) => ({ value: String(b.value) }))} placeholder="选择或输入品牌" filterOption allowClear />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'model']} label="型号">
                        <Input placeholder="如：MX Master 3S" maxLength={100} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'spec']} label="规格">
                        <Input placeholder="如：石墨黑/三模/87键" maxLength={200} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'qty']} label="数量" extra="整机固定为 1，配件可录入数量">
                        <InputNumber min={1} max={100000} style={{ width: '100%' }} disabled={watchedItems[field.name]?.item_type === 'device'} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'price']} label="单价/收购价" rules={[{ required: true, message: '请输入价格' }]}>
                        <InputNumber min={0.01} precision={2} style={{ width: '100%' }} prefix="¥" />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'arrival_status']} label="到货状态">
                        <Select options={OPTIONS.purchaseArrivalStatus} />
                      </Form.Item>
                      <Form.Item {...field} name={[field.name, 'flaw_desc']} label="外观瑕疵描述">
                        <Input placeholder="如：左上角轻微划痕" />
                      </Form.Item>
                      <Form.Item shouldUpdate={(prev, cur) => prev.items?.[field.name]?.item_type !== cur.items?.[field.name]?.item_type}>
                        {() => {
                          const type = form.getFieldValue(['items', field.name, 'item_type']);
                          if (type !== 'device') return null;
                          return (
                            <Form.Item {...field} name={[field.name, 'condition_grade']} label="成色等级" rules={[{ required: true, message: '请选择成色' }]}>
                              <Select options={conditionOptions} placeholder="选择成色" />
                            </Form.Item>
                          );
                        }}
                      </Form.Item>
                      <Form.Item shouldUpdate={(prev, cur) => prev.items?.[field.name]?.item_type !== cur.items?.[field.name]?.item_type}>
                        {() => {
                          const type = form.getFieldValue(['items', field.name, 'item_type']);
                          if (type !== 'device') return null;
                          return (
                            <Form.Item {...field} name={[field.name, 'faults']} label="故障标签（整机）">
                              <Select mode="multiple" options={faultOptions} placeholder="可多选" />
                            </Form.Item>
                          );
                        }}
                      </Form.Item>
                    </div>
                    <Form.Item label="更多属性">
                      <div style={{ background: '#fafafa', padding: 12, borderRadius: 6 }}>
                        {(attributesMap[field.name] || []).map((row, attrIndex) => (
                          <Space key={attrIndex} style={{ display: 'flex', marginBottom: 8 }}>
                            <Input
                              style={{ width: 220 }}
                              placeholder="属性名，如 轴体类型"
                              value={row.key}
                              onChange={(e) => updateAttr(field.name, attrIndex, { key: e.target.value })}
                            />
                            <Input
                              style={{ width: 280 }}
                              placeholder="属性值，如 线性轴"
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
                    <Form.Item shouldUpdate={(prev, cur) => prev.items?.[field.name]?.item_type !== cur.items?.[field.name]?.item_type}>
                      {() => form.getFieldValue(['items', field.name, 'item_type']) === 'device' ? (
                        <Form.Item {...field} name={[field.name, 'photos']} label="验机实拍图（整机必填）" extra="支持JPG/PNG，最多6张，支持预览、删除">
                          <UploadImages />
                        </Form.Item>
                      ) : null}
                    </Form.Item>
                  </Card>
                ))}
                <Button type="dashed" block icon={<PlusOutlined />} onClick={() => add({ item_type: 'device', qty: 1, arrival_status: 'unarrived' })}>添加商品</Button>
              </>
            )}
          </Form.List>
        </Card>

        <Card title="备注">
          <Form.Item name="remark" noStyle><Input.TextArea rows={2} placeholder="收购备注" /></Form.Item>
        </Card>

        {hasUnarrived ? (
          <Alert type="warning" showIcon style={{ marginTop: 16 }} message="存在未到货明细：未到货单据不能提交审核。可在下方一键标记全部到货，或在列表中逐单登记到货。" />
        ) : (
          <Alert type="success" showIcon style={{ marginTop: 16 }} message="全部明细已到货，可提交审核并由服务端生成库存档案。" />
        )}
        <Space style={{ marginTop: 16 }} wrap>
          <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading} disabled={!!id && !!orderStatus && !['draft', 'pending'].includes(orderStatus)}>{id ? '保存修改' : '保存草稿'}</Button>
          {!id && <Button className="pill-action-btn" loading={loading} onClick={submitDirect} disabled={hasUnarrived}>保存并提交审核</Button>}
          <Button onClick={markAllArrived} disabled={!hasUnarrived}>全部标记已到货</Button>
          <Button onClick={() => history.back()}>返回</Button>
        </Space>
      </Form>
    </div>
  );
}
