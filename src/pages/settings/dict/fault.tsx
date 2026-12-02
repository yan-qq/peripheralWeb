import React from 'react';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';
import StatusTag from '@/components/StatusTag';

export default function FaultDict() {
  return (
    <div>
      <PageHeader title="故障标签字典" description="按键失灵、轴体连击、灯效异常等标签；用于按故障类型统计返修率" />
      <CrudPage
        title="故障标签" api="/api/basic/dict" adminOnly
        fixedConditions={{ dict_type: { op: 'eq', values: ['fault'] } }}
        fields={[
          { name: 'dict_type', label: '字典类型', initialValue: 'fault', disabledOnEdit: true, required: true },
          { name: 'code', label: '编码', required: true, disabledOnEdit: true, placeholder: '如 key_fail' },
          { name: 'label', label: '显示名称', required: true, placeholder: '如 按键失灵' },
          { name: 'sequence', label: '排序', type: 'number' },
          { name: 'status', label: '状态', type: 'switch', initialValue: true },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '编码', dataIndex: 'code', width: 150 },
          { title: '显示名称', dataIndex: 'label', width: 160 },
          { title: '字典类型', dataIndex: 'dict_type', width: 110, render: () => 'fault' },
          { title: '排序', dataIndex: 'sequence', width: 80, sorter: (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0), defaultSortOrder: 'ascend' },
          { title: '状态', dataIndex: 'status', width: 90, align: 'center', render: (v) => <StatusTag value={v} type="enabledStatus" /> },
          { title: '备注', dataIndex: 'remark', ellipsis: true },
        ]}
        searchFields={['code', 'label']}
      />
    </div>
  );
}
