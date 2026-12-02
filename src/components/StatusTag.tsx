import React from 'react';
import { Tag } from 'antd';
import { OPTIONS, statusColor, type Option } from '@/constants';

export default function StatusTag({
  value,
  type,
  options,
}: {
  value: any;
  type?: keyof typeof OPTIONS;
  options?: Option[];
}) {
  const list = options || (type ? OPTIONS[type] : undefined);
  const label = list?.find((o) => String(o.value) === String(value))?.label;
  if (value === undefined || value === null || value === '') return <Tag>-</Tag>;
  return <Tag color={statusColor[String(value)] || 'blue'}>{label || String(value)}</Tag>;
}
