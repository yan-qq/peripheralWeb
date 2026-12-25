import React, { useEffect, useState } from "react";
import { Button, DatePicker, Form, message, Modal, Popconfirm, Select, Space, Tooltip, Typography } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable, { type SearchField } from "@/components/SearchTable";
import StatusTag from "@/components/StatusTag";
import { formatDate, formatMoney, request } from "@/utils/request";
import { loadOptions, OPTIONS } from "@/constants";
import { useOptions } from "@/hooks/useOptions";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";

const { Text } = Typography;

export default function PurchaseList() {
  const [sellers, setSellers] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [version, setVersion] = useState(0);
  const { options: sourceTypes } = useOptions("sourceType");
  const [arriveForm] = Form.useForm();
  const [arriveOpen, setArriveOpen] = useState(false);
  const [arriveLoading, setArriveLoading] = useState(false);
  const [arriveOrder, setArriveOrder] = useState<any>(null);
  const [arriveItems, setArriveItems] = useState<any[]>([]);

  useEffect(() => {
    loadOptions.customer("seller").then(setSellers);
    loadOptions.brand().then(setBrands);
    loadOptions.category().then(setCategories);
  }, []);

  const action = async (id: string, op: string, msg: string) => {
    try {
      await request(`/api/purchase/${op}`, { record_id: id });
      message.success(msg);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const doDelete = async (id: string) => {
    try {
      await request("/api/purchase/delete", { record_id: id, hard: false });
      message.success("收购单已删除");
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    }
  };

  const openArrive = async (record: any) => {
    setArriveOrder(record);
    setArriveItems([]);
    arriveForm.resetFields();
    arriveForm.setFieldsValue({ arrived_time: dayjs() });
    setArriveOpen(true);
    try {
      const data = await request<any>("/api/purchase/one", { record_id: record.record_id });
      setArriveItems(data?.items || []);
    } catch {
      /* 已提示 */
    }
  };

  const doArrive = async (values: any) => {
    if (!arriveOrder) return;
    setArriveLoading(true);
    try {
      const selected = new Set<string>(values.item_ids || []);
      if (arriveOrder.status === "draft") {
        await request("/api/purchase/update", {
          record_id: arriveOrder.record_id,
          seller_name: arriveOrder.seller_name,
          seller_id: arriveOrder.seller_id,
          source_type: arriveOrder.source_type,
          purchase_time: arriveOrder.purchase_time,
          fee_amount: arriveOrder.fee_amount,
          fee_desc: arriveOrder.fee_desc,
          apportion_type: arriveOrder.apportion_type,
          remark: arriveOrder.remark,
          items: (arriveItems || []).map((it: any) => ({
            item_type: it.item_type,
            category_code: it.category_code,
            product_name: it.product_name,
            goods_name: it.goods_name,
            brand_name: it.brand_name,
            model: it.model,
            spec: it.spec,
            attributes: it.attributes,
            condition_grade: it.condition_grade,
            flaw_desc: it.flaw_desc,
            faults: typeof it.faults === "string" ? it.faults : JSON.stringify(it.faults || []),
            photos: typeof it.photos === "string" ? it.photos : JSON.stringify(it.photos || []),
            price: it.price,
            qty: it.qty,
            arrival_status: selected.has(it.record_id) ? "arrived" : it.arrival_status || "unarrived",
            remark: it.remark,
          })),
        });
      } else {
        const itemIds = Array.from(selected);
        await request("/api/purchase/arrive", {
          record_id: arriveOrder.record_id,
          item_ids: itemIds,
          arrived_time: values.arrived_time ? values.arrived_time.format("YYYY-MM-DDTHH:mm:ss+08:00") : undefined,
        });
        message.success(itemIds.length ? "到货已登记" : "已重新汇总单据到货状态");
        setArriveOpen(false);
        setVersion((v) => v + 1);
        return;
      }
      message.success("到货已登记");
      setArriveOpen(false);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    } finally {
      setArriveLoading(false);
    }
  };

  const columns: ColumnsType<any> = [
    { 
      title: "序号",
      dataIndex: "index",
      width: 60,
      align: "center",
      render: (v, r, i) => i + 1,
    },
    {
      title: "单据号",
      dataIndex: "order_no",
      width: 180,
      align: "center",
      render: (v: string, r) => (
        <a onClick={() => history.push(`/purchase/detail/${r.record_id}`)}>
          {v}
        </a>
      ),
    },
    {
      title: "商品名称",
      dataIndex: "product_names",
      width: 220,
      align: "center",
      render: (v: string, r) => {
        if (!v) return <Text type="secondary">-</Text>;
        return r.trace_serial_no ? (
          <Tooltip title={`追溯：${r.trace_serial_no}`}>
            <a onClick={() => history.push(`/trace/${r.trace_serial_no}`)}>{v}</a>
          </Tooltip>
        ) : (
          <Text type="secondary">{v}</Text>
        );
      },
    },
    { title: "卖家", dataIndex: "seller_name", width: 140, align: "center" },
    {
      title: "来源",
      dataIndex: "source_type",
      width: 110,
      align: "center",
      render: (v) => sourceTypes.find((o) => o.value === v)?.label || v,
    },
    {
      title: "收购员",
      dataIndex: "purchaser_name",
      width: 110,
      align: "center",
    },
    {
      title: "收购时间",
      dataIndex: "purchase_time",
      width: 170,
      align: "center",
      render: formatDate,
    },
    {
      title: "商品金额",
      dataIndex: "items_amount",
      width: 120,
      align: "center",
      render: formatMoney,
    },
    {
      title: "附加费用",
      dataIndex: "fee_amount",
      width: 110,
      align: "center",
      render: formatMoney,
    },
    {
      title: "单据金额",
      dataIndex: "total_amount",
      width: 120,
      align: "center",
      render: (v) => <b>{formatMoney(v)}</b>,
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      align: "center",
      render: (v) => <StatusTag value={v} type="docStatus" />,
    },
    {
      title: "到货状态",
      dataIndex: "arrival_status",
      width: 110,
      align: "center",
      render: (v) => <StatusTag value={v} type="purchaseArrivalStatus" />,
    },
    {
      title: "到货时间",
      dataIndex: "arrived_at",
      width: 160,
      align: "center",
      render: (v) => formatDate(v),
    },
    { title: "备注", dataIndex: "remark", align: "center", ellipsis: true },
    {
      title: "操作",
      key: "action",
      width: 300,
      align: "center",
      fixed: "right",
      render: (_, r) => (
        <Space size={0}>
          <Button
            type="link"
            size="small"
            onClick={() => history.push(`/purchase/detail/${r.record_id}`)}
          >
            详情
          </Button>
          {(r.status === "draft" || r.status === "pending") && (
            <Button
              type="link"
              size="small"
              onClick={() => history.push(`/purchase/edit/${r.record_id}`)}
            >
              编辑
            </Button>
          )}
          {r.status === "draft" && (
            <Tooltip title={r.arrival_status !== "arrived" ? "存在未到货明细，请先到货登记后再提交审核" : undefined}>
              <span>
                <Button
                  type="link"
                  size="small"
                  disabled={r.arrival_status !== "arrived"}
                  onClick={() => action(r.record_id, "submit", "已提交审核")}
                >
                  提交
                </Button>
              </span>
            </Tooltip>
          )}
          {r.status === "pending" && (
            <Button
              type="link"
              size="small"
              onClick={() =>
                action(r.record_id, "audit", "审核通过，商品已入待检仓")
              }
            >
              审核
            </Button>
          )}
          {r.status === "pending" && (
            <Button
              type="link"
              size="small"
              onClick={() => action(r.record_id, "withdraw", "已撤回审核")}
            >
              撤回
            </Button>
          )}
          {(r.status === "draft" || r.status === "audited") && (
            <Tooltip title={r.arrival_status === "arrived" ? "该单据已全部到货" : undefined}>
              <span>
                <Button
                  type="link"
                  size="small"
                  disabled={r.arrival_status === "arrived"}
                  loading={arriveLoading && arriveOrder?.record_id === r.record_id}
                  onClick={() => openArrive(r)}
                >
                  到货
                </Button>
              </span>
            </Tooltip>
          )}
          {(r.status === "draft" || r.status === "pending") && (
            <Popconfirm
              title="确认冲红该收购单？"
              okText="确认"
              cancelText="取消"
              onConfirm={() => action(r.record_id, "void", "已冲红")}
            >
              <Button type="link" size="small" danger>
                冲红
              </Button>
            </Popconfirm>
          )}
          {(r.status === "draft" || r.status === "pending") && (
            <Popconfirm
              title="确认删除该收购单？"
              description="删除后单据及明细将移除"
              okText="删除"
              cancelText="取消"
              onConfirm={() => doDelete(r.record_id)}
            >
              <Button type="link" size="small" danger>
                删除
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const fields: SearchField[] = [
    { name: "order_no", label: "单据号", type: "input" },
    {
      name: "seller_name",
      label: "卖家",
      type: "select",
      options: sellers.map((s) => ({ label: s.label, value: s.label })),
    },
    {
      name: "source_type",
      label: "收购来源",
      type: "select",
      options: sourceTypes,
    },
    {
      name: "status",
      label: "状态",
      type: "select",
      options: OPTIONS.docStatus,
    },
    {
      name: "arrival_status",
      label: "到货状态",
      type: "select",
      options: OPTIONS.purchaseArrivalStatus,
    },
    {
      name: "brand_name",
      label: "品牌",
      type: "select",
      options: brands,
    },
    {
      name: "category_code",
      label: "分类编码",
      type: "select",
      options: categories,
    },
    {
      name: "purchase_time",
      label: "收购时间",
      type: "dateRange",
      render: () => (
        <DatePicker.RangePicker
          style={{ width: 240 }}
          placeholder={["开始时间", "结束时间"]}
        />
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="收购单列表"
        description="按卖家、来源、日期与状态检索收购单；审核通过后商品进入待检仓"
        extra={
          <Button
            className="pill-create-btn"
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => history.push("/purchase/create")}
          >
            新建收购单
          </Button>
        }
      />
      <SearchTable
        api="/api/purchase/page"
        columns={columns}
        fields={fields}
        title="收购单据"
        sort="created_at desc"
        refreshKey={version}
        extraActions={() => (
          <Button onClick={() => history.push("/purchase/parts")}>
            散件入库
          </Button>
        )}
      />
      <Modal
        title={`到货登记${arriveOrder?.order_no ? ` · ${arriveOrder.order_no}` : ""}`}
        open={arriveOpen}
        onCancel={() => setArriveOpen(false)}
        onOk={() => arriveForm.submit()}
        confirmLoading={arriveLoading}
        destroyOnClose
      >
        <Form form={arriveForm} layout="vertical" onFinish={doArrive} initialValues={{ arrived_time: dayjs() }}>
          <Form.Item name="item_ids" label="到货明细" extra="重复登记自动跳过；不选择明细时仅重新汇总单据到货状态">
            <Select
              mode="multiple"
              showSearch
              placeholder="选择本次到货明细（可留空）"
              options={arriveItems.map((it: any) => ({
                label: `${it.goods_name || it.product_name} · ${it.arrival_status === "arrived" ? "已到货" : "未到货"}`,
                value: it.record_id,
                disabled: it.arrival_status === "arrived",
              }))}
            />
          </Form.Item>
          {/* {arriveOrder?.status === "audited" ? (
            <Form.Item name="arrived_time" label="到货时间">
              <DatePicker showTime style={{ width: "100%" }} />
            </Form.Item>
          ) : (
            <div style={{ color: "#888", fontSize: 12 }}>
              草稿状态通过编辑接口登记到货，到货时间取收购时间；审核后可通过到货接口补充登记时间。
            </div>
          )} */}
        </Form>
      </Modal>
    </div>
  );
}
