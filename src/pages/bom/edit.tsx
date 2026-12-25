import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input, InputNumber, message, Select, Space, Spin, Table, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import { request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';

const { Text } = Typography;

export default function BomEdit() {
  const { id } = useParams<{ id: string }>();
  const [form] = Form.useForm();
  const [products, setProducts] = useState<Option[]>([]);
  const [outputProducts, setOutputProducts] = useState<Option[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([loadOptions.product('part'), loadOptions.product('custom')]).then(([p, c]) => { setProducts(p); setOutputProducts(c); });
    if (id && id !== 'new') {
      request<any>('/api/bom/one', { record_id: id }).then((res) => {
        form.setFieldsValue(res.bom);
        setItems((res.items || []).map((it: any) => ({ ...it, key: it.record_id || it.product_id })));
      });
    }
  }, [id]);

  const submit = async (values: any) => {
    if (!items.length) return message.warning('请至少绑定一项物料');
    const dup = items.find((it, idx) => items.some((x, idx2) => idx2 > idx && x.product_id && x.product_id === it.product_id));
    if (dup) {
      message.warning('同一 BOM 内同一物料只能出现一次，请合并数量后再提交');
      return;
    }
    if (items.some((it) => !it.product_id || Number(it.qty) <= 0)) {
      message.warning('请完善物料 SKU 与用量');
      return;
    }
    setLoading(true);
    try {
      const res = await request<any>('/api/bom/create', {
        ...values,
        record_id: id && id !== 'new' ? id : undefined,
        items: items.map((it) => ({ product_id: it.product_id, qty: it.qty, unit: it.unit, remark: it.remark })),
      });
      message.success(id && id !== 'new' ? '配方已更新' : '配方已创建');
      history.push('/bom');
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const updateItem = (index: number, patch: any) => {
    setItems(items.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  };

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', width: 60, align: 'center', render: (_, __, index) => index + 1 },
    {
      title: '物料 SKU', dataIndex: 'product_id', width: 260, align: 'center',
      render: (v, _, index) => (
        <Select
          showSearch
          style={{ width: 240 }}
          options={products}
          value={v || undefined}
          placeholder="选择配件"
          onChange={(val) => {
            if (items.some((x, i) => i !== index && x.product_id === val)) {
              message.warning('同一 BOM 内同一物料只能出现一次，请合并数量');
              return;
            }
            updateItem(index, { product_id: val });
          }}
        />
      ),
    },
    { title: '用量', dataIndex: 'qty', width: 140, align: 'center', render: (v, _, index) => <InputNumber min={1} value={v} onChange={(val) => updateItem(index, { qty: val })} /> },
    { title: '单位', dataIndex: 'unit', width: 100, align: 'center', render: (v, _, index) => <Input value={v} placeholder="颗/套/件" onChange={(e) => updateItem(index, { unit: e.target.value })} /> },
    { title: '说明', dataIndex: 'remark', align: 'center', render: (v, _, index) => <Input value={v} placeholder="适配规格说明" onChange={(e) => updateItem(index, { remark: e.target.value })} /> },
    { title: '操作', width: 70, align: 'center', render: (_, __, index) => <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setItems(items.filter((_, i) => i !== index))} /> },
  ];

  return (
    <div>
      <PageHeader
        title={id && id !== 'new' ? '编辑 BOM 配方' : '新建 BOM 配方'}
        description="产出成品须为客制成品类型，物料须为配件类型；同一物料禁止重复，已被组装单引用的配方不可修改或删除"
      />
      <Spin spinning={loading}>
        {id && id !== 'new' && (
          <Alert
            type="warning"
            showIcon
            style={{ marginBottom: 16 }}
            message="已被组装单引用的配方禁止修改与删除；如需调整物料或产出，请新建更高版本配方。"
          />
        )}
        <Card title="配方信息" style={{ marginBottom: 16 }}>
          <Form form={form} layout="vertical" onFinish={submit} initialValues={{ status: 'enabled', version: 'v1' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>
              <Form.Item name="bom_code" label="配方编码" rules={[{ required: true, message: '请输入配方编码' }]}><Input placeholder="如 KB65-ALU" /></Form.Item>
              <Form.Item name="name" label="配方名称" rules={[{ required: true }]}><Input placeholder="如 65 配列铝壳套件" /></Form.Item>
              <Form.Item name="version" label="版本" rules={[{ required: true }]}><Input placeholder="如 v1" /></Form.Item>
              <Form.Item name="output_product_id" label="产出成品" rules={[{ required: true, message: '请选择客制成品' }]}>
                <Select showSearch options={outputProducts} placeholder="选择 custom 商品" />
              </Form.Item>
              <Form.Item name="labor_cost" label="标准人工费"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
              <Form.Item name="status" label="状态"><Select options={OPTIONS.enabledStatus} /></Form.Item>
            </div>
            <Form.Item name="compat_desc" label="兼容说明"><Input.TextArea rows={2} placeholder="如：仅适配 65 配列，卫星轴为 2u 规格" /></Form.Item>

            <Card size="small" title="物料清单" extra={<Text type="secondary">组装领料时按此清单自动扣减库存</Text>}>
              <Alert type="info" showIcon style={{ marginBottom: 12 }} message="物料与配列适配关系由服务端校验，避免配列不匹配的物料被错误领用。" />
              <Table rowKey={(_, i) => String(i)} columns={columns} dataSource={items} pagination={false} size="small" scroll={{ x: 'max-content' }} />
              <Button type="dashed" block icon={<PlusOutlined />} style={{ marginTop: 12 }} onClick={() => setItems([...items, { key: undefined, qty: 1 }])}>添加物料</Button>
            </Card>

            <Form.Item name="remark" label="备注" style={{ marginTop: 16 }}><Input.TextArea rows={2} /></Form.Item>
            <Space>
              <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>保存配方</Button>
              <Button onClick={() => history.back()}>返回</Button>
            </Space>
          </Form>
        </Card>
      </Spin>
    </div>
  );
}
