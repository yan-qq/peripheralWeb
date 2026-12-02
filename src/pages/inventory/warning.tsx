import React, { useEffect, useState } from 'react';
import { Alert, Card, Col, Row, Statistic, Table, Tag } from 'antd';
import { history } from 'umi';
import PageHeader from '@/components/PageHeader';
import { formatDate, formatMoney, request } from '@/utils/request';
import { OPTIONS } from '@/constants';
import type { ColumnsType } from 'antd/es/table';

export default function InventoryWarning() {
  const [warnList, setWarnList] = useState<any[]>([]);
  const [stagnant, setStagnant] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      request<any[]>('/api/product/warn_list', {}, { silent: true }).catch(() => []),
      request<any[]>('/api/device/stagnant', { days: 0 }, { silent: true }).catch(() => []),
    ]).then(([w, s]) => { setWarnList(Array.isArray(w) ? w : []); setStagnant(Array.isArray(s) ? s : []); }).finally(() => setLoading(false));
  }, []);

  const partColumns: ColumnsType<any> = [
    { title: 'SKU', dataIndex: 'code', width: 150 },
    { title: '配件名称', dataIndex: 'name', width: 180 },
    { title: '可用数量', dataIndex: 'qty_available', width: 110, align: 'right', render: (v) => <b style={{ color: '#ff4d4f' }}>{v}</b> },
    { title: '预警阈值', dataIndex: 'warn_threshold', width: 110, align: 'right' },
    { title: '加权成本', dataIndex: 'avg_cost', width: 120, align: 'right', render: formatMoney },
    { title: '建议补货量', key: 'suggest', render: (_, r) => Math.max(Number(r.warn_threshold || 0) * 2 - Number(r.qty_available || 0), 1) },
  ];

  const deviceColumns: ColumnsType<any> = [
    { title: '序列号', dataIndex: 'serial_no', width: 210, render: (v: string) => <a onClick={() => history.push(`/trace/${v}`)}>{v}</a> },
    { title: '商品名称', dataIndex: 'product_name', width: 180 },
    { title: '成色', dataIndex: 'condition_grade', width: 90, render: (v) => OPTIONS.condition.find((o) => o.value === v)?.label || '-' },
    { title: '成本', dataIndex: 'cost', width: 110, align: 'right', render: formatMoney },
    { title: '仓位', dataIndex: 'warehouse_name', width: 110 },
    { title: '入库时间', dataIndex: 'created_at', width: 170, render: formatDate },
    { title: '库龄标记', key: 'flag', render: () => <Tag color="orange">呆滞库存</Tag> },
  ];

  return (
    <div>
      <PageHeader title="库存预警" description="配件低于阈值提示补货；整机超期入库按库龄排序，辅助清货决策" onRefresh={() => location.reload()} />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={12}><Card><Statistic title="配件预警 SKU 数" value={warnList.length} suffix="项" valueStyle={{ color: '#ff4d4f' }} /></Card></Col>
        <Col span={12}><Card><Statistic title="呆滞整机数" value={stagnant.length} suffix="台" valueStyle={{ color: '#fa8c16' }} /></Card></Col>
      </Row>
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="呆滞天数阈值可通过系统参数 device.stagnant.days 配置，默认 90 天。" />
      <Card title="配件低库存预警" style={{ marginBottom: 16 }}>
        <Table rowKey="record_id" columns={partColumns} dataSource={warnList} pagination={false} loading={loading} size="small" scroll={{ x: 'max-content' }} />
      </Card>
      <Card title="整机呆滞库存（按库龄）">
        <Table rowKey="record_id" columns={deviceColumns} dataSource={stagnant} pagination={false} loading={loading} size="small" scroll={{ x: 'max-content' }} />
      </Card>
    </div>
  );
}
