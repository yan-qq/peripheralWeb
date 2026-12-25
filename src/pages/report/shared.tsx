import React, { useRef, useState } from 'react';
import { Button, Card, DatePicker, Space, Statistic, Typography, message } from 'antd';
import PageHeader from '@/components/PageHeader';
import { DownloadOutlined } from '@ant-design/icons';
import { exportRows, formatMoney } from '@/utils/request';
import dayjs, { type Dayjs } from 'dayjs';
import '../../styles/pill-action.css';

const { Text } = Typography;

export function useTimeRange() {
  const [range, setRange] = useState<[Dayjs, Dayjs]>([dayjs().startOf('month'), dayjs()]);
  const params = {
    start_time: range[0].startOf('day').format('YYYY-MM-DDTHH:mm:ss+08:00'),
    end_time: range[1].endOf('day').format('YYYY-MM-DDTHH:mm:ss+08:00'),
  };
  return { range, setRange, params };
}

export function ReportHeader({ title, description, range, setRange, onExport, extra }: {
  title: string;
  description?: string;
  range?: [Dayjs, Dayjs];
  setRange?: (v: [Dayjs, Dayjs]) => void;
  onExport?: () => void | Promise<void>;
  extra?: React.ReactNode;
}) {
  const [exporting, setExporting] = useState(false);
  const exportLockRef = useRef(false);

  // 导出加锁 + loading：执行期间忽略重复点击，并保留短暂 loading 反馈便于感知
  const handleExport = async () => {
    if (!onExport || exportLockRef.current) return;
    exportLockRef.current = true;
    setExporting(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      const startedAt = Date.now();
      await Promise.resolve(onExport());
      const remain = 320 - (Date.now() - startedAt);
      if (remain > 0) await new Promise<void>((resolve) => setTimeout(resolve, remain));
    } catch {
      message.error('导出失败，请重试');
    } finally {
      exportLockRef.current = false;
      setExporting(false);
    }
  };

  return (
    <PageHeader
      title={title}
      description={description}
      extra={<Space>
        {extra}
        {range && setRange && <DatePicker.RangePicker value={range} onChange={(v) => v?.[0] && v?.[1] && setRange([v[0], v[1]])} allowClear={false} />}
        {onExport && (
          <Button className="pill-action-btn" icon={<DownloadOutlined />} loading={exporting} onClick={handleExport}>
            {exporting ? '导出中...' : '导出表格'}
          </Button>
        )}
      </Space>}
    />
  );
}

export function StatCards({ items }: { items: { title: string; value?: any; prefix?: string; suffix?: string; precision?: number; color?: string }[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, marginBottom: 16 }}>
      {items.map((i) => <Card key={i.title} size="small"><Statistic title={i.title} value={i.value ?? 0} prefix={i.prefix} suffix={i.suffix} precision={i.precision ?? 2} valueStyle={{ color: i.color }} /></Card>)}
    </div>
  );
}

export function ReportTable({ columns, rows }: { columns: any[]; rows: any[] }) {
  return (
    <Card>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead><tr>{columns.map((c) => <th key={c.title} style={{ textAlign: 'left', padding: '10px 12px', background: '#fafafa', borderBottom: '1px solid #f0f0f0', whiteSpace: 'nowrap' }}>{c.title}</th>)}</tr></thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={columns.length} style={{ padding: 32, textAlign: 'center', color: '#999' }}>暂无数据</td></tr> : rows.map((row, i) => (
            <tr key={i} style={{ borderBottom: '1px solid #f5f5f5' }}>
              {columns.map((c) => <td key={c.title} style={{ padding: '10px 12px', whiteSpace: 'nowrap' }}>{c.render ? c.render(row[c.dataIndex], row, i) : (row[c.dataIndex] ?? '-')}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <Text type="secondary" style={{ display: 'block', marginTop: 12, fontSize: 12 }}>共 {rows.length} 条记录</Text>
    </Card>
  );
}

export function doExport(filename: string, columns: any[], rows: any[]) {
  exportRows(filename, columns, rows);
}

export const moneyRender = (v: any) => formatMoney(v);
