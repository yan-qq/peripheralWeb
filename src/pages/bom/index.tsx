import React from "react";
import { Button, Space } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import StatusTag from "@/components/StatusTag";
import { formatMoney } from "@/utils/request";
import { OPTIONS } from "@/constants";
import type { ColumnsType } from "antd/es/table";

export default function BomList() {
  const columns: ColumnsType<any> = [
    {
      title: '序号',
      dataIndex: 'index',
      width: 60,
      align: 'center',
      render: (_, __, index) => index + 1,
    },
    { title: "配方编码", dataIndex: "bom_code", width: 160, align: 'center', },
    {
      title: "配方名称",
      dataIndex: "name",
      width: 200,
      align: 'center',
      render: (v: string, r) => (
        <a onClick={() => history.push(`/bom/edit/${r.record_id}`)}>{v}</a>
      ),
    },
    {
      title: "版本",
      dataIndex: "version",
      width: 90,
      align: 'center',
    },
    { title: "产出成品", dataIndex: "output_product_name", width: 200, align: 'center', },
    {
      title: "标准人工费",
      dataIndex: "labor_cost",
      width: 120,
      align: "center",
      render: formatMoney,
    },
    { title: "兼容说明", dataIndex: "compat_desc", ellipsis: true, align: 'center', },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      align: 'center',
      fixed: 'right',
      render: (v) => <StatusTag value={v} type="enabledStatus" />,
    },
    {
      title: "操作",
      key: "op",
      width: 100,
      align: 'center',
      fixed: "right",
      render: (_, r) => (
        <Button
          type="link"
          onClick={() => history.push(`/bom/edit/${r.record_id}`)}
        >
          编辑
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="BOM 配方列表"
        description="按配列绑定物料清单；同一物料禁止重复，已被组装单引用的配方禁止修改与删除，需新建版本"
        extra={
          <Button
            className="pill-create-btn"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => history.push("/bom/edit/new")}
          >
            新建配方
          </Button>
        }
      />
      <SearchTable
        api="/api/bom/page"
        columns={columns}
        title="BOM 配方"
        fields={[
          { name: "bom_code", label: "配方编码" },
          { name: "name", label: "配方名称" },
          {
            name: "status",
            label: "状态",
            type: "select",
            options: OPTIONS.enabledStatus,
          },
        ]}
      />
    </div>
  );
}
