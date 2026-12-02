import React, { useEffect, useState } from 'react';
import { Button, Card, Form, Input, message, Modal, Space, Table, Tag } from 'antd';
import PageHeader from '@/components/PageHeader';
import { request, pageQuery } from '@/utils/request';

export default function LocationPage() {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<any>(null);

  useEffect(() => {
    pageQuery<any>('/api/device/page', { pageSize: 1000 }).then((res) => setDevices(res.list || [])).catch(() => {});
  }, [version]);

  const submit = async (values: any) => {
    setLoading(true);
    try {
      await request('/api/device/update', { record_id: editing.record_id, location: values.location, remark: values.remark });
      message.success('库位已更新');
      setOpen(false); setVersion((v) => v + 1);
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  const grouped = React.useMemo(() => {
    const map: Record<string, any[]> = {};
    devices.forEach((d) => { const key = d.location || '未分配库位'; (map[key] ||= []).push(d); });
    return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0]));
  }, [devices]);

  return (
    <div>
      <PageHeader title="库位管理" description="按货架编号定位商品，适配工作室式小仓储；通过设备编辑维护库位" onRefresh={() => setVersion((v) => v + 1)} />
      {grouped.map(([location, rows]) => (
        <Card key={location} title={<Space><Tag color="blue">{location}</Tag><span style={{ fontSize: 13, color: '#888' }}>{rows.length} 台设备</span></Space>} style={{ marginBottom: 12 }}>
          <Table
            rowKey="record_id"
            size="small"
            pagination={false}
            dataSource={rows}
            columns={[
              { title: '序列号', dataIndex: 'serial_no', width: 210 },
              { title: '商品', dataIndex: 'product_name', width: 200 },
              { title: '仓位', dataIndex: 'warehouse_name', width: 120 },
              { title: '状态', dataIndex: 'status', width: 110, render: (v) => <Tag>{v}</Tag> },
              { title: '操作', width: 100, render: (_, r) => <Button type="link" size="small" onClick={() => { setEditing(r); form.setFieldsValue({ location: r.location }); setOpen(true); }}>调整库位</Button> },
            ]}
          />
        </Card>
      ))}
      {grouped.length === 0 && <Card><div style={{ textAlign: 'center', color: '#999', padding: 40 }}>暂无库存设备</div></Card>}
      <Modal title="调整库位" open={open} onCancel={() => setOpen(false)} onOk={() => form.submit()} confirmLoading={loading} destroyOnClose>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item label="设备"><Input value={editing?.serial_no} disabled /></Form.Item>
          <Form.Item name="location" label="货架编号" rules={[{ required: true, message: '请输入库位编号' }]}><Input placeholder="如 A-03-02" /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
