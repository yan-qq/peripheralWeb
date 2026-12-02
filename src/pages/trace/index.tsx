import React, { useEffect, useState } from 'react';
import { Button, Card, Descriptions, Empty, Image, Input, Space, Spin, Tag, Timeline, Typography } from 'antd';
import { ScanOutlined, SearchOutlined } from '@ant-design/icons';
import { history, useParams } from 'umi';
import PageHeader from '@/components/PageHeader';
import StatusTag from '@/components/StatusTag';
import { formatDate, formatMoney, parseJsonArray, request } from '@/utils/request';
import { resolveFileUrl } from '@/utils/upload';
import { OPTIONS } from '@/constants';
import { useOptions } from '@/hooks/useOptions';

const { Text, Title } = Typography;

const docTypeLabels: Record<string, { label: string; color: string }> = {
  purchase: { label: '收购', color: 'blue' },
  qc: { label: '质检', color: 'orange' },
  repair: { label: '维修', color: 'volcano' },
  assemble: { label: '组装', color: 'cyan' },
  disassembly: { label: '拆件', color: 'gold' },
  transfer: { label: '调拨', color: 'geekblue' },
  sale: { label: '销售', color: 'green' },
  return: { label: '退货', color: 'purple' },
  scrap: { label: '报废', color: 'red' },
};

export default function TracePage() {
  const { sn } = useParams<{ sn?: string }>();
  const [serial, setSerial] = useState(sn || '');
  const [query, setQuery] = useState(sn || '');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const { options: sourceTypes } = useOptions('sourceType');

  useEffect(() => {
    if (!query) { setData(null); return; }
    setLoading(true);
    request<any>('/api/device/trace', { serial_no: query }).then(setData).catch(() => setData(null)).finally(() => setLoading(false));
  }, [query]);

  return (
    <div>
      <PageHeader title="序列号追溯" description="关键验收项：按时间顺序查看单台商品从收购到售出的完整轨迹" />
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 8, maxWidth: 620 }}>
          <Input
            prefix={<ScanOutlined />}
            placeholder="扫描或输入整机序列号"
            value={serial}
            onChange={(e) => setSerial(e.target.value)}
            onPressEnter={() => setQuery(serial.trim())}
            allowClear
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => setQuery(serial.trim())}>追溯</Button>
        </div>
      </Card>

      <Spin spinning={loading}>
        {query && !data && !loading && <Empty description="未找到该序列号或查询失败" />}
        {!query && <Card><div style={{ textAlign: 'center', padding: 48, color: '#999' }}>输入或扫描序列号开始追溯，例如 DEV260119000001</div></Card>}
        {data && <>
          <Card title={<Space><Title level={5} style={{ margin: 0 }}>{data.device.serial_no}</Title><StatusTag value={data.device.status} type="deviceStatus" /></Space>} style={{ marginBottom: 16 }} extra={<Space><Text copyable code>{data.device.serial_no}</Text><Button onClick={() => history.push(`/device/edit/${data.device.record_id}`)}>维护单品</Button></Space>}>
            <Descriptions column={{ xs: 1, sm: 2, lg: 3 }} bordered size="small">
              <Descriptions.Item label="商品名称" span={2}>{data.device.product_name}</Descriptions.Item>
              <Descriptions.Item label="对象类型">{OPTIONS.objectType.find((o) => o.value === data.device.object_type)?.label || data.device.object_type}</Descriptions.Item>
              <Descriptions.Item label="品牌">{data.device.brand_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="型号">{data.device.model || '-'}</Descriptions.Item>
              <Descriptions.Item label="规格">{data.device.spec || '-'}</Descriptions.Item>
              <Descriptions.Item label="分类编码">{data.device.category_code || '-'}</Descriptions.Item>
              <Descriptions.Item label="更多属性" span={2}>
                {(() => {
                  try {
                    const attrs = JSON.parse(data.device.attributes || '{}');
                    const entries = Object.entries(attrs || {});
                    return entries.length ? entries.map(([k, v]) => <Tag key={k}>{k}：{String(v)}</Tag>) : '-';
                  } catch { return '-'; }
                })()}
              </Descriptions.Item>
              <Descriptions.Item label="成色">{OPTIONS.condition.find((o) => o.value === data.device.condition_grade)?.label || '-'}</Descriptions.Item>
              <Descriptions.Item label="收购来源">{sourceTypes.find((o) => o.value === data.device.source_type)?.label || '-'}</Descriptions.Item>
              <Descriptions.Item label="收购卖家">{data.device.seller_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="收购成本">{formatMoney(data.device.cost)}</Descriptions.Item>
              <Descriptions.Item label="维修追加成本">{formatMoney(data.device.extra_cost)}</Descriptions.Item>
              <Descriptions.Item label="当前仓位">{data.device.warehouse_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="库位">{data.device.location || '-'}</Descriptions.Item>
              <Descriptions.Item label="锁定状态">{data.device.lock_status === 1 ? <Tag color="red">已锁定</Tag> : '未锁定'}</Descriptions.Item>
              <Descriptions.Item label="BOM 版本">{data.device.bom_id ? `${data.device.bom_code || ''} ${data.device.bom_version || ''}` : '-'}</Descriptions.Item>
              <Descriptions.Item label="外观瑕疵" span={2}>{data.device.flaw_desc || '-'}</Descriptions.Item>
              <Descriptions.Item label="故障标签" span={3}>
                {parseJsonArray(data.device.faults).map((f) => <Tag key={f} color="orange">{OPTIONS.fault.find((o) => o.value === f)?.label || f}</Tag>)}
              </Descriptions.Item>
            </Descriptions>
            {parseJsonArray(data.device.photos).length > 0 && (
              <div style={{ marginTop: 16 }}>
                <Text strong>验机实拍图</Text>
                <div style={{ marginTop: 8 }}>
                  <Image.PreviewGroup items={parseJsonArray(data.device.photos).map((src) => resolveFileUrl(String(src)))}>
                    {parseJsonArray(data.device.photos).map((src, i) => <Image key={i} src={resolveFileUrl(String(src))} width={90} height={90} style={{ objectFit: 'cover', marginRight: 8, marginBottom: 8 }} />)}
                  </Image.PreviewGroup>
                </div>
              </div>
            )}
          </Card>
          <Card title="全生命周期时间线" extra={<Text type="secondary">共 {data.records?.length || 0} 条单据记录</Text>}>
            {data.records?.length ? (
              <Timeline
                items={(data.records as any[]).map((r, i) => {
                  const meta = docTypeLabels[r.doc_type] || { label: r.doc_type, color: 'blue' };
                  return {
                    color: meta.color,
                    children: (
                      <div>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                          <Tag color={meta.color}>{meta.label}</Tag>
                          <Text strong>{r.doc_no}</Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>{formatDate(r.time)}</Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>操作人：{r.operator || '-'}</Text>
                        </div>
                        <div style={{ marginTop: 4 }}><Text>{r.action}</Text></div>
                        {r.detail && <div style={{ marginTop: 4, padding: '8px 12px', background: '#fafafa', borderRadius: 6 }}><Text type="secondary" style={{ fontSize: 13, whiteSpace: 'pre-wrap' }}>{typeof r.detail === 'string' ? r.detail : JSON.stringify(r.detail, null, 2)}</Text></div>}
                        {i === 0 && <Tag color="gold" style={{ marginTop: 6 }}>最新</Tag>}
                      </div>
                    ),
                  };
                })}
              />
            ) : <Empty description="暂无单据链路记录" image={Empty.PRESENTED_IMAGE_SIMPLE} />}
          </Card>
        </>}
      </Spin>
    </div>
  );
}
