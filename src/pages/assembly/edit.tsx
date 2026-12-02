import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, DatePicker, Empty, Form, Input, InputNumber, message, Select, Space, Spin, Table, Tag, Typography } from 'antd';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import { formatMoney, request } from '@/utils/request';
import { loadOptions } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

const { Text, Title } = Typography;

export default function AssemblyCreate() {
  const [form] = Form.useForm();
  const [boms, setBoms] = useState<Option[]>([]);
  const [bomId, setBomId] = useState<string>();
  const [bomDetail, setBomDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => { loadOptions.bom().then(setBoms); }, []);

  useEffect(() => {
    if (!bomId) { setBomDetail(null); return; }
    request<any>('/api/bom/one', { record_id: bomId }).then(setBomDetail);
  }, [bomId]);

  useEffect(() => {
    if (bomDetail?.bom?.record_id) {
      form.setFieldsValue({ labor_cost: bomDetail.bom.labor_cost ?? 0 });
    }
  }, [bomDetail?.bom?.record_id, bomDetail?.bom?.labor_cost]);

  const submit = async (values: any) => {
    setLoading(true);
    try {
      const res = await request<any>('/api/assemble/create', {
        ...values,
        assemble_time: values.assemble_time ? values.assemble_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
      });
      message.success(`组装单 ${res.order_no} 已生效`);
      history.push('/assembly');
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const columns: ColumnsType<any> = [
    { title: '物料 SKU', dataIndex: 'product_name', render: (v, r) => <Space><Text>{v}</Text><Text type="secondary" style={{ fontSize: 12 }}>{r.product_id}</Text></Space> },
    { title: '需领用量', dataIndex: 'qty', width: 120, align: 'right', render: (v, r) => <Space><b>{v}</b><Text type="secondary">{r.unit || ''}</Text></Space> },
    { title: '备注', dataIndex: 'remark', ellipsis: true },
  ];

  return (
    <div>
      <PageHeader title="组装开单" description="选择配方后自动带出物料，提交即扣减配件库存、生成客制成品序列号并结转成本" />
      <Spin spinning={loading}>
        <Card title="组装信息" style={{ marginBottom: 16 }}>
          <Form form={form} layout="vertical" onFinish={submit} initialValues={{ assemble_time: dayjs() }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', columnGap: 16 }}>
              <Form.Item name="bom_id" label="BOM 配方" rules={[{ required: true, message: '请选择配方' }]}>
                <Select showSearch options={boms} placeholder="选择启用中的配方" onChange={(v) => { setBomId(v); form.setFieldsValue({ labor_cost: undefined }); }} />
              </Form.Item>
              <Form.Item name="worker_name" label="组装师傅"><Input placeholder="默认当前登录人" /></Form.Item>
              <Form.Item name="assemble_time" label="组装时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
              <Form.Item name="labor_cost" label="人工费（自动取配方标准，可修改）"><InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="¥" placeholder={bomDetail?.bom?.labor_cost ? `标准 ¥${Number(bomDetail.bom.labor_cost).toFixed(2)}` : undefined} /></Form.Item>
              <Form.Item name="batch_no" label="批次号"><Input placeholder="如 20261119-A" /></Form.Item>
            </div>
            <Form.Item name="remark" label="客户定制要求"><Input.TextArea rows={2} placeholder="如：更换粉色键帽、加润滑卫星轴" /></Form.Item>

            <Card title="领料清单" size="small" extra={<Text type="secondary">库存不足时提交将提示缺料明细</Text>}>
              {bomDetail ? (
                <>
                  <Alert
                    type="success"
                    showIcon
                    style={{ marginBottom: 12 }}
                    message={`配方 ${bomDetail.bom.bom_code} ${bomDetail.bom.version}，标准人工费 ${formatMoney(bomDetail.bom.labor_cost)}`}
                    description={`${bomDetail.bom.compat_desc || ''} 产出成品将继承商品档案的品牌、型号、规格与更多属性。`}
                  />
                  <Table rowKey="record_id" columns={columns} dataSource={bomDetail.items || []} pagination={false} size="small" />
                </>
              ) : <Empty description="请先选择 BOM 配方" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
            </Card>

            <Space style={{ marginTop: 16 }}>
              <Button type="primary" htmlType="submit" loading={loading} disabled={!bomId}>确认组装入库</Button>
              <Button onClick={() => history.back()}>返回</Button>
            </Space>
          </Form>
        </Card>
      </Spin>
    </div>
  );
}
