import React from "react";
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  message,
  Modal,
  Progress,
  Space,
  Tag,
  Tooltip,
  Typography,
} from "antd";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import { formatMoney, request } from "@/utils/request";
import { loadOptions, OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";

const { Text } = Typography;

export default function InventoryParts() {
  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("peripheral_user") || "{}");
    } catch {
      return {};
    }
  })();
  const isAdmin = user?.role === "admin";
  const [categories, setCategories] = React.useState<Option[]>([]);
  const [version, setVersion] = React.useState(0);
  const [adjustOpen, setAdjustOpen] = React.useState(false);
  const [adjustLoading, setAdjustLoading] = React.useState(false);
  const [adjustItem, setAdjustItem] = React.useState<any>(null);
  const [adjustForm] = Form.useForm();
  React.useEffect(() => {
    loadOptions.category("part").then(setCategories);
  }, []);

  const openAdjust = (record: any) => {
    setAdjustItem(record);
    adjustForm.resetFields();
    adjustForm.setFieldsValue({ delta_qty: undefined, reason: "" });
    setAdjustOpen(true);
  };

  const doAdjust = async (values: any) => {
    setAdjustLoading(true);
    try {
      const res = await request<any>("/api/stock/adjust_part", {
        product_id: adjustItem?.record_id,
        delta_qty: values.delta_qty,
        reason: values.reason,
        request_id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      });
      if (res?.idempotent) {
        message.info(`重复请求已忽略：${res.order_no}（调整后库存 ${res.after_qty}）`);
      } else {
        message.success(
          `已生成盘点单 ${res?.order_no}，库存 ${res?.before_qty} → ${res?.after_qty}`,
        );
      }
      setAdjustOpen(false);
      setVersion((v) => v + 1);
    } catch {
      /* 已提示 */
    } finally {
      setAdjustLoading(false);
    }
  };

  const columns: ColumnsType<any> = [
    {
      title: ' 序号',
      width: 60,
      key: "index",
      align: "center",
      fixed: "left",
      render: (_, __, index) => index + 1,
    },
    {
      title: "SKU",
      dataIndex: "code",
      align: "center",
      width: 180,
      fixed: "left",
      render: (v: string) => (
        <Space size={0}>
          <a
            onClick={() =>
              v && history.push(`/settings/product?code=${encodeURIComponent(v)}`)
            }
          >
            {v || "-"}
          </a>
          {!!v && (
            <Button
              type="link"
              size="small"
              onClick={() =>
                history.push(`/settings/product?code=${encodeURIComponent(v)}`)
              }
            >
              档案
            </Button>
          )}
        </Space>
      ),
    },
    { title: "配件名称", dataIndex: "name", align: "center", width: 180, fixed: "left"},
    { title: "分类", dataIndex: "category_name", align: "center", width: 130 },
    {
      title: "品牌",
      dataIndex: "brand_name",
      width: 110,
      align: "center",
      render: (v) => v || "-",
    },
    { title: "规格", dataIndex: "spec", width: 140, align: "center", render: (v) => v || "-" },
    { title: "适配说明", dataIndex: "compat", align: "center", ellipsis: true, width: 180 },
    {
      title: "可用数量",
      dataIndex: "qty_available",
      width: 110,
      align: "center",
      render: (v, r) => (
        <Tooltip title={`预警阈值 ${r.warn_threshold ?? 0}`}>
          <b
            style={{
              color:
                Number(v) <= Number(r.warn_threshold || 0)
                  ? "#ff4d4f"
                  : undefined,
            }}
          >
            {v}
          </b>
        </Tooltip>
      ),
    },
    {
      title: "锁定数量",
      dataIndex: "qty_locked",
      width: 110,
      align: "center",
      render: (v) => v || 0,
    },
    {
      title: "加权平均成本",
      dataIndex: "avg_cost",
      width: 130,
      align: "center",
      render: formatMoney,
    },
    {
      title: "库存水位",
      dataIndex: "qty_available",
      width: 140,
      align: "center",
      fixed: "right",
      render: (v, r) => {
        const threshold = Number(r.warn_threshold || 0);
        const max = Math.max(Number(v) + threshold, 1);
        return (
          <Progress
            percent={Math.min(100, Math.round((Number(v) / max) * 100))}
            size="small"
            status={Number(v) <= threshold ? "exception" : "active"}
            showInfo={false}
          />
        );
      },
    },
    {
      title: "预警",
      key: "warn",
      width: 90,
      align: "center",
      fixed: "right",
      render: (_, r) =>
        Number(r.qty_available || 0) <= Number(r.warn_threshold || 0) ? (
          <Tag color="red">需补货</Tag>
        ) : (
          <Tag color="green">正常</Tag>
        ),
    },
    ...(isAdmin
      ? ([
          {
            title: "操作",
            key: "action",
            width: 100,
            align: "center",
            fixed: "right",
            render: (_, r) => (
              <Button type="link" size="small" onClick={() => openAdjust(r)}>
                调整
              </Button>
            ),
          },
        ] as ColumnsType<any>)
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="配件库存"
        description="SKU 视图：按颗/按套管理，展示可用与锁定数量、加权平均成本及补货预警"
      />
      <SearchTable
        api="/api/product/page"
        columns={columns}
        title="配件 SKU 库存"
        fixedConditions={{ object_type: { op: "eq", values: ["part"] } }}
        fields={[
          { name: "code", label: "SKU" },
          { name: "name", label: "配件名称" },
          {
            name: "category_id",
            label: "分类",
            type: "select",
            options: categories,
          },
          { name: "brand_name", label: "品牌" },
        ]}
        refreshKey={version}
      />

      <Modal
        title={`库存调整：${adjustItem?.name || ""}`}
        open={adjustOpen}
        onCancel={() => setAdjustOpen(false)}
        onOk={() => adjustForm.submit()}
        confirmLoading={adjustLoading}
        destroyOnClose
        width={480}
      >
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="系统将自动生成已审核的盘点单（PD 单号）完成库存调整"
          description={
            <>
              当前可用库存 <Text strong>{adjustItem?.qty_available ?? 0}</Text>
              ；正数增加、负数扣减，调整后不能小于 0。整机数据错误不走此入口，请走报废后重新建单品。
            </>
          }
        />
        <Form form={adjustForm} layout="vertical" onFinish={doAdjust}>
          <Form.Item
            name="delta_qty"
            label="调整数量"
            rules={[
              { required: true, message: "请输入调整数量" },
              {
                validator: (_, value) =>
                  value === 0
                    ? Promise.reject(new Error("调整数量不能为 0"))
                    : Promise.resolve(),
              },
            ]}
          >
            <InputNumber
              style={{ width: "100%" }}
              precision={0}
              placeholder="正数增加，负数扣减"
            />
          </Form.Item>
          <Form.Item
            name="reason"
            label="调整原因"
            rules={[{ required: true, message: "请填写调整原因" }]}
          >
            <Input.TextArea rows={2} maxLength={200} placeholder="例如：盘点差异更正、破损报废前账务核对" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
