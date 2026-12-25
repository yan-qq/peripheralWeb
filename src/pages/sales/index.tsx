import React, { useEffect, useState } from "react";
import {
  Button,
  DatePicker,
  InputNumber,
  message,
  Modal,
  Popconfirm,
  Select,
  Space,
  Typography,
} from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import StatusTag from "@/components/StatusTag";
import {
  formatDate,
  formatMoney,
  newRequestId,
  request,
} from "@/utils/request";
import { loadOptions, OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";

const { Text } = Typography;

export default function SalesList() {
  const [channels, setChannels] = useState<Option[]>([]);
  const [version, setVersion] = useState(0);
  const [settleId, setSettleId] = useState<string>();
  const [settleAmount, setSettleAmount] = useState<number>();
  const [settleType, setSettleType] = useState("partial");
  const [settleMax, setSettleMax] = useState<number>();
  useEffect(() => {
    loadOptions.channel().then(setChannels);
  }, []);

  const ship = async (id: string) => {
    try {
      await request("/api/sale/ship", { record_id: id });
      message.success("已扫码出库核销");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };
  const confirmReceive = async (id: string) => {
    try {
      await request("/api/sale/confirm_receive", { record_id: id });
      message.success("已登记买家确认收货");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };
  const openSettle = (record: any) => {
    setSettleId(record.record_id);
    setSettleAmount(Number(record.pending_amount || 0));
    setSettleMax(Number(record.pending_amount || 0));
    setSettleType("partial");
  };
  const doSettle = async () => {
    if (!settleId || !settleAmount || settleAmount <= 0)
      return message.warning("请输入本次到账金额");
    try {
      await request("/api/sale/settle", {
        record_id: settleId,
        amount: settleAmount,
        request_id: newRequestId(),
        settle_type: settleType,
      });
      message.success("到账已登记");
      setSettleId(undefined);
      setSettleAmount(undefined);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };
  const voidOrder = async (id: string) => {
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
      title: '序号',
      dataIndex: 'index',
      width: 60,
      align: 'center',
      fixed: 'left',
      render: (v, r, i) => i + 1,
    },
    {
      title: "销售单号",
      dataIndex: "order_no",
      width: 180,
      align: 'center',
      fixed: 'left',
      render: (v: string, r) => (
        <a onClick={() => history.push(`/sales/detail/${r.record_id}`)}>{v}</a>
      ),
    },
    { title: "买家", dataIndex: "customer_name", width: 140, align: 'center' },
    { title: "渠道", dataIndex: "channel_name", width: 120, align: 'center' },
    {
      title: "销售时间",
      dataIndex: "sale_time",
      width: 170,
      align: 'center',
      render: formatDate,
    },
    {
      title: "总额",
      dataIndex: "total_amount",
      width: 110,
      align: "center",
      render: formatMoney,
    },
    {
      title: "优惠",
      dataIndex: "discount_amount",
      width: 100,
      align: "center",
      render: formatMoney,
    },
    {
      title: "已到账",
      dataIndex: "settled_amount",
      width: 110,
      align: "center",
      render: formatMoney,
    },
    {
      title: "待回款",
      dataIndex: "pending_amount",
      width: 110,
      align: "center",
      render: formatMoney,
    },
    {
      title: "已核销",
      dataIndex: "writeoff_amount",
      width: 100,
      align: "center",
      render: formatMoney,
    },
    {
      title: "成本",
      dataIndex: "total_cost",
      width: 110,
      align: "center",
      render: (v) => <span style={{ color: "#888" }}>{formatMoney(v)}</span>,
    },
    {
      title: "标准毛利",
      dataIndex: "gross_profit",
      width: 110,
      align: "center",
      render: (v) => (
        <b style={{ color: Number(v) < 0 ? "#ff4d4f" : "#52c41a" }}>
          {formatMoney(v)}
        </b>
      ),
    },
    {
      title: "贡献利润",
      dataIndex: "order_contribution_profit",
      width: 110,
      align: "center",
      render: (v) => (
        <b style={{ color: Number(v) < 0 ? "#ff4d4f" : "#722ed1" }}>
          {formatMoney(v)}
        </b>
      ),
    },
    {
      title: "外部订单号",
      dataIndex: "external_order_no",
      width: 150,
      align: 'center',
      render: (v) => v || "-",
    },
    {
      title: "物流",
      dataIndex: "ship_status",
      width: 80,
      align: 'center',
      fixed: "right",
      render: (v) => <StatusTag value={v} type="shipStatus" />,
    },
    {
      title: "收款",
      dataIndex: "payment_status",
      width: 80,
      align: 'center',
      fixed: "right",
      render: (v) => <StatusTag value={v} type="paymentStatus" />,
    },
    {
      title: "退款",
      dataIndex: "refund_status",
      width: 80,
      align: 'center',
      fixed: "right",
      render: (v) => <StatusTag value={v} type="refundStatus" />,
    },
    {
      title: "操作",
      key: "op",
      width: 200,
      align: 'center',
      fixed: "right",
      render: (_, r) => (
        <Space size={0}>
          <Button
            type="link"
            size="small"
            onClick={() => history.push(`/sales/detail/${r.record_id}`)}
          >
            详情
          </Button>
          {r.ship_status === "locked" && (
            <Button type="link" size="small" onClick={() => ship(r.record_id)}>
              出库
            </Button>
          )}
          {r.ship_status === "shipped" && (
            <Button
              type="link"
              size="small"
              onClick={() => confirmReceive(r.record_id)}
            >
              确认收货
            </Button>
          )}
          {(r.ship_status === "shipped" || r.ship_status === "delivered") && (
            <Button
              type="link"
              size="small"
              onClick={() => history.push(`/sales/return`)}
            >
              退货
            </Button>
          )}
          {(r.ship_status === "shipped" || r.ship_status === "delivered") &&
            r.payment_status !== "settled" &&
            Number(r.pending_amount || 0) > 0 && (
              <Button type="link" size="small" onClick={() => openSettle(r)}>
                到账结算
              </Button>
            )}
          {r.ship_status === "locked" &&
            Number(r.settled_amount || 0) === 0 && (
              <Popconfirm
                title="冲红将关闭该销售单，确认继续？"
                onConfirm={() => voidOrder(r.record_id)}
              >
                <Button type="link" size="small" danger>
                  冲红
                </Button>
              </Popconfirm>
            )}
        </Space>
      ),
    },
  ];

  const fields: any[] = [
    { name: "order_no", label: "销售单号" },
    { name: "customer_name", label: "买家" },
    { name: "channel_id", label: "渠道", type: "select", options: channels },
    {
      name: "ship_status",
      label: "物流状态",
      type: "select",
      options: OPTIONS.shipStatus,
    },
    {
      name: "payment_status",
      label: "收款状态",
      type: "select",
      options: OPTIONS.paymentStatus,
    },
    {
      name: "refund_status",
      label: "退款状态",
      type: "select",
      options: OPTIONS.refundStatus,
    },
    {
      name: "sale_time",
      label: "销售时间",
      type: "dateRange",
      render: () => <DatePicker.RangePicker style={{ width: 240 }} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="销售单列表"
        description="按渠道、买家与日期检索；开单即锁单，付款后扫码出库，杜绝多渠道重复售出"
        extra={
          <Button
            className="pill-create-btn"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => history.push("/sales/create")}
          >
            销售开单
          </Button>
        }
        onRefresh={() => setVersion((v) => v + 1)}
      />
      <SearchTable
        api="/api/sale/page"
        columns={columns}
        fields={fields}
        title="销售单据"
        refreshKey={version}
      />
      <Modal
        title="登记销售到账"
        open={!!settleId}
        onCancel={() => {
          setSettleId(undefined);
          setSettleAmount(undefined);
          setSettleMax(undefined);
        }}
        onOk={doSettle}
        okText="确认到账"
        cancelText="取消"
        destroyOnClose
      >
        <div style={{ marginTop: 16 }}>
          <Text type="secondary">回款类型</Text>
          <Select
            style={{ width: "100%", marginTop: 8 }}
            value={settleType}
            onChange={setSettleType}
            options={OPTIONS.settleType}
          />
          <Text type="secondary" style={{ display: "block", marginTop: 12 }}>
            本次到账金额（≤ 待回款 {formatMoney(settleMax || 0)}）
          </Text>
          <InputNumber
            min={0.01}
            max={settleMax}
            precision={2}
            prefix="¥"
            style={{ width: "100%", marginTop: 8 }}
            value={settleAmount}
            onChange={(v) => setSettleAmount(v ?? undefined)}
          />
        </div>
      </Modal>
    </div>
  );
}
