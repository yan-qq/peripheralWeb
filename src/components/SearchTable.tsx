import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card, Form, Input, Select, Space, Table, message } from 'antd';
import { DownloadOutlined, SearchOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import { compactConditions, downloadText, exportRows, pageQuery, type Conditions } from '@/utils/request';
import '../styles/pill-action.css';

export interface SearchField {
  name: string;
  label: string;
  type?: 'input' | 'select' | 'dateRange';
  options?: { label: string; value: any }[];
  placeholder?: string;
  op?: string;
  width?: number;
  render?: (form: any) => React.ReactNode;
}

export default function SearchTable<T extends Record<string, any>>({
  api,
  columns,
  fields = [],
  rowKey = 'record_id',
  extraActions,
  onRowClick,
  title,
  defaultPageSize = 20,
  exportable = true,
  fixedConditions,
  refreshKey,
  onExport,
  sort,
}: {
  api: string;
  columns: ColumnsType<T>;
  fields?: SearchField[];
  rowKey?: string;
  extraActions?: (record?: T, refresh?: () => void) => React.ReactNode;
  onRowClick?: (record: T) => void;
  title?: string;
  defaultPageSize?: number;
  exportable?: boolean;
  fixedConditions?: Conditions;
  refreshKey?: any;
  onExport?: (conditions: Conditions) => void | Promise<void>;
  /** 默认排序，例如 "created_at desc"（后端一次只可靠处理单字段排序） */
  sort?: string;
}) {
  const [form] = Form.useForm();
  const [data, setData] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [current, setCurrent] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [loading, setLoading] = useState(false);
  const [searchValues, setSearchValues] = useState<Record<string, any>>({});
  const [version, setVersion] = useState(0);
  const [exporting, setExporting] = useState(false);
  const exportLockRef = useRef(false);

  const buildConditions = useCallback(() => {
    const conditions: Conditions = { ...(fixedConditions || {}) };
    fields.forEach((f) => {
      const value = searchValues[f.name];
      const op = f.op || (f.type === 'input' ? 'like' : 'eq');
      if (Array.isArray(value) && value.length === 2) {
        conditions[f.name] = { op: 'between', values: value.map((v) => (v?.format ? v.format('YYYY-MM-DD HH:mm:ss') : v)) };
      } else if (value !== undefined && value !== null && value !== '') {
        conditions[f.name] = { op, values: [value] };
      }
    });
    return compactConditions(conditions);
  }, [fields, fixedConditions, searchValues]);

  const load = useCallback(async (page = current, size = pageSize) => {
    setLoading(true);
    try {
      const res = await pageQuery<T>(api, {
        current: page,
        pageSize: size,
        conditions: buildConditions(),
        sort,
      });
      setData(res.list || []);
      setTotal(res.total || 0);
    } catch {
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [api, buildConditions, current, pageSize, sort]);

  useEffect(() => { load(1, pageSize); setCurrent(1); }, [version, refreshKey, api]);
  // eslint-disable-next-line react-hooks/exhaustive-deps

  const refresh = () => setVersion((v) => v + 1);

  const handleSearch = () => {
    const values = form.getFieldsValue(true);
    setSearchValues(values);
    setCurrent(1);
    setVersion((v) => v + 1);
  };

  const handleReset = () => {
    form.resetFields();
    setSearchValues({});
    setCurrent(1);
    setVersion((v) => v + 1);
  };

  // 导出加锁 + loading：执行期间忽略重复点击，避免重复下载
  const handleExport = async () => {
    if (exportLockRef.current) return;
    exportLockRef.current = true;
    setExporting(true);
    try {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      if (onExport) {
        await Promise.resolve(onExport(buildConditions()));
      } else {
        const plainColumns = columns
          .filter((c: any) => c.dataIndex && !c.render)
          .map((c: any) => ({ title: String(c.title), dataIndex: String(c.dataIndex) }));
        exportRows(`${title || '数据'}_${new Date().toISOString().slice(0, 10)}.csv`, plainColumns.length ? plainColumns : [{ title: 'JSON', dataIndex: 'record_id' }], data);
        downloadText('placeholder', '');
      }
    } catch {
      message.error('导出失败，请重试');
    } finally {
      exportLockRef.current = false;
      setExporting(false);
    }
  };

  return (
    <Card
      title={title}
      extra={exportable ? (
        <Button className="pill-action-btn" icon={<DownloadOutlined />} loading={exporting} onClick={handleExport}>
          {exporting ? '导出中...' : '导出明细'}
        </Button>
      ) : undefined}
    >
      {fields.length > 0 && (
        <Form form={form} layout="inline" style={{ marginBottom: 16, rowGap: 8 }}>
          {fields.map((f) => (
            <Form.Item key={f.name} name={f.name} label={f.label} style={{ marginBottom: 0 }}>
              {f.render ? f.render(form) : f.type === 'select' ? (
                <Select
                  allowClear
                  showSearch
                  filterOption={(input, option) => String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
                  style={{ width: f.width || 180 }}
                  placeholder={f.placeholder || `全部${f.label}`}
                  options={[{ label: `全部${f.label}`, value: '' }, ...(f.options || [])]}
                />
              ) : (
                <Input allowClear placeholder={f.placeholder || `请输入${f.label}`} style={{ width: f.width || 180 }} onPressEnter={handleSearch} />
              )}
            </Form.Item>
          ))}
          <Form.Item style={{ marginBottom: 0 }}>
            <Space>
              <Button className="pill-create-btn" type="primary" icon={<SearchOutlined />} onClick={handleSearch}>查询</Button>
              <Button onClick={handleReset}>重置</Button>
              {extraActions && extraActions(undefined, refresh)}
            </Space>
          </Form.Item>
        </Form>
      )}
      {extraActions && fields.length === 0 && <div style={{ marginBottom: 12 }}>{extraActions(undefined, refresh)}</div>}
      <Table<T>
        rowKey={rowKey}
        size="middle"
        columns={columns as any}
        dataSource={data}
        loading={loading}
        scroll={{ x: 'max-content' }}
        onRow={(record) => onRowClick ? { onClick: () => onRowClick(record), style: { cursor: 'pointer' } } : {}}
        pagination={{
          current,
          pageSize,
          total,
          showSizeChanger: true,
          locale: { items_per_page: '条/页' },
          showTotal: (t) => `共 ${t} 条`,
          onChange: (page, size) => { setCurrent(page); setPageSize(size); load(page, size); },
        }}
      />
    </Card>
  );
}
