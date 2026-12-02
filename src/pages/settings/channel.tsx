import React from "react";
import PageHeader from "@/components/PageHeader";
import CrudPage from "@/components/CrudPage";
import { OPTIONS } from "@/constants";
import StatusTag from "@/components/StatusTag";

export default function ChannelSettings() {
  return (
    <div>
      <PageHeader
        title="渠道管理"
        description="六类销售渠道与加价模板；同行批发可单独设置批发价策略"
      />
      <CrudPage
        title="渠道"
        api="/api/basic/channel"
        adminOnly
        fields={[
          {
            name: "code",
            label: "渠道编码",
            required: true,
            disabledOnEdit: true,
            placeholder: "如 xianyu",
          },
          { name: "name", label: "渠道名称", required: true },
          { name: "markup_percent", label: "加价百分比（%）", type: "number" },
          { name: "status", label: "状态", type: "switch", initialValue: true },
          { name: "remark", label: "备注", type: "textarea" },
        ]}
        columns={[
          { title: "编码", dataIndex: "code", align: 'center', width: 140 },
          { title: "渠道名称", dataIndex: "name", align: 'center', width: 160 },
          {
            title: "加价模板",
            dataIndex: "markup_percent",
            width: 130,
            align: 'center',
            render: (v) => `${Number(v || 0).toFixed(2)}%`,
          },
          {
            title: "状态",
            dataIndex: "status",
            width: 90,
            align: "center",
            render: (v) => <StatusTag value={v} type="enabledStatus" />,
          },
          { title: "备注", dataIndex: "remark", align: 'center', ellipsis: true },
        ]}
        searchFields={["code", "name", "status"]}
      />
    </div>
  );
}
