import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  AutoComplete,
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
  Statistic,
  Table,
  Typography,
} from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import { formatMoney, request } from "@/utils/request";
import { loadOptions, OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import dayjs from "dayjs";

const { Text } = Typography;

const round2 = (value: any) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

type SaleItem = {
  key: number;
  item_type: string;
  device_id?: string;
  product_id?: string;
  qty: number;
  unit_price: number;
  serial_no?: string;
  product_name?: string;
  cost?: number;
};

export default function SaleEdit() {
  const [form] = Form.useForm();
  const [customers, setCustomers] = useState<Option[]>([]);
  const [buyerKeyword, setBuyerKeyword] = useState("");
  const [channels, setChannels] = useState<Option[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [parts, setParts] = useState<any[]>([]);
  const [items, setItems] = useState<SaleItem[]>([
    { key: 0, item_type: "device", qty: 1, unit_price: 0 },
  ]);
  const [discount, setDiscount] = useState(0);
  const [shippingFee, setShippingFee] = useState(0);
  const [shippingBearer, setShippingBearer] = useState("seller");
  const [platformFee, setPlatformFee] = useState(0);
  const [loading, setLoading] = useState(false);
  const [reserveMode, setReserveMode] = useState(false);

  useEffect(() => {
    Promise.all([
      loadOptions.customer("buyer"),
      loadOptions.channel(),
      request<any>("/api/device/page", {
        pagination: { offset: 0, limit: 500 },
        conditions: {
          status: { op: "eq", values: ["saleable"] },
          lock_status: { op: "eq", values: [0] },
        },
      }).catch(() => ({ list: [] })),
      request<any>("/api/product/page", {
        pagination: { offset: 0, limit: 500 },
        conditions: { object_type: { op: "eq", values: ["part"] } },
      }).catch(() => ({ list: [] })),
    ]).then(([c, ch, d, p]) => {
      setCustomers(c);
      setChannels(ch);
      setDevices(d.list || []);
      setParts(p.list || []);
    });
  }, []);

  const buyerOptions = customers
    .filter((c) => !buyerKeyword || c.label.includes(buyerKeyword))
    .map((c) => ({ value: c.label }));

  const totals = useMemo(() => {
    const amount = round2(
      items.reduce(
        (sum, it) =>
          sum +
          Number(it.unit_price || 0) *
            (it.item_type === "device" ? 1 : Number(it.qty || 0)),
        0,
      ),
    );
    const cost = round2(
      items.reduce((sum, it) => sum + Number(it.cost || 0), 0),
    );
    const net = round2(amount - Number(discount || 0));
    const buyerShipping =
      shippingBearer === "buyer" ? Number(shippingFee || 0) : 0;
    const sellerShipping =
      shippingBearer === "seller" ? Number(shippingFee || 0) : 0;
    // 平台到账口径: 到账 = 买家实付 − 平台费；卖家承担运费不扣减，作为销售费用在报表扣
    const receivable = round2(net + buyerShipping - Number(platformFee || 0));
    const grossProfit = round2(amount - cost);
    const grossRate = amount > 0 ? round2((grossProfit / amount) * 100) : 0;
    const contributionProfit = round2(receivable - cost - sellerShipping);
    const contributionRate =
      receivable > 0 ? round2((contributionProfit / receivable) * 100) : 0;
    return {
      amount, cost, net, receivable, sellerShipping,
      grossProfit, grossRate, contributionProfit, contributionRate,
    };
  }, [items, discount, shippingFee, shippingBearer, platformFee]);

  const updateItem = (index: number, patch: Partial<SaleItem>) =>
    setItems(items.map((x, i) => (i === index ? { ...x, ...patch } : x)));

  const selectDevice = (index: number, id: string) => {
    const d = devices.find((x) => x.record_id === id);
    updateItem(index, {
      device_id: id,
      serial_no: d?.serial_no,
      product_name: d?.product_name,
      cost: Number(d?.cost || 0) + Number(d?.extra_cost || 0),
      item_type: "device",
      qty: 1,
    });
  };
  const selectPart = (index: number, id: string) => {
    const p = parts.find((x) => x.record_id === id);
    updateItem(index, {
      product_id: id,
      product_name: p?.name,
      cost: Number(p?.avg_cost || 0) * Number(items[index].qty || 1),
      item_type: "part",
    });
  };

  const submit = async (values: any) => {
    if (
      !items.length ||
      items.some(
        (it) =>
          !it.unit_price ||
          (it.item_type === "device" ? !it.device_id : !it.product_id),
      )
    ) {
      return message.warning("请完整填写商品明细的单价与商品");
    }
    if (totals.grossProfit < 0 || totals.contributionProfit < 0) {
      const ok = await new Promise<boolean>((resolve) => {
        Modal.confirm({
          title: "低于成本出货",
          content: `标准毛利 ${formatMoney(totals.grossProfit)}，订单贡献利润 ${formatMoney(totals.contributionProfit)}，低于成本出货需管理员授权并留痕。确认继续？`,
          okText: "授权并继续",
          cancelText: "取消",
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!ok) return;
    }
    setLoading(true);
    try {
      const res = await request<any>("/api/sale/create", {
        ...values,
        sale_time: values.sale_time
          ? values.sale_time.format("YYYY-MM-DDTHH:mm:ss+08:00")
          : undefined,
        customer_id:
          values.customer_name &&
          customers.find((c) => c.label === values.customer_name)?.value,
        discount_amount: round2(discount),
        received_amount: round2(
          values.received_amount || (reserveMode ? totals.receivable : 0),
        ),
        shipping_fee: round2(shippingFee),
        shipping_bearer: shippingBearer,
        platform_fee: round2(platformFee),
        items: items.map((it) => ({
          item_type: it.item_type,
          device_id: it.item_type === "device" ? it.device_id : undefined,
          product_id: it.item_type === "part" ? it.product_id : undefined,
          qty: it.item_type === "device" ? 1 : Number(it.qty || 1),
          unit_price: Number(it.unit_price),
        })),
      });
      message.success(`销售单 ${res.order_no} 已创建，整机序列号已锁定`);
      history.push(`/sales/detail/${res.record_id}`);
    } catch {
      /* 已提示 */
    } finally {
      setLoading(false);
    }
  };

  const itemColumns = [
    {
      title: "类型",
      width: 110,
      align: "center" as const,
      render: (_: any, __: any, i: number) => (
        <Select
          value={items[i].item_type}
          style={{ width: 100 }}
          options={[
            { label: "整机", value: "device" },
            { label: "配件", value: "part" },
          ]}
          onChange={(v) =>
            updateItem(i, {
              item_type: v,
              device_id: undefined,
              product_id: undefined,
              qty: 1,
              unit_price: 0,
              cost: 0,
            })
          }
        />
      ),
    },
    {
      title: "商品（整机按序列号 / 配件按 SKU）",
      width: 300,
      align: "center" as const,
      render: (_: any, __: any, i: number) =>
        items[i].item_type === "device" ? (
          <Select
            showSearch
            style={{ width: 280 }}
            placeholder="选择可售未锁定设备"
            value={items[i].device_id || undefined}
            options={devices.map((d) => ({
              label: `${d.serial_no} ${d.product_name || ""}`,
              value: d.record_id,
            }))}
            onChange={(v) => selectDevice(i, v)}
          />
        ) : (
          <Select
            showSearch
            style={{ width: 280 }}
            placeholder="选择配件 SKU"
            value={items[i].product_id || undefined}
            options={parts.map((p) => ({
              label: `${p.name} (${p.code})`,
              value: p.record_id,
            }))}
            onChange={(v) => selectPart(i, v)}
          />
        ),
    },
    {
      title: "成本",
      width: 110,
      align: "center" as const,
      render: (_: any, __: any, i: number) => (
        <Text type="secondary">{formatMoney(items[i].cost)}</Text>
      ),
    },
    {
      title: "数量",
      width: 90,
      align: "center" as const,
      render: (_: any, __: any, i: number) =>
        items[i].item_type === "device" ? (
          "1"
        ) : (
          <InputNumber
            min={1}
            value={items[i].qty}
            onChange={(v) =>
              updateItem(i, {
                qty: v || 1,
                cost:
                  Number(
                    parts.find((p) => p.record_id === items[i].product_id)
                      ?.avg_cost || 0,
                  ) * (v || 1),
              })
            }
          />
        ),
    },
    {
      title: "单价",
      width: 120,
      align: "center" as const,
      render: (_: any, __: any, i: number) => (
        <InputNumber
          min={0.01}
          precision={2}
          value={items[i].unit_price}
          onChange={(v) => updateItem(i, { unit_price: v || 0 })}
        />
      ),
    },
    {
      title: "金额",
      width: 110,
      align: "center" as const,
      render: (_: any, __: any, i: number) =>
        formatMoney(
          items[i].item_type === "device"
            ? items[i].unit_price
            : items[i].unit_price * items[i].qty,
        ),
    },
    {
      title: "毛利",
      width: 110,
      align: "center" as const,
      render: (_: any, __: any, i: number) => {
        const p =
          items[i].item_type === "device"
            ? items[i].unit_price
            : items[i].unit_price * items[i].qty;
        const profit = p - Number(items[i].cost || 0);
        return (
          <b style={{ color: profit < 0 ? "#ff4d4f" : "#52c41a" }}>
            {formatMoney(profit)}
          </b>
        );
      },
    },
    {
      title: "操作",
      width: 70,
      align: "center" as const,
      render: (_: any, __: any, i: number) => (
        <Button
          type="text"
          danger
          icon={<DeleteOutlined />}
          onClick={() => setItems(items.filter((_, idx) => idx !== i))}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="销售开单"
        description="选择买家与渠道，整机按序列号即刻锁定；实时计算标准毛利与订单贡献利润"
      />
      {reserveMode && (
        <Alert
          type="info"
          showIcon
          banner
          style={{ marginBottom: 16 }}
          message="预定锁单模式：先收款后发货，商品在预定期内保持锁定状态。"
        />
      )}
      <Form
        form={form}
        layout="vertical"
        onFinish={submit}
        initialValues={{
          sale_time: dayjs(),
          received_amount: 0,
          shipping_bearer: "seller",
          shipping_fee: 0,
          platform_fee: 0,
        }}
      >
        <Card title="单据信息" style={{ marginBottom: 16 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
              columnGap: 16,
            }}
          >
            <Form.Item
              name="customer_name"
              label="买家"
              rules={[{ required: true, message: "请输入或选择买家" }]}
            >
              <AutoComplete
                options={buyerOptions}
                onSearch={setBuyerKeyword}
                filterOption={false}
                allowClear
                placeholder="选择买家或临时录入"
              />
            </Form.Item>
            <Form.Item
              name="channel_id"
              label="销售渠道"
              rules={[{ required: true, message: "请选择渠道" }]}
            >
              <Select options={channels} placeholder="选择渠道" />
            </Form.Item>
            <Form.Item name="sale_time" label="销售时间">
              <DatePicker showTime style={{ width: "100%" }} />
            </Form.Item>
            <Form.Item name="operator_name" label="开单人">
              <Input placeholder="默认当前登录人" />
            </Form.Item>
            <Form.Item name="external_order_no" label="外部订单号">
              <Input placeholder="预留：电商平台订单号" />
            </Form.Item>
            <Form.Item name="discount_amount" label="优惠金额">
              <InputNumber
                min={0}
                precision={2}
                style={{ width: "100%" }}
                prefix="¥"
                onChange={(v) => setDiscount(Number(v || 0))}
              />
            </Form.Item>
            <Form.Item name="shipping_fee" label="销售运费">
              <InputNumber
                min={0}
                precision={2}
                style={{ width: "100%" }}
                prefix="¥"
                onChange={(v) => setShippingFee(Number(v || 0))}
              />
            </Form.Item>
            <Form.Item name="shipping_bearer" label="运费承担方">
              <Select
                style={{ width: "100%" }}
                options={OPTIONS.shippingBearer}
                value={shippingBearer}
                onChange={setShippingBearer}
              />
            </Form.Item>
            <Form.Item name="platform_fee" label="平台手续费">
              <InputNumber
                min={0}
                precision={2}
                style={{ width: "100%" }}
                prefix="¥"
                onChange={(v) => setPlatformFee(Number(v || 0))}
              />
            </Form.Item>
            <Form.Item
              name="received_amount"
              label="首付/预收款（平台代收填 0）"
            >
              <InputNumber
                min={0}
                precision={2}
                style={{ width: "100%" }}
                prefix="¥"
              />
            </Form.Item>
          </div>
          <Form.Item name="remark" label="售后备注">
            <Input.TextArea
              rows={2}
              placeholder="保修约定、退换条件与客户特殊要求"
            />
          </Form.Item>
        </Card>

        <Card
          title="商品明细"
          style={{ marginBottom: 16 }}
          extra={
            <Button
              type="dashed"
              icon={<PlusOutlined />}
              onClick={() =>
                setItems([
                  ...items,
                  {
                    key: Date.now(),
                    item_type: "device",
                    qty: 1,
                    unit_price: 0,
                  },
                ])
              }
            >
              添加商品
            </Button>
          }
        >
          <Table
            rowKey="key"
            columns={itemColumns as any}
            dataSource={items}
            pagination={false}
            size="small"
            scroll={{ x: "max-content" }}
          />
        </Card>

        <Card title="金额汇总">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
              gap: 12,
            }}
          >
            <Statistic
              title="商品总额"
              value={totals.amount}
              precision={2}
              prefix="¥"
            />
            <Statistic
              title="优惠"
              value={round2(discount)}
              precision={2}
              prefix="¥"
              valueStyle={{ color: "#ff4d4f" }}
            />
            <Statistic
              title="平台预计到账金额"
              value={totals.receivable}
              precision={2}
              prefix="¥"
            />
            {totals.sellerShipping > 0 && (
              <Statistic
                title="卖家运费（销售费用）"
                value={totals.sellerShipping}
                precision={2}
                prefix="¥"
                valueStyle={{ color: "#d46b08" }}
              />
            )}
            <Statistic
              title="成本合计"
              value={totals.cost}
              precision={2}
              prefix="¥"
              valueStyle={{ color: "#888" }}
            />
            <Statistic
              title="标准毛利"
              value={totals.grossProfit}
              precision={2}
              prefix="¥"
              valueStyle={{ color: totals.grossProfit < 0 ? "#ff4d4f" : "#52c41a" }}
            />
            <Statistic
              title="标准毛利率"
              value={totals.grossRate}
              precision={2}
              suffix="%"
              valueStyle={{ color: totals.grossProfit < 0 ? "#ff4d4f" : "#52c41a" }}
            />
            <Statistic
              title="订单贡献利润"
              value={totals.contributionProfit}
              precision={2}
              prefix="¥"
              valueStyle={{ color: totals.contributionProfit < 0 ? "#ff4d4f" : "#722ed1" }}
            />
            <Statistic
              title="订单贡献率"
              value={totals.contributionRate}
              precision={2}
              suffix="%"
              valueStyle={{ color: totals.contributionProfit < 0 ? "#ff4d4f" : "#722ed1" }}
            />
          </div>
          {(totals.grossProfit < 0 || totals.contributionProfit < 0) && (
            <Alert
              type="error"
              showIcon
              style={{ marginTop: 16 }}
              message="标准毛利或订单贡献利润为负，提交时需管理员授权并留痕。"
            />
          )}
        </Card>

        <Space style={{ marginTop: 16 }}>
          <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>
            创建销售单并锁单
          </Button>
          <Button
            className="pill-action-btn"
            onClick={() => {
              setReserveMode(true);
              form.submit();
            }}
          >
            创建预定单（先收款后发货）
          </Button>
          <Button onClick={() => history.back()}>返回</Button>
        </Space>
      </Form>
    </div>
  );
}
