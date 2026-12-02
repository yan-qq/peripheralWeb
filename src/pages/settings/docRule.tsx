import React from 'react';
import { Alert, Card, Table } from 'antd';
import PageHeader from '@/components/PageHeader';

const rules = [
  { prefix: 'CG', name: '收购单', example: 'CG20261119000123' },
  { prefix: 'ZJ', name: '质检单', example: 'ZJ20261119000123' },
  { prefix: 'WX', name: '维修单', example: 'WX20261119000123' },
  { prefix: 'ZZ', name: '组装单', example: 'ZZ20261119000123' },
  { prefix: 'CJ', name: '拆件单', example: 'CJ20261119000123' },
  { prefix: 'DB', name: '调拨单', example: 'DB20261119000123' },
  { prefix: 'PD', name: '盘点单', example: 'PD20261119000123' },
  { prefix: 'BF', name: '报废单', example: 'BF20261119000123' },
  { prefix: 'XS', name: '销售单', example: 'XS20261119000123' },
  { prefix: 'TH', name: '退货单', example: 'TH20261119000123' },
];

export default function DocRuleSettings() {
  return (
    <div>
      <PageHeader title="单据编号规则" description="单据号由前缀 + 日期 + 流水号组成，全局唯一，由服务端按规则生成" />
      <Alert type="info" showIcon style={{ marginBottom: 16 }} message="整机序列号规则：分类编码（为空时整机为 DEV、客制组装为 CK）+ 年月日 + 6 位随机串。" />
      <Card>
        <Table
          rowKey="prefix"
          pagination={false}
          dataSource={rules}
          columns={[
            { title: '前缀', dataIndex: 'prefix', align: 'center', width: 100 },
            { title: '单据类型', dataIndex: 'name', align: 'center', width: 160 },
            { title: '编号格式', align: 'center', width: 300, render: () => '前缀 + yyyyMMdd + 6位流水' },
            { title: '示例', align: 'center', width: 300, dataIndex: 'example' },
          ]}
        />
      </Card>
    </div>
  );
}
