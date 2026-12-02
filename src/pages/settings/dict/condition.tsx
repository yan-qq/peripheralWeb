import React from 'react';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';
import StatusTag from '@/components/StatusTag';

export default function ConditionDict() {
  return (
    <div>
      <PageHeader title="成色字典" description="六档成色可增可减；收购与质检环节均从此字典取值" />
      <CrudPage
        title="成色" api="/api/basic/dict" adminOnly
        fixedConditions={{ dict_type: { op: 'eq', values: ['condition'] } }}
        fields={[
          { name: 'dict_type', label: '字典类型', initialValue: 'condition', disabledOnEdit: true, required: true },
          { name: 'code', label: '编码', required: true, disabledOnEdit: true, placeholder: '如 99new' },
          { name: 'label', label: '显示名称', required: true, placeholder: '如 99新' },
          { name: 'sequence', label: '排序', type: 'number' },
          { name: 'status', label: '状态', type: 'switch', initialValue: true },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '编码', dataIndex: 'code', align: 'center', width: 140 },
          { title: '显示名称', dataIndex: 'label', align: 'center', width: 160 },
          { title: '字典类型', dataIndex: 'dict_type', align: 'center', width: 120, render: () => 'condition' },
          { title: '排序', dataIndex: 'sequence', align: 'center', width: 80, sorter: (a, b) => (a.sequence ?? 0) - (b.sequence ?? 0), defaultSortOrder: 'ascend' },
          { title: '状态', dataIndex: 'status', width: 90, align: 'center', render: (v) => <StatusTag value={v} type="enabledStatus" /> },
          { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
        ]}
        searchFields={['code', 'label']}
      />
    </div>
  );
}
