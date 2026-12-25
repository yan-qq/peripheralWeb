import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Form, Input, InputNumber, message, Modal, Select, Space, Table, Tag, Typography } from 'antd';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney, newRequestId, request } from '@/utils/request';
import { OPTIONS } from '@/constants';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Text } = Typography;

const round2 = (value: any) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export default function SaleReturn() {
  const [form] = Form.useForm();
  const [saleOrders, setSaleOrders] = useState<any[]>([]);
  const [saleId, setSaleId] = useState<string>();
  const [saleItems, setSaleItems] = useState<any[]>([]);
  const [returnedMap, setReturnedMap] = useState<Record<string, { qty: number; amount: number }>>({});
  const [returnItems, setReturnItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [refundSettleId, setRefundSettleId] = useState<string>();
  const [refundSettleAmount, setRefundSettleAmount] = useState<number>();
  const [refundLogRecord, setRefundLogRecord] = useState<any>(null);
  const [refundLogs, setRefundLogs] = useState<any[]>([]);

  useEffect(() => {
    request<any>('/api/sale/page', { pagination: { offset: 0, limit: 500 }, conditions: { ship_status: { op: 'in', values: ['shipped', 'delivered'] } } }).then((res) => setSaleOrders(res.list || [])).catch(() => {});
  }, [version]);

  useEffect(() => {
    if (!saleId) { setSaleItems([]); setReturnedMap({}); return; }
    const orderNo = saleOrders.find((o) => o.record_id === saleId)?.order_no;
    Promise.all([
      request<any>('/api/sale/one', { record_id: saleId }),
      orderNo
        ? request<any>('/api/sale/return/page', {
          pagination: { offset: 0, limit: 500 },
          conditions: { sale_order_no: { op: 'eq', values: [orderNo] } },
        }).catch(() => ({ list: [] }))
        : Promise.resolve({ list: [] }),
    ]).then(async ([detail, returns]) => {
      setSaleItems(detail.items || []);
      const details = await Promise.all((returns.list || []).map((r: any) =>
        request<any>('/api/sale/return/one', { record_id: r.record_id }).catch(() => ({ items: [] })),
      ));
      const map: Record<string, { qty: number; amount: number }> = {};
      details.forEach((d: any) => (d.items || []).forEach((it: any) => {
        const cur = map[it.sale_item_id] || { qty: 0, amount: 0 };
        map[it.sale_item_id] = {
          qty: cur.qty + Number(it.qty || 0),
          amount: round2(cur.amount + Number(it.amount || 0)),
        };
      }));
      setReturnedMap(map);
      setReturnItems([]);
    });
  }, [saleId, saleOrders]);

  const openRefundSettle = (record: any) => {
    const remaining = Number(record.refund_amount || 0) - Number(record.refunded_amount || 0);
    if (remaining <= 0) return message.warning('该退货单无待退款金额');
    setRefundSettleId(record.record_id);
    setRefundSettleAmount(remaining);
  };
  const doRefundSettle = async () => {
    if (!refundSettleId || !refundSettleAmount || refundSettleAmount <= 0) return message.warning('请输入本次退款到账金额');
    try {
      await request('/api/sale/return/settle', {
        record_id: refundSettleId,
        amount: refundSettleAmount,
        request_id: newRequestId(),
      });
      message.success('退款到账已登记');
      setRefundSettleId(undefined); setRefundSettleAmount(undefined);
      setVersion((v) => v + 1);
    } catch { /* 已提示 */ }
  };

  const openRefundLogs = (record: any) => {
    setRefundLogRecord(record);
    request<any>('/api/sale/return_settle_log/page', {
      pagination: { offset: 0, limit: 100 },
      conditions: { return_order_id: { op: 'eq', values: [record.record_id] } },
    }).then((res) => setRefundLogs(res.list || [])).catch(() => setRefundLogs([]));
  };

  const submit = async (values: any) => {
    if (!returnItems.length) return message.warning('请至少选择一项退货明细');
    const overReturn = returnItems.some((it) => {
      const origin = saleItems.find((s) => s.record_id === it.record_id);
      const returned = returnedMap[it.record_id] || { qty: 0, amount: 0 };
      return !origin
        || Number(it.qty) > Number(origin.qty || 0) - returned.qty
        || Number(it.amount) > round2(Number(origin.amount || 0) - returned.amount);
    });
    if (overReturn) return message.warning('退货数量或金额超过该明细的可退剩余，请检查退货明细');
    const itemAmount = round2(returnItems.reduce((sum, it) => sum + Number(it.amount || 0), 0));
    if (Number(values.refund_amount || 0) > itemAmount) return message.warning('退款金额不能超过退货明细金额合计');
    setLoading(true);
    try {
      const res = await request<any>('/api/sale/return/create', {
        ...values,
        sale_order_id: saleId,
        return_time: values.return_time ? values.return_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
        refund_amount: round2(values.refund_amount),
        return_shipping_fee: round2(values.return_shipping_fee),
        items: returnItems.map((it) => ({ sale_item_id: it.record_id, qty: it.qty, amount: round2(it.amount) })),
      });
      message.success(`退货单 ${res.order_no} 已创建，商品按指定去向重新分流`);
      setReturnItems([]); setSaleId(undefined); form.resetFields(); setVersion((v) => v + 1);
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const columns: ColumnsType<any> = [
    { title: '退货单号', dataIndex: 'order_no', width: 180 },
    { title: '原销售单', dataIndex: 'sale_order_no', width: 180 },
    { title: '买家', dataIndex: 'customer_name', width: 140 },
    { title: '退货时间', dataIndex: 'return_time', width: 170, render: formatDate },
    { title: '退款金额', dataIndex: 'refund_amount', width: 120, align: 'right', render: formatMoney },
    { title: '已退款', dataIndex: 'refunded_amount', width: 110, align: 'right', render: formatMoney },
    { title: '退货运费', dataIndex: 'return_shipping_fee', width: 110, align: 'right', render: formatMoney },
    { title: '退款状态', dataIndex: 'refund_status', width: 110, render: (v) => <StatusTag value={v} type="refundStatus" /> },
    { title: '退款到账时间', dataIndex: 'settled_at', width: 170, render: (v) => (v ? formatDate(v) : '-') },
    { title: '退回去向', dataIndex: 'disposal', width: 110, render: (v) => <StatusTagValue value={v} /> },
    { title: '经办人', dataIndex: 'operator_name', width: 110 },
    { title: '操作', key: 'op', width: 170, render: (_, r) => (
      <Space size={0}>
        <Button type="link" size="small" disabled={r.refund_status === 'refunded'} onClick={() => openRefundSettle(r)}>退款到账</Button>
        <Button type="link" size="small" onClick={() => openRefundLogs(r)}>退款流水</Button>
      </Space>
    ) },
  ];

  return (
    <div>
      <PageHeader title="退货单" description="退货沿用原序列号，历史链路继续累积；按退回后状态重新分流" />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="支持部分退货，数量与金额按历史退货累计封顶，不可超退；建单先完成商品回流，退款到账单独登记。整机按退回去向分流，配件选择“报废”时不回补库存，其余去向回补。" />
      <Card title="新建退货单" style={{ marginBottom: 16 }}>
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ disposal: 'saleable', return_time: dayjs(), return_shipping_bearer: 'seller' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', columnGap: 16 }}>
            <Form.Item name="sale_order_id" label="原销售单" rules={[{ required: true, message: '请选择原销售单' }]}>
              <Select showSearch options={saleOrders.map((o) => ({ label: `${o.order_no} · ${o.customer_name}`, value: o.record_id }))} onChange={setSaleId} placeholder="选择已出库的销售单" />
            </Form.Item>
            <Form.Item name="disposal" label="退回去向" rules={[{ required: true }]}><Select options={OPTIONS.disposal} /></Form.Item>
            <Form.Item name="return_time" label="退货时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
            <Form.Item name="refund_amount" label="退款金额"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
            <Form.Item name="return_shipping_fee" label="退货运费"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" /></Form.Item>
            <Form.Item name="return_shipping_bearer" label="退货运费承担方"><Select options={OPTIONS.returnShippingBearer} /></Form.Item>
            <Form.Item name="operator_name" label="经办人"><Input placeholder="默认当前登录人" /></Form.Item>
          </div>
          <Card size="small" title="退货明细（按剩余可退数量/金额封顶）">
            <Table
              rowKey="record_id"
              size="small"
              pagination={false}
              dataSource={saleItems}
              columns={[
                { title: '商品', dataIndex: 'serial_no', render: (v, r) => v || r.product_name },
                { title: '原数量', dataIndex: 'qty', width: 80 },
                { title: '已退数量', width: 90, render: (_: any, r: any) => returnedMap[r.record_id]?.qty || 0 },
                { title: '可退数量', width: 90, render: (_: any, r: any) => Math.max(0, Number(r.qty || 0) - (returnedMap[r.record_id]?.qty || 0)) },
                { title: '本次退货数量', width: 120, render: (_: any, r: any) => {
                  const returned = returnedMap[r.record_id] || { qty: 0, amount: 0 };
                  const remainQty = Math.max(0, Number(r.qty || 0) - returned.qty);
                  const chosen = returnItems.find((x) => x.record_id === r.record_id);
                  return <InputNumber min={1} max={remainQty} disabled={remainQty <= 0} value={chosen?.qty || 0} onChange={(v) => {
                    const others = returnItems.filter((x) => x.record_id !== r.record_id);
                    const qty = Math.min(Number(v || 0), remainQty);
                    if (qty > 0) {
                      const prev = returnItems.find((x) => x.record_id === r.record_id);
                      const remainAmount = round2(Number(r.amount || 0) - returned.amount);
                      const defaultAmount = round2(remainAmount * qty / remainQty);
                      setReturnItems([...others, { ...r, qty, amount: prev?.amount ?? defaultAmount }]);
                    } else setReturnItems(others);
                  }} />;
                } },
                { title: '可退金额', width: 110, align: 'right', render: (_: any, r: any) => formatMoney(round2(Number(r.amount || 0) - (returnedMap[r.record_id]?.amount || 0))) },
                { title: '本次退款金额', width: 120, render: (_: any, r: any) => {
                  const returned = returnedMap[r.record_id] || { qty: 0, amount: 0 };
                  const remainAmount = round2(Number(r.amount || 0) - returned.amount);
                  const chosen = returnItems.find((x) => x.record_id === r.record_id);
                  return <InputNumber min={0} max={remainAmount} precision={2} disabled={!chosen || remainAmount <= 0} value={chosen?.amount ?? 0} onChange={(v) => {
                    const amount = Math.min(Number(v || 0), remainAmount);
                    setReturnItems(returnItems.map((x) => x.record_id === r.record_id ? { ...x, amount } : x));
                  }} />;
                } },
              ]}
            />
          </Card>
          <Form.Item name="remark" label="退货原因 / 售后备注" style={{ marginTop: 16 }}><Input.TextArea rows={2} /></Form.Item>
          <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>提交退货单</Button>
        </Form>
      </Card>
      <SearchTable api="/api/sale/return/page" columns={columns} title="退货记录" refreshKey={version} fields={[
        { name: 'order_no', label: '退货单号' }, { name: 'sale_order_no', label: '原销售单' }, { name: 'customer_name', label: '买家' },
      ]} />
      <Modal
        title="登记退款到账"
        open={!!refundSettleId}
        onCancel={() => { setRefundSettleId(undefined); setRefundSettleAmount(undefined); }}
        onOk={doRefundSettle}
        okText="确认退款到账"
        cancelText="取消"
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">本次退款到账金额（可分批登记）</Text>
          <InputNumber min={0.01} precision={2} prefix="¥" style={{ width: '100%', marginTop: 8 }} value={refundSettleAmount} onChange={(v) => setRefundSettleAmount(v ?? undefined)} />
        </div>
      </Modal>
      <Modal
        title={`退款流水 · ${refundLogRecord?.order_no || ''}`}
        open={!!refundLogRecord}
        onCancel={() => { setRefundLogRecord(null); setRefundLogs([]); }}
        footer={null}
        width={720}
        destroyOnClose
      >
        <Table
          rowKey="record_id"
          size="small"
          pagination={false}
          dataSource={refundLogs}
          style={{ marginTop: 16 }}
          columns={[
            { title: '到账时间', dataIndex: 'settled_time', width: 170, render: formatDate },
            { title: '金额', dataIndex: 'amount', width: 120, align: 'right', render: formatMoney },
            { title: '幂等号', dataIndex: 'request_id', ellipsis: true },
            { title: '操作人', dataIndex: 'operator_name', width: 110 },
            { title: '备注', dataIndex: 'remark', ellipsis: true },
          ]}
        />
      </Modal>
    </div>
  );
}

function StatusTagValue({ value }: { value: string }) {
  return <Tag color="purple">{OPTIONS.disposal.find((o) => o.value === value)?.label || value}</Tag>;
}
