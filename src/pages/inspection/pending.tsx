import React, { useState } from "react";
import { Button, Input, Space, Tag } from "antd";
import { SearchOutlined, ScanOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import StatusTag from "@/components/StatusTag";
import { formatDate, formatMoney } from "@/utils/request";
import { OPTIONS } from "@/constants";
import type { ColumnsType } from "antd/es/table";

export default function InspectionPending() {
  const [scan, setScan] = useState("");
  const [version, setVersion] = useState(0);

  const columns: ColumnsType<any> = [
    {
      title: "序号",
      dataIndex: "index",
      width: 60,
      align: "center",
      render: (_, __, index) => index + 1,
    },
    {
      title: "序列号",
      dataIndex: "serial_no",
      width: 210,
      align: "center",
      render: (v: string) => <a>{v}</a>,
    },
    { title: "商品名称", dataIndex: "product_name", width: 180, align: "center", },
    {
      title: "对象类型",
      dataIndex: "object_type",
      width: 100,
      align: "center",
      render: (v) => OPTIONS.objectType.find((o) => o.value === v)?.label || v,
    },
    {
      title: "成色",
      dataIndex: "condition_grade",
      width: 90,
      align: "center",
      render: (v) => OPTIONS.condition.find((o) => o.value === v)?.label || "-",
    },
    {
      title: "故障标签",
      dataIndex: "faults",
      width: 200,
      align: "center",
      render: (v) => {
        try {
          return (JSON.parse(v || "[]") as string[]).map((f) => (
            <Tag key={f} color="orange" style={{ marginBottom: 2 }}>
              {OPTIONS.fault.find((o) => o.value === f)?.label || f}
            </Tag>
          ));
        } catch {
          return "-";
        }
      },
    },
    {
      title: "收购成本",
      dataIndex: "cost",
      width: 120,
      align: "center",
      render: formatMoney,
    },
    { title: "卖家", dataIndex: "seller_name", width: 130, align: "center", },
    {
      title: "收购时间",
      dataIndex: "purchase_time",
      width: 170,
      align: "center",
      render: formatDate,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      align: "center",
      fixed: 'right',
      render: (v) => <StatusTag value={v} type="deviceStatus" />,
    },
    {
      title: "操作",
      key: "op",
      width: 100,
      align: "center",
      fixed: "right",
      render: (_, r) => (
        <Button
          type="link"
          onClick={() => history.push(`/inspection/create/${r.serial_no}`)}
        >
          验机
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="待检队列"
        description="收购审核后的商品进入待检仓；扫码或输入序列号快速定位后验机"
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <div
        style={{
          marginBottom: 16,
          display: "flex",
          gap: 8,
          alignItems: "center",
        }}
      >
        <Input
          prefix={<ScanOutlined />}
          placeholder="扫描或输入序列号后回车定位"
          value={scan}
          onChange={(e) => setScan(e.target.value)}
          onPressEnter={() => {
            if (scan.trim()) {
              history.push(`/inspection/create/${scan.trim()}`);
            }
          }}
          style={{ maxWidth: 380 }}
          allowClear
        />
        <Button
          icon={<SearchOutlined />}
          onClick={() =>
            scan && history.push(`/inspection/create/${scan.trim()}`)
          }
        >
          定位
        </Button>
        <span style={{ color: "#999", fontSize: 12 }}>
          支持 USB / 蓝牙扫码枪，输入框已支持回车触发
        </span>
      </div>
      <SearchTable
        api="/api/device/page"
        columns={columns}
        title="待检商品"
        fixedConditions={{ status: { op: "eq", values: ["pending_qc"] } }}
        refreshKey={version}
      />
    </div>
  );
}
