import React, { useEffect, useState } from 'react';
import {
  Alert, Button, Card, DatePicker, Descriptions, Empty, Form, Image, Input, message, Modal,
  Popconfirm, Select, Space, Spin, Table, Tag, Tooltip, Typography,
} from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney, parseJsonArray, request } from '@/utils/request';
import { resolveFileUrl } from '@/utils/upload';
import { OPTIONS } from '@/constants';
import { useOptions } from '@/hooks/useOptions';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Text } = Typography;

export default function PurchaseDetail() {
  const { id } = useParams<{ id: string }>();
  const user = (() => { try { return JSON.parse(localStorage.getItem('peripheral_user') || '{}'); } catch { return {}; } })();
  const isAdmin = user?.role === 'admin';
  const [form] = Form.useForm();
  const [correctForm] = Form.useForm();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [arriveOpen, setArriveOpen] = useState(false);
  const [arriveLoading, setArriveLoading] = useState(false);
  const [correctOpen, setCorrectOpen] = useState(false);
  const [correctLoading, setCorrectLoading] = useState(false);
  const [correctItem, setCorrectItem] = useState<any>(null);
  const { options: sourceTypes } = useOptions('sourceType');

  useEffect(() => {
    request<any>(`/api/purchase/one`, { record_id: id }).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [id, version]);

  const doAction = async (op: string, msg: string) => {
    try {
      await request(`/api/purchase/${op}`, { record_id: id });
      message.success(msg);
      setVersion((v) => v + 1);
    } catch { /* 已提示 */ }
  };

  const doDelete = async () => {
    try {
      await request('/api/purchase/delete', { record_id: id, hard: false });
      message.success('收购单已删除');
      history.push('/purchase');
    } catch { /* 已提示 */ }
  };

  const openArrive = () => {
    form.resetFields();
    form.setFieldsValue({ arrived_time: dayjs() });
    setArriveOpen(true);
  };

  const doArrive = async (values: any) => {
    setArriveLoading(true);
    try {
      const itemIds = Array.from(new Set(values.item_ids || []));
      await request('/api/purchase/arrive', {
        record_id: id,
        item_ids: itemIds,
        arrived_time: values.arrived_time ? values.arrived_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
      });
      message.success(itemIds.length ? '到货已登记，已到货明细自动跳过' : '已重新汇总单据到货状态');
      setArriveOpen(false);
      setVersion((v) => v + 1);
    } catch { /* 已提示 */ } finally { setArriveLoading(false); }
  };

  const openCorrect = (item: any) => {
    setCorrectItem(item);
    correctForm.resetFields();
    correctForm.setFieldsValue({
      product_name: item.product_name || '',
      goods_name: item.goods_name || '',
      brand_name: item.brand_name || '',
      model: item.model || '',
      spec: item.spec || '',
      attributes: item.attributes || '',
      remark: '',
    });
    setCorrectOpen(true);
  };

  const doCorrect = async (values: any) => {
    setCorrectLoading(true);
    try {
      const res = await request<any>('/api/purchase/correct_item', {
        record_id: id,
        item_id: correctItem?.record_id,
        request_id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        product_name: values.product_name || '',
        goods_name: values.goods_name || '',
        brand_name: values.brand_name || '',
        model: values.model || '',
        spec: values.spec || '',
        attributes: values.attributes || '',
        remark: values.remark || '',
      });
      if (res?.product_synced) {
        message.success('明细已更正，商品档案信息已同步');
      } else {
        const reasonMap: Record<string, string> = {
          shared_product: '商品档案被多张单据共用，未同步修改档案',
          no_product: '该明细未关联商品档案，仅更正了明细',
          no_change: '更正内容为空，未同步修改档案',
        };
        message.success(`明细已更正；${reasonMap[res?.sync_skipped_reason] || '商品档案未同步'}`);
      }
      setCorrectOpen(false);
      setVersion((v) => v + 1);
    } catch { /* 已提示 */ } finally { setCorrectLoading(false); }
  };

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', width: 60, align: 'center', render: (_, r, i) => i + 1},
    { title: '类型', dataIndex: 'item_type', width: 90, align: 'center', render: (v) => <Tag color={v === 'device' ? 'blue' : 'cyan'}>{v === 'device' ? '整机' : '配件'}</Tag> },
    { title: '商品名称', dataIndex: 'goods_name', width: 150, align: 'center', render: (v, r) => v || r.product_name },
    { title: '分类编码', dataIndex: 'category_code', width: 100, align: 'center', render: (v) => v || '-' },
    { title: '品牌', dataIndex: 'brand_name', width: 100, align: 'center', render: (v) => v || '-' },
    { title: '型号', dataIndex: 'model', width: 120, align: 'center', render: (v) => v || '-' },
    { title: '规格', dataIndex: 'spec', width: 140, align: 'center', render: (v) => v || '-' },
    {
      title: '更多属性', dataIndex: 'attributes', width: 150, align: 'center',
      render: (v) => {
        try {
          const attrs = JSON.parse(v || '{}');
          const entries = Object.entries(attrs || {});
          return entries.length ? entries.map(([k, val]) => <Tag key={k}>{k}：{String(val)}</Tag>) : '-';
        } catch { return '-'; }
      },
    },
    { title: '序列号', dataIndex: 'serial_no', width: 180, align: 'center', render: (v) => v || <Text type="secondary">审核后生成</Text> },
    { title: '成色', dataIndex: 'condition_grade', width: 90, align: 'center', render: (v) => OPTIONS.condition.find((o) => o.value === v)?.label || '-' },
    { title: '故障', dataIndex: 'faults', width: 160, align: 'center', render: (v) => parseJsonArray(v).map((f) => <Tag key={f} color="orange" style={{ marginBottom: 2 }}>{OPTIONS.fault.find((o) => o.value === f)?.label || f}</Tag>) },
    { title: '单价', dataIndex: 'price', width: 100, align: 'center', render: formatMoney },
    { title: '数量', dataIndex: 'qty', width: 70, align: 'center' },
    { title: '分摊费用', dataIndex: 'fee_share', width: 100, align: 'center', render: formatMoney },
    { title: '入账成本（含分摊）', dataIndex: 'cost', width: 170, align: 'center', render: (v) => <Text strong>{formatMoney(v)}</Text> },
    {
      title: '入库单价', key: 'unit_cost', width: 110, align: 'center',
      render: (_, r) => (r.item_type === 'part' && r.qty ? formatMoney(Number(r.cost || 0) / Number(r.qty)) : '-'),
    },
    // {
    //   title: '档案关联', dataIndex: 'product_id', width: 120, align: 'center',
    //   render: (v) => (v ? <Text>{v}</Text> : <Text type="secondary">审核后回填</Text>),
    // },
    { title: '到货状态', dataIndex: 'arrival_status', width: 100, align: 'center', render: (v) => <StatusTag value={v} type="purchaseArrivalStatus" /> },
    { title: '到货时间', dataIndex: 'arrived_at', width: 180, align: 'center', render: (v) => formatDate(v) },
    {
      title: '实拍图', dataIndex: 'photos', width: 100, align: 'center',
      render: (v) => {
        const imgs = parseJsonArray(v);
        return imgs.length ? <Image.PreviewGroup items={imgs.map((src: any) => resolveFileUrl(String(src)))}>{imgs.slice(0, 2).map((src: any, i: number) => <Image key={i} src={resolveFileUrl(String(src))} width={40} height={40} style={{ objectFit: 'cover', marginRight: 4 }} />)}</Image.PreviewGroup> : '-';
      },
    },
    {
      title: '操作', key: 'action', width: 110, align: 'center', fixed: 'right',
      render: (_, r) => (isAdmin && data?.order?.status === 'audited'
        ? <Button type="link" size="small" onClick={() => openCorrect(r)}>更正名称</Button>
        : null),
    },
  ];

  const order = data?.order;
  const canSubmit = order?.arrival_status === 'arrived';
  return (
    <div>
      <PageHeader
        title="收购单详情"
        description={order ? `单据号 ${order.order_no}` : ''}
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => history.push('/purchase')}>返回列表</Button>}
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <Spin spinning={loading}>
        {!order ? <Empty description="单据不存在" /> : <>
          <Card title="单据信息" style={{ marginBottom: 16 }} extra={<Space><StatusTag value={order.status} type="docStatus" /><StatusTag value={order.arrival_status} type="purchaseArrivalStatus" /></Space>}>
            <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small">
              <Descriptions.Item label="卖家">{order.seller_name}</Descriptions.Item>
              <Descriptions.Item label="收购来源">{sourceTypes.find((o) => o.value === order.source_type)?.label || order.source_type}</Descriptions.Item>
              <Descriptions.Item label="收购员">{order.purchaser_name}</Descriptions.Item>
              <Descriptions.Item label="收购时间">{formatDate(order.purchase_time)}</Descriptions.Item>
              <Descriptions.Item label="商品金额">{formatMoney(order.items_amount)}</Descriptions.Item>
              <Descriptions.Item label="附加费用">{formatMoney(order.fee_amount)}</Descriptions.Item>
              <Descriptions.Item label="分摊方式">{OPTIONS.apportionType.find((o) => o.value === order.apportion_type)?.label || '-'}</Descriptions.Item>
              <Descriptions.Item label="费用说明">{order.fee_desc || '-'}</Descriptions.Item>
              <Descriptions.Item label="单据总额"><Text strong>{formatMoney(order.total_amount)}</Text></Descriptions.Item>
              <Descriptions.Item label="到货状态"><StatusTag value={order.arrival_status} type="purchaseArrivalStatus" /></Descriptions.Item>
              <Descriptions.Item label="到货时间">{formatDate(order.arrived_at)}</Descriptions.Item>
              <Descriptions.Item label="备注" span={3}>{order.remark || '-'}</Descriptions.Item>
            </Descriptions>
            {order.status === 'draft' && !canSubmit && (
              <Alert type="warning" showIcon style={{ marginTop: 16 }} message="明细未全部到货，不能提交审核。请在列表或编辑页登记到货后再提交。" />
            )}
            <Space style={{ marginTop: 16 }} wrap>
              {(order.status === 'draft' || order.status === 'pending') && <Button type="primary" onClick={() => history.push(`/purchase/edit/${id}`)}>编辑</Button>}
              {order.status === 'draft' && (
                <Tooltip title={canSubmit ? undefined : '明细未全部到货，无法提交审核'}>
                  <span>
                    <Button onClick={() => doAction('submit', '已提交审核')} disabled={!canSubmit}>提交审核</Button>
                  </span>
                </Tooltip>
              )}
              {order.status === 'pending' && <Button type="primary" onClick={() => doAction('audit', '审核通过，商品已入待检仓')}>审核通过</Button>}
              {order.status === 'pending' && <Button onClick={() => doAction('withdraw', '已撤回审核')}>撤回审核</Button>}
              {order.arrival_status !== 'arrived' && <Button onClick={openArrive}>登记到货</Button>}
              {(order.status === 'draft' || order.status === 'pending') && <Button danger onClick={() => doAction('void', '已冲红')}>冲红</Button>}
              {(order.status === 'draft' || order.status === 'pending') && (
                <Popconfirm title="确认删除该收购单？" description="删除后单据及明细将移除" okText="删除" cancelText="取消" onConfirm={doDelete}>
                  <Button danger>删除</Button>
                </Popconfirm>
              )}
            </Space>
          </Card>
          <Card title="商品明细" extra={<Text type="secondary">共 {data.items?.length || 0} 件；入账成本 = 商品金额 + 分摊费用，应付金额与入账成本一致</Text>}>
            <Table rowKey="record_id" columns={columns} dataSource={data.items || []} pagination={false} scroll={{ x: 'max-content' }} />
          </Card>
        </>}
      </Spin>

      <Modal
        title="更正明细描述字段"
        open={correctOpen}
        onCancel={() => setCorrectOpen(false)}
        onOk={() => correctForm.submit()}
        confirmLoading={correctLoading}
        destroyOnClose
        width={560}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="仅可修改展示字段，不影响金额、成本、库存与到货状态"
          description="名称/品牌/型号/规格/更多属性在该档案仅被本单引用时同步；被多单共用时需到商品管理单独修改。"
        />
        <Form form={correctForm} layout="vertical" onFinish={doCorrect} initialValues={{ attributes: '' }}>
          <Form.Item name="product_name" label="商品名称">
            <Input maxLength={100} placeholder="商品名称" />
          </Form.Item>
          <Form.Item name="goods_name" label="展示名称">
            <Input maxLength={100} placeholder="为空时详情展示商品名称" />
          </Form.Item>
          <Form.Item name="brand_name" label="品牌">
            <Input maxLength={100} placeholder="品牌" />
          </Form.Item>
          <Form.Item name="model" label="型号">
            <Input maxLength={100} placeholder="型号" />
          </Form.Item>
          <Form.Item name="spec" label="规格">
            <Input maxLength={200} placeholder="规格参数" />
          </Form.Item>
          <Form.Item name="attributes" label="更多属性" extra={'须为合法 JSON 对象串，例如 {"轴体":"红轴"}'}>
            <Input.TextArea rows={3} placeholder='{"轴体":"红轴"}' />
          </Form.Item>
          <Form.Item name="remark" label="更正备注">
            <Input.TextArea rows={2} placeholder="填写更正原因，将记录在操作日志中" />
          </Form.Item>
        </Form>
      </Modal>

      <Modal title="登记到货" open={arriveOpen} onCancel={() => setArriveOpen(false)} onOk={() => form.submit()} confirmLoading={arriveLoading} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={doArrive} initialValues={{ arrived_time: dayjs() }}>
          <Form.Item name="item_ids" label="到货明细" extra="重复登记自动跳过；不选择明细时仅重新汇总单据到货状态">
            <Select
              mode="multiple"
              showSearch
              placeholder="选择本次到货明细（可留空）"
              options={(data?.items || []).map((it: any) => ({
                label: `${it.goods_name || it.product_name} · ${it.arrival_status === 'arrived' ? '已到货' : '未到货'}`,
                value: it.record_id,
                disabled: it.arrival_status === 'arrived',
              }))}
            />
          </Form.Item>
          <Form.Item name="arrived_time" label="到货时间">
            <DatePicker showTime style={{ width: '100%' }} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
