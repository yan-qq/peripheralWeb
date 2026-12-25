import React, { useEffect, useState } from 'react';
import { Button, DatePicker, Form, Input, message, Modal, Select, Space } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import PageHeader from '@/components/PageHeader';
import SearchTable from '@/components/SearchTable';
import { formatDate, request } from '@/utils/request';
import { loadOptions, OPTIONS } from '@/constants';
import type { Option } from '@/constants';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';

export default function TransferPage() {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<Option[]>([]);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [version, setVersion] = useState(0);

  React.useEffect(() => {
    Promise.all([loadOptions.device(), loadOptions.warehouse()]).then(([d, w]) => { setDevices(d); setWarehouses(w); });
  }, []);

  const submit = async (values: any) => {
    try {
      await request('/api/stock/transfer/create', {
        ...values,
        transfer_time: values.transfer_time ? values.transfer_time.format('YYYY-MM-DDTHH:mm:ss+08:00') : undefined,
      });
      message.success('调拨单已生效');
      setOpen(false); form.resetFields(); setVersion((v) => v + 1);
    } catch { /* 已提示 */ }
  };

  const columns: ColumnsType<any> = [
    { title: '序号', dataIndex: 'index', align: 'center', width: 60},
    { title: '调拨单号', dataIndex: 'order_no', align: 'center', width: 180 },
    { title: '序列号', dataIndex: 'serial_no', align: 'center', width: 210 },
    { title: '调出仓', dataIndex: 'from_warehouse_name', align: 'center', width: 130 },
    { title: '调入仓', dataIndex: 'to_warehouse_name', align: 'center', width: 130 },
    { title: '经手人', dataIndex: 'keeper_name', align: 'center',width: 110 },
    { title: '调拨时间', dataIndex: 'transfer_time', align: 'center', width: 170, render: formatDate },
    { title: '备注', dataIndex: 'remark', align: 'center', width: 120, ellipsis: true },
  ];

  return (
    <div>
      <PageHeader title="调拨单" description="五仓之间流转：待检仓 / 可售仓 / 维修仓 / 配件仓 / 报废仓；锁定设备禁止调拨" extra={<Button className="pill-create-btn" type="primary" icon={<PlusOutlined />} onClick={() => { form.resetFields(); setOpen(true); }}>新建调拨</Button>} onRefresh={() => setVersion((v) => v + 1)} />
      <SearchTable api="/api/stock/transfer/page" columns={columns} title="调拨记录" refreshKey={version} fields={[
        { name: 'order_no', label: '单号' }, { name: 'serial_no', label: '序列号' },
      ]} />
      <Modal title="新建调拨单" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} width={520} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit} initialValues={{ transfer_time: dayjs() }}>
          <Form.Item name="device_id" label="设备序列号" rules={[{ required: true, message: '请选择设备' }]}>
            <Select showSearch options={devices} placeholder="选择设备" />
          </Form.Item>
          <Form.Item name="to_warehouse_id" label="调入仓" rules={[{ required: true, message: '请选择调入仓' }]}>
            <Select options={warehouses} placeholder="选择目标仓库" />
          </Form.Item>
          <Form.Item name="transfer_time" label="调拨时间"><DatePicker showTime style={{ width: '100%' }} /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
