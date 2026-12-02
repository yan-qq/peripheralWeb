import React, { useState } from "react";
import { Button, Card, Col, Row, Select, Space, Statistic, Tag, message } from "antd";
import {
  FileTextOutlined,
  PrinterOutlined,
  DownloadOutlined,
} from "@ant-design/icons";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import StatusTag from "@/components/StatusTag";
import { formatDate, formatMoney } from "@/utils/request";
import { OPTIONS } from "@/constants";

const docApis: Record<
  string,
  {
    api: string;
    name: string;
    noField: string;
    amountField?: string;
    timeField: string;
  }
> = {
  purchase: {
    api: "/api/purchase/page",
    name: "收购单",
    noField: "order_no",
    amountField: "total_amount",
    timeField: "purchase_time",
  },
  qc: {
    api: "/api/qc/page",
    name: "质检单",
    noField: "order_no",
    timeField: "qc_time",
  },
  repair: {
    api: "/api/repair/page",
    name: "维修单",
    noField: "order_no",
    amountField: "material_cost",
    timeField: "created_at",
  },
  assemble: {
    api: "/api/assemble/page",
    name: "组装单",
    noField: "order_no",
    amountField: "material_cost",
    timeField: "assemble_time",
  },
  disassembly: {
    api: "/api/disassembly/page",
    name: "拆件单",
    noField: "order_no",
    amountField: "loss_amount",
    timeField: "disasm_time",
  },
  transfer: {
    api: "/api/stock/transfer/page",
    name: "调拨单",
    noField: "order_no",
    timeField: "transfer_time",
  },
  stocktake: {
    api: "/api/stock/stocktake/page",
    name: "盘点单",
    noField: "order_no",
    timeField: "stocktake_time",
  },
  scrap: {
    api: "/api/stock/scrap/page",
    name: "报废单",
    noField: "order_no",
    amountField: "loss_amount",
    timeField: "scrap_time",
  },
  sale: {
    api: "/api/sale/page",
    name: "销售单",
    noField: "order_no",
    amountField: "total_amount",
    timeField: "sale_time",
  },
  return: {
    api: "/api/sale/return/page",
    name: "退货单",
    noField: "order_no",
    amountField: "refund_amount",
    timeField: "return_time",
  },
};

export default function DocsCenter() {
  const [type, setType] = useState("purchase");
  const current = docApis[type];

  const columns: any[] = [
    {
      title: '序号',
      dataIndex: 'index',
      align: 'center',
      width: 60,
      render: (_: any, __: any, index: any) => index + 1,
    },
    {
      title: "单据号",
      dataIndex: current.noField,
      width: 190,
      align: 'center',
      render: (v: string) => (
        <Space>
          <FileTextOutlined />
          <TextLink value={v} />
        </Space>
      ),
    },
    {
      title: "单据类型",
      width: 120,
      align: 'center',
      render: () => <Tag color="blue">{current.name}</Tag>,
    },
    {
      title: "序列号",
      dataIndex: "serial_no",
      width: 200,
      align: 'center',
      render: (v: string) => v || "-",
    },
    {
      title: "关联对象",
      dataIndex: "customer_name",
      width: 150,
      align: 'center',
      render: (v: string, r: any) =>
        v ||
        r.seller_name ||
        r.product_name ||
        r.bom_code ||
        r.warehouse_name ||
        "-",
    },
    ...(current.amountField
      ? [
          {
            title: "金额",
            dataIndex: current.amountField,
            width: 130,
            align: "center",
            render: formatMoney,
          },
        ]
      : []),
    {
      title: "单据时间",
      dataIndex: current.timeField,
      width: 180,
      align: 'center',
      render: formatDate,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      align: 'center',
      render: (v: string) => <StatusTag value={v} type="docStatus" />,
    },
    {
      title: "操作",
      width: 170,
      fixed: "right",
      align: 'center',
      render: () => (
        <Space size={0}>
          <Button type="link" size="small">
            预览
          </Button>
          <Button type="link" size="small" icon={<PrinterOutlined />}>
            打印
          </Button>
          <Button type="link" size="small" icon={<DownloadOutlined />}>
            PDF
          </Button>
        </Space>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="单据中心"
        description="11 类业务单据统一检索、预览、打印与导出；已审核单据需通过冲红单更正"
      />
      <Row gutter={16} style={{ marginBottom: 16 }}>
        {[
          {
            title: "单据类型",
            value: Object.keys(docApis).length,
            suffix: "类",
          },
          { title: "当前检索类型", value: 1, suffix: current.name },
        ].map((s) => (
          <Col span={12} key={s.title}>
            <Card>
              <Statistic title={s.title} value={s.value} suffix={s.suffix} />
            </Card>
          </Col>
        ))}
      </Row>
      <div style={{ marginBottom: 16 }}>
        <Select
          value={type}
          onChange={(v) => setType(v)}
          style={{ width: 200 }}
          options={OPTIONS.docTypes.map((o) => ({
            label: o.label,
            value: o.value,
          }))}
        />
      </div>
      <SearchTable
        api={current.api}
        columns={columns}
        title={`${current.name}检索`}
        fields={[
          { name: current.noField, label: "单据号" },
          { name: "serial_no", label: "序列号" },
        ]}
      />
    </div>
  );
}

function TextLink({ value }: { value: string }) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(String(value ?? ""));
      message.success("已复制");
    } catch {
      message.error("复制失败，请手动复制");
    }
  };
  return (
    <a onClick={handleCopy} title="点击复制">
      {value}
    </a>
  );
}
