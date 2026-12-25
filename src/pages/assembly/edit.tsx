import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert, AutoComplete, Button, Card, DatePicker, Form, Input, InputNumber, message, Modal, Select, Space, Spin,
  Table, Tag, Typography,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import { formatMoney, request } from '@/utils/request';
import { loadOptions } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Text } = Typography;

type AssemblyItem = {
  key: string;
  product_id?: string;
  product_name?: string;
  qty: number;
  unit?: string;
  unit_cost?: number;
  remark?: string;
};

const round2 = (v: number) => Math.round((Number(v) || 0) * 100) / 100;

export default function AssemblyCreate() {
  const [form] = Form.useForm();
  const [boms, setBoms] = useState<Option[]>([]);
  const [parts, setParts] = useState<any[]>([]);
  const [outputProducts, setOutputProducts] = useState<Option[]>([]);
  const [bomId, setBomId] = useState<string>();
  const [bomDetail, setBomDetail] = useState<any>(null);
  const [items, setItems] = useState<AssemblyItem[]>([]);
  const [laborCost, setLaborCost] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadOptions.bom().then(setBoms).catch(() => setBoms([]));
    loadOptions.product('custom').then(setOutputProducts).catch(() => setOutputProducts([]));
    request<any>('/api/product/page', {
      pagination: { offset: 0, limit: 500 },
      conditions: { object_type: { op: 'eq', values: ['part'] }, status: { op: 'eq', values: ['enabled'] } },
    }).then((res) => setParts(res.list || [])).catch(() => setParts([]));
  }, []);

  const partMap = useMemo(() => {
    const map = new Map<string, any>();
    parts.forEach((p) => map.set(p.record_id, p));
    return map;
  }, [parts]);

  const partOptions = useMemo(
    () => parts.map((p) => ({
      label: `${p.name}${p.code ? ` (${p.code})` : ''} · 可用 ${p.qty_available ?? 0} ${p.unit || ''}`,
      value: p.record_id,
    })),
    [parts],
  );

  // 加载已有 BOM：填充物料、人工费与产出成品，物料仍可临时增删改
  useEffect(() => {
    if (!bomId) { setBomDetail(null); return; }
    request<any>('/api/bom/one', { record_id: bomId }).then((res) => {
      setBomDetail(res);
      form.setFieldsValue({
        labor_cost: res?.bom?.labor_cost ?? 0,
        output_product_id: res?.bom?.output_product_id,
      });
      setLaborCost(Number(res?.bom?.labor_cost || 0));
      setItems((res?.items || []).map((it: any, index: number) => {
        const p = partMap.get(it.product_id);
        return {
          key: it.record_id || `bom-${index}`,
          product_id: it.product_id,
          product_name: it.product_name,
          qty: Number(it.qty || 1),
          unit: it.unit || p?.unit,
          unit_cost: p ? Number(p.avg_cost || 0) : undefined,
          remark: it.remark,
        };
      }));
    }).catch(() => {
      setBomDetail(null);
      setItems([]);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bomId]);

  // 配件列表晚于 BOM 加载时，补齐尚未取到单价的物料行(不覆盖用户已手改的单价)
  useEffect(() => {
    if (!parts.length) return;
    setItems((prev) => prev.map((it) => {
      if (!it.product_id || it.unit_cost != null) return it;
      const p = partMap.get(it.product_id);
      return p ? { ...it, unit_cost: Number(p.avg_cost || 0), unit: it.unit || p.unit } : it;
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parts]);

  const updateItem = (index: number, patch: Partial<AssemblyItem>) => {
    setItems((prev) => prev.map((x, i) => (i === index ? { ...x, ...patch } : x)));
  };

  const selectPart = (index: number, productId: string) => {
    const p = partMap.get(productId);
    updateItem(index, {
      product_id: productId,
      product_name: p?.name,
      unit: p?.unit,
      unit_cost: Number(p?.avg_cost || 0),
    });
  };

  const addItem = () => {
    setItems((prev) => [...prev, {
      key: `row-${Date.now()}-${Math.random()}`,
      qty: 1,
    }]);
  };

  const totals = useMemo(() => {
    const material = round2(items.reduce((sum, it) => sum + Number(it.unit_cost || 0) * Number(it.qty || 0), 0));
    const labor = round2(Number(laborCost || 0));
    return { material, labor, total: round2(material + labor) };
  }, [items, laborCost]);

  // 缺料明细：按所选配件的当前可用库存校验
  const shortages = useMemo(() => items.filter((it) => {
    if (!it.product_id) return false;
    const p = partMap.get(it.product_id);
    return p && Number(it.qty || 0) > Number(p.qty_available || 0);
  }).map((it) => {
    const p = partMap.get(it.product_id!);
    return `${p?.name || it.product_name}: 需 ${it.qty}，可用 ${p?.qty_available ?? 0}`;
  }), [items, partMap]);

  const submit = async (values: any) => {
    if (!items.length) return message.warning('请先新增领料物料');
    if (items.some((it) => !it.product_id || Number(it.qty) <= 0)) {
      return message.warning('请完善物料 SKU 与用量');
    }
    const dup = items.find((it, idx) => items.some((x, idx2) => idx2 > idx && x.product_id === it.product_id));
    if (dup) return message.warning('同一物料只能出现一次，请合并用量');
    if (shortages.length) {
      Modal.warning({ title: '配件库存不足', content: <div>{shortages.map((s) => <div key={s}>{s}</div>)}</div> });
      return;
    }
    if (values.bom_id ? !values.output_product_id : !String(values.output_product_name || '').trim()) {
      return message.warning('请选择或填写产出成品');
    }

    setLoading(true);
    try {
      const res = await request<any>('/api/assemble/create', {
        bom_id: values.bom_id || undefined,
        output_product_id: values.bom_id ? values.output_product_id : undefined,
        output_product_name: values.bom_id ? undefined : String(values.output_product_name || '').trim(),
        output_serial: values.output_serial ? String(values.output_serial).trim() : undefined,
        worker_name: values.worker_name,
        assemble_time: values.assemble_time ? values.assemble_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        labor_cost: values.labor_cost,
        batch_no: values.batch_no,
        remark: values.remark,
        items: items.map((it) => ({
          product_id: it.product_id,
          qty: Number(it.qty),
          unit: it.unit,
          unit_cost: it.unit_cost == null ? undefined : Number(it.unit_cost),
          remark: it.remark,
        })),
      });
      Modal.confirm({
        title: `组装单 ${res.order_no} 已生效`,
        content: '是否把本次实际领料清单保存为新 BOM 配方，方便后续复用？（保存配方是可选后置动作）',
        okText: '保存为配方',
        cancelText: '不保存',
        onOk: async () => {
          try {
            const bom = await request<any>('/api/assemble/save_bom', { order_id: res.record_id });
            message.success(`配方 ${bom.bom_code} ${bom.version} 已保存`);
          } catch { /* 已提示 */ }
          history.push('/assembly');
        },
        onCancel: () => history.push('/assembly'),
      });
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const columns: ColumnsType<AssemblyItem> = [
    { title: '序号', width: 60, align: 'center', render: (_, __, index) => index + 1 },
    {
      title: '物料 SKU', dataIndex: 'product_id', width: 300,
      render: (v, _, index) => (
        <Select
          showSearch
          style={{ width: 280 }}
          options={partOptions}
          value={v || undefined}
          placeholder="选择配件 SKU"
          filterOption={(input, option) => String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
          onChange={(val) => selectPart(index, val)}
        />
      ),
    },
    {
      title: '用量', dataIndex: 'qty', width: 110, align: 'center',
      render: (v, _, index) => (
        <InputNumber min={1} precision={0} value={v} style={{ width: 90 }} onChange={(val) => updateItem(index, { qty: Number(val || 0) })} />
      ),
    },
    {
      title: '单位', dataIndex: 'unit', width: 90, align: 'center',
      render: (v, _, index) => <Input value={v} placeholder="件" style={{ width: 70 }} onChange={(e) => updateItem(index, { unit: e.target.value })} />,
    },
    {
      title: '单价', dataIndex: 'unit_cost', width: 130, align: 'center',
      render: (v, _, index) => (
        <InputNumber min={0} precision={2} value={v} style={{ width: 110 }} prefix="¥" placeholder="库存成本" onChange={(val) => updateItem(index, { unit_cost: val == null ? undefined : Number(val) })} />
      ),
    },
    {
      title: '行成本', width: 120, align: 'right',
      render: (_, r) => <Text strong>{formatMoney(round2(Number(r.unit_cost || 0) * Number(r.qty || 0)))}</Text>,
    },
    {
      title: '说明', dataIndex: 'remark', align: 'center',
      render: (v, _, index) => <Input value={v} placeholder="本行备注" onChange={(e) => updateItem(index, { remark: e.target.value })} />,
    },
    {
      title: '操作', width: 70, align: 'center',
      render: (_, __, index) => (
        <Button type="text" danger icon={<DeleteOutlined />} onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))} />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="组装开单"
        description="无需预建 BOM：可直接手工添加物料自由组装；也可加载已有 BOM 快速填充后临时调整。提交即扣减配件库存、生成成品序列号并结转成本"
      />
      <Spin spinning={loading}>
        <Card title="组装信息" style={{ marginBottom: 16 }}>
          <Form
            form={form}
            layout="vertical"
            onFinish={submit}
            initialValues={{ assemble_time: dayjs(), labor_cost: 0 }}
            onValuesChange={(changed) => { if ('labor_cost' in changed) setLaborCost(Number(changed.labor_cost || 0)); }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', columnGap: 16 }}>
              <Form.Item name="bom_id" label="BOM 配方（可选）" extra="不加载也能直接新增领料物料">
                <Select
                  allowClear
                  showSearch
                  options={boms}
                  placeholder="可选：加载已有 BOM 配方"
                  onChange={(v) => {
                    setBomId(v);
                    form.setFieldsValue({ labor_cost: undefined, output_product_id: undefined, output_product_name: undefined });
                    setLaborCost(0); setItems([]);
                  }}
                />
              </Form.Item>
              <Form.Item name="worker_name" label="组装师傅"><Input placeholder="默认当前登录人" /></Form.Item>
              <Form.Item name="assemble_time" label="组装时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="labor_cost" label="人工费">
                <InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" placeholder="本次人工成本，可填" />
              </Form.Item>
              <Form.Item name="batch_no" label="批次号"><Input placeholder="如 20261119-A" /></Form.Item>
            </div>

            <Card title="产出成品" size="small" style={{ marginBottom: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', columnGap: 16 }}>
                {!bomId ? (
                  <Form.Item
                    name="output_product_name"
                    label="成品 SKU"
                    rules={[{ required: true, message: '请选择或填写产出成品' }]}
                    extra="可选择已有客制成品，也可直接输入新名称：提交时自动匹配或新建客制商品档案"
                  >
                    <AutoComplete
                      options={outputProducts}
                      placeholder="选择客制成品，或直接输入新成品名称"
                      maxLength={100}
                      filterOption={(input, option) => String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                    />
                  </Form.Item>
                ) : (
                  <Form.Item name="output_product_id" label="成品 SKU" rules={[{ required: true, message: '请选择产出成品' }]}>
                    <Select showSearch options={outputProducts} placeholder="选择客制成品（custom）" />
                  </Form.Item>
                )}
                <Form.Item name="output_serial" label="成品序列号" extra="留空则按分类码自动生成，一机一序列号">
                  <Input placeholder="留空自动生成，或手工录入唯一序列号" />
                </Form.Item>
              </div>
            </Card>

            <Form.Item name="remark" label="客户定制要求"><Input.TextArea rows={2} placeholder="如：更换粉色键帽、加润滑卫星轴" /></Form.Item>

            <Card
              title="领料清单"
              size="small"
              extra={<Text type="secondary">单价默认取配件库存成本，可按单微调；提交时校验库存</Text>}
            >
              {bomDetail?.bom && (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message={`已加载配方 ${bomDetail.bom.bom_code} ${bomDetail.bom.version}`}
                  description="下方物料已按配方填充，可临时增删或调整用量；本次组装以调整后的清单为准，不会修改原始配方。"
                />
              )}
              {shortages.length > 0 && (
                <Alert
                  type="error"
                  showIcon
                  style={{ marginBottom: 12 }}
                  message="配件库存不足，提交将被拦截"
                  description={shortages.map((s) => <div key={s}>{s}</div>)}
                />
              )}
              <Table
                rowKey="key"
                columns={columns}
                dataSource={items}
                pagination={false}
                size="small"
                scroll={{ x: 'max-content' }}
                locale={{ emptyText: '暂无物料，点击下方按钮添加，或加载已有 BOM 配方' }}
              />
              <Button type="dashed" block icon={<PlusOutlined />} style={{ marginTop: 12 }} onClick={addItem}>
                新增物料行
              </Button>

              <div style={{ marginTop: 16, textAlign: 'right' }}>
                <Space size="large">
                  <Text>物料总成本：<Text strong>{formatMoney(totals.material)}</Text></Text>
                  <Text>人工成本：<Text strong>{formatMoney(totals.labor)}</Text></Text>
                  <Tag color="blue" style={{ fontSize: 14, padding: '2px 10px' }}>
                    成品总成本：{formatMoney(totals.total)}
                  </Tag>
                </Space>
              </div>
            </Card>

            <Space style={{ marginTop: 16 }}>
              <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading} disabled={!items.length}>确认组装入库</Button>
              <Button onClick={() => history.back()}>返回</Button>
            </Space>
          </Form>
        </Card>
      </Spin>
    </div>
  );
}
