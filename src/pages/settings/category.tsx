import React from "react";
import PageHeader from "@/components/PageHeader";
import CrudPage from "@/components/CrudPage";
import { OPTIONS } from "@/constants";
import StatusTag from "@/components/StatusTag";

export default function CategorySettings() {
  return (
    <div>
      <PageHeader
        title="商品分类"
        description="三类对象分类维护；分类编码同时作为整机序列号前缀，停用后不可新建商品"
      />
      <CrudPage
        title="分类"
        api="/api/basic/category"
        adminOnly
        fields={[
          {
            name: "code",
            label: "分类编码（序列号前缀）",
            required: true,
            disabledOnEdit: true,
            placeholder: "如 KB / MS / AX",
          },
          { name: "name", label: "分类名称", required: true },
          {
            name: "object_type",
            label: "对象类型",
            type: "select",
            options: OPTIONS.objectType,
            required: true,
          },
          { name: "sequence", label: "排序", type: "number" },
          { name: "status", label: "状态", type: "switch", initialValue: true },
          { name: "remark", label: "备注", type: "textarea" },
        ]}
        columns={[
          { title: "编码", dataIndex: "code", align: "center", width: 120 },
          { title: "分类名称", dataIndex: "name", align: "center", width: 180 },
          {
            title: "对象类型",
            dataIndex: "object_type",
            width: 120,
            align: "center",
            render: (v) =>
              OPTIONS.objectType.find((o) => o.value === v)?.label || v,
          },
          { title: "排序", dataIndex: "sequence", align: "center", width: 80 },
          {
            title: "状态",
            dataIndex: "status",
            width: 90,
            align: "center",
            render: (v) => <StatusTag value={v} type="enabledStatus" />,
          },
          {
            title: "备注",
            dataIndex: "remark",
            align: "center",
            ellipsis: true,
          },
        ]}
        searchFields={["code", "name", "object_type"]}
      />
    </div>
  );
}
