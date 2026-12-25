import React, { useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, message, Modal, Select, Space } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import { formatDate, formatMoney, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

export default function ScrapPage() {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [scrapType, setScrapType] = useState('device');
  const [version, setVersion] = useState(0);

  React.useEffect(() => {
    Promise.all([loadOptions.device(), loadOptions.product('part')]).then(([d, p]) => { setDevices(d); setProducts(p); });
  }, []);

  const submit = async (values: any) => {
    try {
      await request('/api/stock/scrap/create', {
        ...values,
        scrap_time: values.scrap_time ? values.scrap_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
      });
      message.success('报废单已生效，账面成本计入损耗统计');
      setOpen(false); form.resetFields(); setVersion((v) => v + 1);
    } catch { /* 已提示 */ }
  };

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'id', width: 60, align: 'center', render: (_, record, index) => index + 1},
    { title: '单据号', dataIndex: 'order_no', align: 'center', width: 180 },
    { title: '类型', dataIndex: 'scrap_type', width: 100, align: 'center', render: (v) => v === 'device' ? '整机' : '配件' },
    { title: '序列号', dataIndex: 'serial_no', width: 200, align: 'center', render: (v) => v || '-' },
    { title: '配件', dataIndex: 'product_name', width: 160, align: 'center', render: (v) => v || '-' },
    { title: '数量', dataIndex: 'qty', align: 'center', width: 80 },
    { title: '报废原因', dataIndex: 'reason', align: 'center', width: 200, ellipsis: true },
    { title: '残值', dataIndex: 'residual_value', width: 110, align: 'center',  render: formatMoney },
    { title: '损失', dataIndex: 'loss_amount', width: 110, align: 'center', render: (v) => <TextRed value={v} /> },
    { title: '经办人', dataIndex: 'operator_name', align: 'center', width: 110 },
    { title: '时间', dataIndex: 'scrap_time', width: 170, align: 'center', render: formatDate },
  ];

  return (
    <div>
      <PageHeader
        title="报废单"
        description="报废单独登记原因与残值，账面成本进入损耗统计，不混入正常销售成本"
        extra={<Button className="pill-create-btn" type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setScrapType('device'); setOpen(true); }}>报废登记</Button>}
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <SearchTable
        api="/api/stock/scrap/page"
        columns={columns}
        title="报废记录"
        refreshKey={version}
        fields={[
          { name: 'order_no', label: '单据号' },
          { name: 'scrap_type', label: '类型', type: 'select', options: [{ label: '整机', value: 'device' }, { label: '配件', value: 'part' }] },
        ]}
      />
      <Modal title="报废登记" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} width={560} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ scrap_type: 'device', scrap_time: dayjs() }}>
          <Form.Item name="scrap_type" label="报废对象" rules={[{ required: true }]}>
            <Select options={[{ label: '整机单品', value: 'device' }, { label: '配件散件', value: 'part' }]} onChange={setScrapType} />
          </Form.Item>
          {scrapType === 'device' ? (
            <Form.Item name="device_id" label="整机序列号" rules={[{ required: true, message: '请选择设备' }]}>
              <Select showSearch options={devices} placeholder="选择设备" />
            </Form.Item>
          ) : (
            <>
              <Form.Item name="product_id" label="配件 SKU" rules={[{ required: true }]}>
                <Select showSearch options={products} placeholder="选择配件" />
              </Form.Item>
              <Form.Item name="qty" label="报废数量" rules={[{ required: true }]}><InputNumber min={1} style={{ width: '100%' }} /></Form.Item>
            </>
          )}
          <Form.Item name="reason" label="报废原因" rules={[{ required: true, message: '请输入报废原因' }]}>
            <Input.TextArea rows={2} placeholder="如：外壳严重开裂无法修复" />
          </Form.Item>
          <Space style={{ display: 'flex' }}>
            <Form.Item name="residual_value" label="残值"><InputNumber min={0} precision={2} /></Form.Item>
            <Form.Item name="scrap_time" label="报废时间"><DatePicker showTime /></Form.Item>
          </Space>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function TextRed({ value }: { value: any }) {
  return <span style={{ color: '#ff4d4f' }}>{formatMoney(value)}</span>;
}
