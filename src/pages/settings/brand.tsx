import React from 'react';
import PageHeader from '@/components/PageHeader';
import CrudPage from '@/components/CrudPage';

export default function BrandSettings() {
  return (
    <div>
      <PageHeader title="品牌库" description="维护键盘、外设与配件品牌，供商品档案选择" />
      <CrudPage
        title="品牌" api="/api/basic/brand" adminOnly
        fields={[
          { name: 'code', label: '品牌编码', required: true, disabledOnEdit: true },
          { name: 'name', label: '品牌名称', required: true },
          { name: 'remark', label: '备注', type: 'textarea' },
        ]}
        columns={[
          { title: '编码', dataIndex: 'code', align: 'center', width: 160 },
          { title: '品牌名称', dataIndex: 'name', align: 'center', width: 200 },
          { title: '备注', dataIndex: 'remark', align: 'center', ellipsis: true },
        ]}
        searchFields={['code', 'name']}
      />
    </div>
  );
}
