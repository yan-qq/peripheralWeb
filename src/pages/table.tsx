import { Card, Table, Tag } from 'antd';
import type { ColumnsType } from 'antd/es/table';

interface DeviceItem {
  id: number;
  name: string;
  type: string;
  status: 'online' | 'offline';
}

const columns: ColumnsType<DeviceItem> = [
  { title: 'ID', dataIndex: 'id', key: 'id' },
  { title: '设备名称', dataIndex: 'name', key: 'name' },
  { title: '类型', dataIndex: 'type', key: 'type' },
  {
    title: '状态',
    dataIndex: 'status',
    key: 'status',
    render: (status: DeviceItem['status']) => (
      <Tag color={status === 'online' ? 'success' : 'default'}>
        {status === 'online' ? '在线' : '离线'}
      </Tag>
    ),
  },
];

const data: DeviceItem[] = [
  { id: 1, name: '打印机-01', type: '打印机', status: 'online' },
  { id: 2, name: '扫描仪-01', type: '扫描仪', status: 'offline' },
  { id: 3, name: '读卡器-02', type: '读卡器', status: 'online' },
];

export default function TablePage() {
  return (
    <div style={{ padding: 24 }}>
      <Card title="设备列表">
        <Table<DeviceItem>
          rowKey="id"
          columns={columns}
          dataSource={data}
          pagination={false}
        />
      </Card>
    </div>
  );
}
