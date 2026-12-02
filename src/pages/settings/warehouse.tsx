import React from 'react';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';
import { OPTIONS } from '@/constants';

export default function WarehouseSettings() {
  return (
    <div>
      <PageHeader title="仓库管理" description="五类仓库：待检仓 / 可售仓 / 维修仓 / 配件仓 / 报废仓" />
      <CrudPage
        title="仓库" api="/api/basic/warehouse" adminOnly
        fields={[
          { name: 'code', label: '仓库编码', required: true, disabledOnEdit: true, placeholder: '如 W06' },
          { name: 'name', label: '仓库名称', required: true },
          { name: 'warehouse_type', label: '仓库类型', type: 'select', options: OPTIONS.warehouseType, required: true },
          { name: 'location', label: '库区位置' },
          { name: 'status', label: '状态', type: 'switch', initialValue: true },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '编码', dataIndex: 'code', width: 110 },
          { title: '仓库名称', dataIndex: 'name', width: 150 },
          { title: '仓库类型', dataIndex: 'warehouse_type', width: 130, render: (v) => OPTIONS.warehouseType.find((o) => o.value === v)?.label || v },
          { title: '位置', dataIndex: 'location', width: 150, render: (v) => v || '-' },
          { title: '状态', dataIndex: 'status', width: 90, render: (v) => v === 'enabled' ? '启用' : '停用' },
          { title: '备注', dataIndex: 'remark', ellipsis: true },
        ]}
        searchFields={['code', 'name', 'warehouse_type']}
      />
    </div>
  );
}
