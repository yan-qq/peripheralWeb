import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import { formatDate, request } from "@/utils/request";
import { loadOptions } from "@/constants";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";

const { Text } = Typography;

export default function StocktakePage() {
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [devices, setDevices] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [items, setItems] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [version, setVersion] = useState(0);

  React.useEffect(() => {
    Promise.all([
      loadOptions.warehouse(),
      loadOptions.device(),
      loadOptions.product(),
    ]).then(([w, d, p]) => {
      setWarehouses(w);
      setDevices(d);
      setProducts(p);
    });
  }, []);

  const submit = async (values: any) => {
    if (!items.length) return message.warning("请至少添加一项盘点明细");
    try {
      await request("/api/stock/stocktake/create", {
        ...values,
        stocktake_time: values.stocktake_time
          ? values.stocktake_time.format("YYYY-MM-DDTHH:mm:ss+08:00")
          : undefined,
        items,
      });
      message.success("盘点单已创建，待管理员审核后调整账面库存");
      setOpen(false);
      form.resetFields();
      setItems([]);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const audit = async (recordId: string) => {
    try {
      await request("/api/stock/stocktake/audit", { record_id: recordId });
      message.success("盘点单已审核，库存已调整");
      setVersion((v) => v + 1);
      setDetail(null);
    } catch {
      /* 已提示 */
    }
  };

  const openDetail = async (recordId: string) => {
    const data = await request<any>("/api/stock/stocktake/one", {
      record_id: recordId,
    });
    setDetail(data);
  };

  const columns: ColumnsType<any> = [
    {
      title: "盘点单号",
      dataIndex: "order_no",
      width: 180,
      render: (v: string, r) => (
        <a onClick={() => openDetail(r.record_id)}>{v}</a>
      ),
    },
    { title: "盘点仓库", dataIndex: "warehouse_name", width: 130 },
    { title: "经手人", dataIndex: "keeper_name", width: 110 },
    {
      title: "盘点时间",
      dataIndex: "stocktake_time",
      width: 170,
      render: formatDate,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      render: (v) => (
        <Tag color={v === "audited" ? "green" : "orange"}>
          {v === "audited" ? "已审核" : "待审核"}
        </Tag>
      ),
    },
    {
      title: "操作",
      key: "op",
      width: 100,
      render: (_, r) => (
        <Space>
          <Button
            type="link"
            size="small"
            onClick={() => openDetail(r.record_id)}
          >
            明细
          </Button>
          {r.status === "pending" && (
            <Button type="link" size="small" onClick={() => audit(r.record_id)}>
              审核
            </Button>
          )}
        </Space>
      ),
    },
  ];

  const detailColumns: ColumnsType<any> = [
    {
      title: "类型",
      dataIndex: "target_type",
      width: 90,
      render: (v) => (v === "part" ? "配件" : "整机"),
    },
    {
      title: "序列号/SKU",
      dataIndex: "serial_no",
      width: 190,
      render: (v, r) => v || r.product_name,
    },
    { title: "账面数量", dataIndex: "book_qty", width: 100, align: "right" },
    { title: "实盘数量", dataIndex: "actual_qty", width: 100, align: "right" },
    {
      title: "差异",
      dataIndex: "diff_qty",
      width: 90,
      align: "right",
      render: (v) => (
        <Text
          type={
            Number(v) > 0 ? "success" : Number(v) < 0 ? "danger" : undefined
          }
        >
          {v}
        </Text>
      ),
    },
    { title: "原因", dataIndex: "reason", ellipsis: true },
  ];

  return (
    <div>
      <PageHeader
        title="盘点单"
        description="按仓位生成盘点单，录入盘盈盘亏及原因；审核后调整账面库存"
        extra={
          <Button
            className="pill-create-btn"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              setItems([]);
              setOpen(true);
            }}
          >
            新建盘点
          </Button>
        }
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="配件账面数量须与系统可用数量一致才能审核通过；整机差异仅记录不调账。"
      />
      <SearchTable
        api="/api/stock/stocktake/page"
        columns={columns}
        title="盘点记录"
        refreshKey={version}
        exportable={false}
        fields={[
          { name: "order_no", label: "盘点单号" },
          {
            name: "status",
            label: "状态",
            type: "select",
            options: [
              { label: "待审核", value: "pending" },
              { label: "已审核", value: "audited" },
            ],
          },
        ]}
      />

      <Modal
        title="新建盘点单"
        open={open}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        width={860}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={submit}
          initialValues={{ stocktake_time: dayjs() }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              columnGap: 16,
            }}
          >
            <Form.Item
              name="warehouse_id"
              label="盘点仓库"
              rules={[{ required: true }]}
            >
              <Select options={warehouses} />
            </Form.Item>
            <Form.Item name="stocktake_time" label="盘点时间">
              <DatePicker showTime style={{ width: "100%" }} />
            </Form.Item>
          </div>
          <Card size="small" title="盘点明细">
            {items.map((it, i) => (
              <Space
                key={i}
                style={{ display: "flex", marginBottom: 8, flexWrap: "wrap" }}
              >
                <Select
                  style={{ width: 100 }}
                  value={it.target_type}
                  onChange={(v) =>
                    setItems(
                      items.map((x, idx) =>
                        idx === i ? { ...x, target_type: v } : x,
                      ),
                    )
                  }
                  options={[
                    { label: "配件", value: "part" },
                    { label: "整机", value: "device" },
                  ]}
                />
                <Select
                  showSearch
                  style={{ width: 200 }}
                  options={it.target_type === "device" ? devices : products}
                  value={
                    it.target_type === "device" ? it.device_id : it.product_id
                  }
                  placeholder="选择对象"
                  onChange={(v) =>
                    setItems(
                      items.map((x, idx) =>
                        idx === i
                          ? {
                              ...x,
                              [it.target_type === "device"
                                ? "device_id"
                                : "product_id"]: v,
                            }
                          : x,
                      ),
                    )
                  }
                />
                <InputNumber
                  placeholder="账面数量"
                  min={0}
                  value={it.book_qty}
                  onChange={(v) =>
                    setItems(
                      items.map((x, idx) =>
                        idx === i ? { ...x, book_qty: v } : x,
                      ),
                    )
                  }
                />
                <InputNumber
                  placeholder="实盘数量"
                  min={0}
                  value={it.actual_qty}
                  onChange={(v) =>
                    setItems(
                      items.map((x, idx) =>
                        idx === i ? { ...x, actual_qty: v } : x,
                      ),
                    )
                  }
                />
                <Input
                  placeholder="差异原因"
                  style={{ width: 160 }}
                  value={it.reason}
                  onChange={(e) =>
                    setItems(
                      items.map((x, idx) =>
                        idx === i ? { ...x, reason: e.target.value } : x,
                      ),
                    )
                  }
                />
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => setItems(items.filter((_, idx) => idx !== i))}
                />
              </Space>
            ))}
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() =>
                setItems([
                  ...items,
                  { target_type: "part", book_qty: 0, actual_qty: 0 },
                ])
              }
            >
              添加明细
            </Button>
          </Card>
          <Form.Item name="remark" label="备注" style={{ marginTop: 16 }}>
            <Input.TextArea rows={2} />
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={detail?.order ? `盘点单 ${detail.order.order_no}` : "盘点明细"}
        open={!!detail}
        onCancel={() => setDetail(null)}
        footer={
          detail?.order?.status === "pending" ? (
            <Button
              type="primary"
              onClick={() => audit(detail.order.record_id)}
            >
              审核通过
            </Button>
          ) : null
        }
        width={760}
      >
        <Table
          rowKey="record_id"
          columns={detailColumns}
          dataSource={detail?.items || []}
          pagination={false}
          size="small"
        />
      </Modal>
    </div>
  );
}
