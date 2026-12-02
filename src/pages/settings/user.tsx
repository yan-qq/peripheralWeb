import React from "react";
import PageHeader from "@/components/PageHeader";
import CrudPage from "@/components/CrudPage";
import { OPTIONS } from "@/constants";
import { Card } from "antd";
import StatusTag from "@/components/StatusTag";

export default function UserSettings() {
  return (
    <div>
      <PageHeader
        title="用户管理"
        description="六类角色账号维护；登录名创建后不可修改，密码重置需管理员操作"
      />
      <CrudPage
        title="用户"
        api="/api/user"
        adminOnly
        fields={[
          {
            name: "username",
            label: "登录账号",
            required: true,
            disabledOnEdit: true,
          },
          {
            name: "password",
            label: "初始密码",
            type: "password",
            required: true,
            placeholder: "至少 6 位",
          },
          { name: "realname", label: "姓名", required: true },
          {
            name: "role",
            label: "角色",
            type: "select",
            options: OPTIONS.roles,
            required: true,
          },
          { name: "phone", label: "手机号" },
          {
            name: "status",
            label: "状态",
            type: "switch",
            initialValue: true,
          },
          { name: "remark", label: "备注", type: "textarea" },
        ]}
        columns={[
          { title: "登录账号", dataIndex: "username", align: 'center', width: 150 },
          { title: "姓名", dataIndex: "realname", align: 'center', width: 130 },
          {
            title: "角色",
            dataIndex: "role",
            width: 140,
            align: 'center',
            render: (v) => OPTIONS.roles.find((o) => o.value === v)?.label || v,
          },
          {
            title: "手机号",
            dataIndex: "phone",
            width: 150,
            align: 'center',
            render: (v) => v || "-",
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
        searchFields={["username", "realname", "role", "status"]}
      />
    </div>
  );
}
