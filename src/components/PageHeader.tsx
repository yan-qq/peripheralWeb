import React from 'react';
import { Button, Space, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import '../styles/pill-action.css';

const { Title, Text } = Typography;

export default function PageHeader({
  title,
  description,
  extra,
  onRefresh,
  refreshLoading = false,
}: {
  title: string;
  description?: string;
  extra?: React.ReactNode;
  onRefresh?: () => void;
  refreshLoading?: boolean;
}) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16, gap: 16, flexWrap: 'wrap' }}>
      <div>
        <Title level={4} style={{ margin: 0 }}>{title}</Title>
        {description && <Text type="secondary" style={{ fontSize: 13 }}>{description}</Text>}
      </div>
      <Space wrap>
        {extra}
        {onRefresh && <Button icon={<ReloadOutlined />} loading={refreshLoading} disabled={refreshLoading} onClick={onRefresh}>刷新</Button>}
      </Space>
    </div>
  );
}
