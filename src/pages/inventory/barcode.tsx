import React, { useEffect, useState } from 'react';
import { Button, Card, Col, Input, Radio, Row, Select, Space, Tag, Typography } from 'antd';
import { BarcodeOutlined, PrinterOutlined } from '@ant-design/icons';
import PageHeader from '@/components/PageHeader';
import { pageQuery } from '@/utils/request';
import { loadOptions } from '@/constants';
import type { Option } from '@/constants';

const { Text } = Typography;

export default function BarcodePage() {
  const [type, setType] = useState('device');
  const [devices, setDevices] = useState<any[]>([]);
  const [parts, setParts] = useState<any[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    pageQuery<any>('/api/device/page', { pageSize: 200 }).then((r) => setDevices(r.list || [])).catch(() => {});
    pageQuery<any>('/api/product/page', { pageSize: 200, conditions: { object_type: { op: 'eq', values: ['part'] } } }).then((r) => setParts(r.list || [])).catch(() => {});
  }, []);

  const source = type === 'device' ? devices : parts;
  const filtered = source.filter((row) => !filter || String(row.serial_no || row.code || '').toLowerCase().includes(filter.toLowerCase()) || String(row.product_name || row.name || '').includes(filter));

  const handlePrint = () => {
    if (!selected.length) return;
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>条码标签</title><style>body{font-family:Arial,"Microsoft YaHei",sans-serif;padding:12px}.label{border:1px dashed #999;padding:12px;margin:8px;width:320px;display:inline-block;vertical-align:top}.code{font-family:"Libre Barcode 39",Consolas,monospace;font-size:26px;letter-spacing:2px;margin:8px 0;word-break:break-all}.name{font-size:13px;color:#444}</style></head><body>${selected.map((id) => {
      const row = source.find((x) => (x.record_id === id));
      const code = row?.serial_no || row?.code || '';
      return `<div class="label"><div class="name">${row?.product_name || row?.name || ''}</div><div class="code">${code}</div><div class="name">${code}</div></div>`;
    }).join('')}</body></html>`;
    const win = window.open('', '_blank');
    if (win) { win.document.write(html); win.document.close(); setTimeout(() => win.print(), 300); }
  };

  return (
    <div>
      <PageHeader title="条码打印" description="整机序列号与配件 SKU 均支持标签打印，用于扫码入库、出库与盘点" />
      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Radio.Group value={type} onChange={(e) => { setType(e.target.value); setSelected([]); }} options={[{ label: '整机序列号', value: 'device' }, { label: '配件 SKU', value: 'part' }]} />
          <Input.Search allowClear placeholder="搜索序列号或 SKU" style={{ width: 260 }} onSearch={setFilter} onChange={(e) => !e.target.value && setFilter('')} />
          <Button icon={<PrinterOutlined />} type="primary" onClick={handlePrint} disabled={!selected.length}>打印选中（{selected.length}）</Button>
          <Button onClick={() => setSelected(filtered.map((r) => r.record_id))}>全选当前结果</Button>
          <Button onClick={() => setSelected([])}>清空</Button>
        </Space>
        <Row gutter={[12, 12]}>
          {filtered.slice(0, 60).map((row) => {
            const code = row.serial_no || row.code;
            const checked = selected.includes(row.record_id);
            return (
              <Col xs={24} sm={12} md={8} lg={6} key={row.record_id}>
                <Card
                  size="small"
                  hoverable
                  style={{ borderColor: checked ? '#1677ff' : undefined, background: checked ? '#f0f5ff' : undefined }}
                  onClick={() => setSelected(checked ? selected.filter((id) => id !== row.record_id) : [...selected, row.record_id])}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><Text strong ellipsis>{row.product_name || row.name}</Text><Tag color={checked ? 'blue' : 'default'}>{checked ? '已选' : '选择'}</Tag></div>
                  <div style={{ fontFamily: 'Consolas, monospace', fontSize: 16, margin: '8px 0', wordBreak: 'break-all' }}>{code}</div>
                  <div style={{ color: '#999', fontSize: 12 }}><BarcodeOutlined /> 打印标签</div>
                </Card>
              </Col>
            );
          })}
        </Row>
        {filtered.length > 60 && <div style={{ textAlign: 'center', marginTop: 12 }}><Text type="secondary">仅显示前 60 条，请通过搜索缩小范围</Text></div>}
      </Card>
    </div>
  );
}
