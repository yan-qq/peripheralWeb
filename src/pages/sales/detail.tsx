import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  Descriptions,
  Empty,
  Input,
  InputNumber,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import { ArrowLeftOutlined, ScanOutlined } from "@ant-design/icons";
import { history, useParams } from "umi";
import PageHeader from "@/components/PageHeader";
import StatusTag from "@/components/StatusTag";
import { formatDate, formatMoney, newRequestId, request } from "@/utils/request";
import { OPTIONS } from "@/constants";
import type { ColumnsType } from "antd/es/table";

const { Text } = Typography;

export default function SaleDetail() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [scan, setScan] = useState("");
  const [settleAmount, setSettleAmount] = useState<number>();
  const [settleType, setSettleType] = useState("partial");
  const [prepayRefundOpen, setPrepayRefundOpen] = useState(false);
  const [prepayRefundAmount, setPrepayRefundAmount] = useState<number>();
  const [badDebtOpen, setBadDebtOpen] = useState(false);
  const [badDebtAmount, setBadDebtAmount] = useState<number>();
  const [badDebtRemark, setBadDebtRemark] = useState("");
  const [settleLogs, setSettleLogs] = useState<any[]>([]);
  const [refundLogs, setRefundLogs] = useState<any[]>([]);
  const [version, setVersion] = useState(0);
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("peripheral_user") || "{}");
    } catch {
      return {};
    }
  })();
  const isAdmin = user?.role === "admin";

  useEffect(() => {
    Promise.all([
      request<any>("/api/sale/one", { record_id: id }),
      request<any>("/api/sale/settle_log/page", {
        pagination: { offset: 0, limit: 100 },
        conditions: { sale_order_id: { op: "eq", values: [id] } },
      }).catch(() => ({ list: [] })),
      request<any>("/api/sale/return_settle_log/page", {
        pagination: { offset: 0, limit: 100 },
        conditions: { sale_order_id: { op: "eq", values: [id] } },
      }).catch(() => ({ list: [] })),
    ])
      .then(([detail, sLogs, rLogs]) => {
        setData(detail);
        setSettleLogs(sLogs.list || []);
        setRefundLogs(rLogs.list || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [id, version]);

  const doShip = async () => {
    if (data?.order?.ship_status !== "locked")
      return message.warning("仅已锁定订单可出库");
    try {
      await request("/api/sale/ship", { record_id: id });
      message.success("扫码出库核销成功");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doConfirmReceive = async () => {
    try {
      await request("/api/sale/confirm_receive", { record_id: id });
      message.success("已登记买家确认收货");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doSettle = async () => {
    const amount = Number(settleAmount || data?.order?.pending_amount || 0);
    const pending = Number(data?.order?.pending_amount || 0);
    if (amount <= 0) return message.warning("请输入到账金额");
    if (amount > pending) return message.warning("到账金额不能超过待回款金额");
    try {
      await request("/api/sale/settle", {
        record_id: id,
        amount,
        request_id: newRequestId(),
        settle_type: settleType,
      });
      message.success("到账已登记");
      setSettleAmount(undefined);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doPrepayRefund = async () => {
    const amount = Number(prepayRefundAmount || 0);
    const settled = Number(data?.order?.settled_amount || 0);
    if (amount <= 0) return message.warning("请输入退款金额");
    if (amount > settled) return message.warning("退款金额不能超过已收预收款");
    try {
      await request("/api/sale/prepay_refund", {
        record_id: id,
        amount,
        request_id: newRequestId(),
      });
      message.success("预收款退款已登记");
      setPrepayRefundOpen(false);
      setPrepayRefundAmount(undefined);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doBadDebtWriteoff = async () => {
    const amount = Number(badDebtAmount || 0);
    const pending = Number(data?.order?.pending_amount || 0);
    if (amount <= 0) return message.warning("请输入核销金额");
    if (amount > pending) return message.warning("核销金额不能超过待回款金额");
    try {
      await request("/api/sale/bad_debt_writeoff", {
        record_id: id,
        writeoff_amount: amount,
        request_id: newRequestId(),
        remark: badDebtRemark,
      });
      message.success("坏账核销已登记");
      setBadDebtOpen(false);
      setBadDebtAmount(undefined);
      setBadDebtRemark("");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doVoid = async () => {
    try {
      await request("/api/sale/void", { record_id: id });
      message.success("销售单已冲红");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const columns: ColumnsType<any> = [
    {
      title: "类型",
      dataIndex: "item_type",
      width: 90,
      render: (v) => (
        <Tag color={v === "part" ? "cyan" : "blue"}>
          {OPTIONS.objectType.find((o) => o.value === v)?.label || v}
        </Tag>
      ),
    },
    {
      title: "序列号 / SKU",
      dataIndex: "serial_no",
      width: 210,
      render: (v, r) => v || r.product_name || "-",
    },
    {
      title: "商品",
      dataIndex: "product_name",
      width: 170,
      render: (v, r) => v || <Text type="secondary">{r.serial_no}</Text>,
    },
    { title: "数量", dataIndex: "qty", width: 80, align: "right" },
    {
      title: "单价",
      dataIndex: "unit_price",
      width: 110,
      align: "right",
      render: formatMoney,
    },
    {
      title: "金额",
      dataIndex: "amount",
      width: 110,
      align: "right",
      render: formatMoney,
    },
    {
      title: "成本",
      dataIndex: "cost",
      width: 110,
      align: "right",
      render: (v) => <Text type="secondary">{formatMoney(v)}</Text>,
    },
    {
      title: "毛利",
      dataIndex: "profit",
      width: 110,
      align: "right",
      render: (v) => (
        <b style={{ color: Number(v) < 0 ? "#ff4d4f" : "#52c41a" }}>
          {formatMoney(v)}
        </b>
      ),
    },
  ];

  const order = data?.order;
  return (
    <div>
      <PageHeader
        title="销售单详情 / 出库"
        description={order ? `单据号 ${order.order_no}` : ""}
        extra={
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => history.push("/sales")}
          >
            返回列表
          </Button>
        }
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <Spin spinning={loading}>
        {!order ? (
          <Empty />
        ) : (
          <>
            <Card
              style={{ marginBottom: 16 }}
              title="单据信息"
              extra={
                <Space>
                  <StatusTag value={order.status} type="docStatus" />
                  <StatusTag value={order.ship_status} type="shipStatus" />
                  <StatusTag
                    value={order.payment_status}
                    type="paymentStatus"
                  />
                  <StatusTag value={order.refund_status} type="refundStatus" />
                </Space>
              }
            >
              <Descriptions
                column={{ xs: 1, sm: 2, lg: 3 }}
                bordered
                size="small"
              >
                <Descriptions.Item label="买家">
                  {order.customer_name}
                </Descriptions.Item>
                <Descriptions.Item label="渠道">
                  {order.channel_name}
                </Descriptions.Item>
                <Descriptions.Item label="销售时间">
                  {formatDate(order.sale_time)}
                </Descriptions.Item>
                <Descriptions.Item label="总额">
                  {formatMoney(order.total_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="优惠">
                  {formatMoney(order.discount_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="运费">
                  {formatMoney(order.shipping_fee)}（
                  {OPTIONS.shippingBearer.find(
                    (o) => o.value === (order.shipping_bearer || "seller"),
                  )?.label || "卖家承担"}
                  ）
                </Descriptions.Item>
                <Descriptions.Item label="平台费">
                  {formatMoney(order.platform_fee)}
                </Descriptions.Item>
                <Descriptions.Item label="平台到账">
                  {formatMoney(order.receivable_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="已到账">
                  <Text strong>{formatMoney(order.settled_amount)}</Text>
                </Descriptions.Item>
                <Descriptions.Item label="待回款">
                  {formatMoney(order.pending_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="已核销">
                  {formatMoney(order.writeoff_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="坏账状态">
                  {OPTIONS.writeoffStatus.find(
                    (o) => o.value === (order.writeoff_status || "none"),
                  )?.label || order.writeoff_status || "未核销"}
                </Descriptions.Item>
                <Descriptions.Item label="已退款">
                  {formatMoney(order.refunded_amount)}
                </Descriptions.Item>
                <Descriptions.Item label="确认收货时间">
                  {order.delivered_at ? formatDate(order.delivered_at) : "-"}
                </Descriptions.Item>
                <Descriptions.Item label="成本">
                  {formatMoney(order.total_cost)}
                </Descriptions.Item>
                <Descriptions.Item label="标准毛利">
                  <Text
                    strong
                    style={{
                      color:
                        Number(order.gross_profit) < 0 ? "#ff4d4f" : "#52c41a",
                    }}
                  >
                    {formatMoney(order.gross_profit)}
                  </Text>
                </Descriptions.Item>
                <Descriptions.Item label="标准毛利率">
                  {Number(order.gross_rate || 0).toFixed(2)}%
                </Descriptions.Item>
                <Descriptions.Item label="订单贡献利润">
                  <Text strong style={{ color: Number(order.order_contribution_profit) < 0 ? "#ff4d4f" : "#722ed1" }}>
                    {formatMoney(order.order_contribution_profit)}
                  </Text>
                </Descriptions.Item>
                <Descriptions.Item label="订单贡献率">
                  {Number(order.order_contribution_rate || 0).toFixed(2)}%
                </Descriptions.Item>
                <Descriptions.Item label="外部订单号">
                  {order.external_order_no || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="开单人">
                  {order.operator_name || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="售后备注" span={2}>
                  {order.remark || "-"}
                </Descriptions.Item>
              </Descriptions>
            </Card>
            <Card title="商品明细" style={{ marginBottom: 16 }}>
              <Table
                rowKey="record_id"
                columns={columns}
                dataSource={data.items || []}
                pagination={false}
                scroll={{ x: "max-content" }}
              />
            </Card>
            {order.ship_status === "locked" && (
              <Card title="锁定订单操作">
                <Space wrap>
                  <Input
                    prefix={<ScanOutlined />}
                    placeholder="扫描整机序列号后核对出库"
                    value={scan}
                    onChange={(e) => setScan(e.target.value)}
                    onPressEnter={doShip}
                    style={{ width: 280 }}
                    allowClear
                  />
                  <Button type="primary" onClick={doShip}>确认出库</Button>
                  {isAdmin && Number(order.settled_amount || 0) > 0 && (
                    <Button onClick={() => { setPrepayRefundAmount(Number(order.settled_amount)); setPrepayRefundOpen(true); }}>预收款退款</Button>
                  )}
                  {isAdmin && Number(order.settled_amount || 0) === 0 && (
                    <Popconfirm title="冲红将关闭该销售单，确认继续？" onConfirm={doVoid}>
                      <Button danger>冲红</Button>
                    </Popconfirm>
                  )}
                </Space>
                <div style={{ marginTop: 8 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    锁定单可退预收款；已收预收款退零后才允许冲红。尾款需先出库后登记。
                  </Text>
                </div>
              </Card>
            )}
            {(order.ship_status === "shipped" ||
              order.ship_status === "delivered") && (
              <Card title="收货与到账">
                <Space wrap>
                  {order.ship_status === "shipped" && (
                    <Button onClick={doConfirmReceive}>确认买家已收货</Button>
                  )}
                  <Select
                    style={{ width: 150 }}
                    value={settleType}
                    onChange={setSettleType}
                    options={OPTIONS.settleType}
                  />
                  <InputNumber
                    min={0.01}
                    max={Number(order.pending_amount || 0)}
                    precision={2}
                    prefix="¥"
                    placeholder="本次到账金额"
                    value={settleAmount}
                    onChange={(v) => setSettleAmount(v ?? undefined)}
                    style={{ width: 200 }}
                  />
                  <Button
                    type="primary"
                    onClick={doSettle}
                    disabled={order.payment_status === "settled" || Number(order.pending_amount || 0) <= 0}
                  >
                    登记到账
                  </Button>
                  {isAdmin && Number(order.pending_amount || 0) > 0 && (
                    <Button onClick={() => { setBadDebtAmount(Number(order.pending_amount)); setBadDebtOpen(true); }}>坏账核销</Button>
                  )}
                  <Button onClick={() => history.push("/sales/return")}>创建退货单</Button>
                </Space>
                <div style={{ marginTop: 8 }}>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    仅已出库/已收货单可回款；坏账核销由管理员登记，不计入回款流水。
                  </Text>
                </div>
              </Card>
            )}
            <Card title="销售回款流水" size="small" style={{ marginTop: 16 }}>
              <Table
                rowKey="record_id"
                size="small"
                pagination={false}
                dataSource={settleLogs}
                scroll={{ x: "max-content" }}
                columns={[
                  { title: "时间", dataIndex: "settled_time", width: 170, render: formatDate },
                  { title: "方向", dataIndex: "direction", width: 100, render: (v) => <Tag color={v === "inflow" ? "green" : "red"}>{v === "inflow" ? "回款" : "预收退款"}</Tag> },
                  { title: "类型", dataIndex: "settle_type", width: 120, render: (v) => OPTIONS.settleType.find((o) => o.value === v)?.label || v },
                  { title: "金额", dataIndex: "amount", width: 120, align: "right", render: formatMoney },
                  { title: "幂等号", dataIndex: "request_id", ellipsis: true },
                  { title: "操作人", dataIndex: "operator_name", width: 110 },
                  { title: "备注", dataIndex: "remark", ellipsis: true },
                ]}
              />
            </Card>
            <Card title="退货退款流水" size="small" style={{ marginTop: 16 }}>
              <Table
                rowKey="record_id"
                size="small"
                pagination={false}
                dataSource={refundLogs}
                scroll={{ x: "max-content" }}
                columns={[
                  { title: "时间", dataIndex: "settled_time", width: 170, render: formatDate },
                  { title: "金额", dataIndex: "amount", width: 120, align: "right", render: formatMoney },
                  { title: "幂等号", dataIndex: "request_id", ellipsis: true },
                  { title: "操作人", dataIndex: "operator_name", width: 110 },
                  { title: "备注", dataIndex: "remark", ellipsis: true },
                ]}
              />
            </Card>
          </>
        )}
      </Spin>
      <Modal
        title="预收款退款"
        open={prepayRefundOpen}
        onCancel={() => { setPrepayRefundOpen(false); setPrepayRefundAmount(undefined); }}
        onOk={doPrepayRefund}
        okText="确认退款"
        cancelText="取消"
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">本次退款金额（≤ 已收预收款 {formatMoney(order?.settled_amount || 0)}）</Text>
          <InputNumber min={0.01} max={Number(order?.settled_amount || 0)} precision={2} prefix="¥" style={{ width: '100%', marginTop: 8 }} value={prepayRefundAmount} onChange={(v) => setPrepayRefundAmount(v ?? undefined)} />
        </div>
      </Modal>
      <Modal
        title="坏账核销"
        open={badDebtOpen}
        onCancel={() => { setBadDebtOpen(false); setBadDebtAmount(undefined); setBadDebtRemark(""); }}
        onOk={doBadDebtWriteoff}
        okText="确认核销"
        cancelText="取消"
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">本次核销金额（≤ 待回款 {formatMoney(order?.pending_amount || 0)}）</Text>
          <InputNumber min={0.01} max={Number(order?.pending_amount || 0)} precision={2} prefix="¥" style={{ width: '100%', marginTop: 8 }} value={badDebtAmount} onChange={(v) => setBadDebtAmount(v ?? undefined)} />
          <Input.TextArea rows={2} style={{ marginTop: 12 }} placeholder="坏账原因" value={badDebtRemark} onChange={(e) => setBadDebtRemark(e.target.value)} />
        </div>
      </Modal>
    </div>
  );
}
