import React, { useState } from "react";
import { Button, Image, Input, message, Space, Switch, Tabs, Tag } from "antd";
import { ScanOutlined } from "@ant-design/icons";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import { formatDate, formatMoney, parseJsonArray, request } from "@/utils/request";
import { resolveFileUrl } from "@/utils/upload";
import { loadOptions, OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";
import StatusTag from "@/components/StatusTag";

export default function InventoryUnits() {
  const [warehouses, setWarehouses] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [sn, setSn] = useState("");
  const [statusTab, setStatusTab] = useState<string>("");
  const [reloadKey, setReloadKey] = useState(0);
  const [togglingId, setTogglingId] = useState<string>("");

  /* 首页推荐开关：仅良品可售整机可设置 */
  const handleRecommend = async (record: any, checked: boolean) => {
    setTogglingId(record.record_id);
    try {
      await request("/api/device/set_recommended", {
        record_id: record.record_id,
        is_recommended: checked ? 1 : 0,
      });
      message.success(checked ? "已设为首页推荐" : "已取消首页推荐");
      setReloadKey((v) => v + 1);
    } catch {
      /* 错误已由 request 统一提示 */
    } finally {
      setTogglingId("");
    }
  };
  React.useEffect(() => {
    loadOptions.warehouse().then(setWarehouses);
    loadOptions.brand().then(setBrands);
  }, []);

  const columns: ColumnsType<any> = [
    {
      title: '序号',
      dataIndex: 'index',
      width: 60,
      align: 'center',
      render: (v, r, i) => i + 1,
    },
    {
      title: "序列号",
      dataIndex: "serial_no",
      width: 210,
      align: 'center',
      render: (v: string, r: any) => (
        <Space>
          <a onClick={() => v && history.push(`/trace/${v}`)}>{v}</a>
          {!!v && (
            <>
              <Button
                type="link"
                size="small"
                onClick={() => history.push(`/trace/${v}`)}
              >
                追溯
              </Button>
              {r.status === 'saleable' && (
                <Button
                  type="link"
                  size="small"
                  onClick={() => history.push(`/device/edit/${r.record_id}`)}
                >
                  维护
                </Button>
              )}
            </>
          )}
        </Space>
      ),
    },
    {
      title: "实拍图",
      dataIndex: "photos",
      width: 100,
      align: 'center',
      render: (v) => {
        const imgs = parseJsonArray(v);
        return imgs.length ? (
          <Image
            src={resolveFileUrl(String(imgs[0]))}
            width={40}
            height={40}
            style={{ objectFit: "cover" }}
          />
        ) : (
          "-"
        );
      },
    },
    { title: "商品名称", dataIndex: "product_name", width: 200, align: 'center' },
    { title: "品牌", dataIndex: "brand_name", width: 110, align: 'center', render: (v) => v || "-" },
    { title: "型号", dataIndex: "model", width: 130, align: 'center', render: (v) => v || "-" },
    { title: "规格", dataIndex: "spec", width: 150, align: 'center', render: (v) => v || "-" },
    {
      title: "类型",
      dataIndex: "object_type",
      width: 90,
      align: 'center',
      render: (v) => OPTIONS.objectType.find((o) => o.value === v)?.label || v,
    },
    {
      title: "成色",
      dataIndex: "condition_grade",
      width: 90,
      align: 'center',
      render: (v) => OPTIONS.condition.find((o) => o.value === v)?.label || "-",
    },
    {
      title: "故障",
      dataIndex: "faults",
      width: 170,
      align: 'center',
      render: (v) =>
        parseJsonArray(v)
          .slice(0, 2)
          .map((f) => (
            <Tag key={f} color="orange">
              {OPTIONS.fault.find((o) => o.value === f)?.label || f}
            </Tag>
          )),
    },
    {
      title: "收购成本",
      dataIndex: "cost",
      width: 120,
      align: "center",
      render: (v) => <TextCost value={v} />,
    },
    {
      title: "追加成本",
      dataIndex: "extra_cost",
      width: 110,
      align: "center",
      render: (v) => <TextCost value={v} />,
    },
    { title: "仓位", dataIndex: "warehouse_name", width: 110, align: 'center' },
    {
      title: "库位",
      dataIndex: "location",
      width: 100,
      align: 'center',
      render: (v) => v || "-",
    },
    {
      title: "推荐",
      dataIndex: "is_recommended",
      width: 120,
      align: 'center',
      fixed: 'right',
      render: (v, r) => {
        if (r.status !== 'saleable') {
          return <span style={{ color: '#bbb' }}>不可推荐</span>;
        }
        return (
          <Switch
            size="small"
            checked={Number(v) === 1}
            checkedChildren="推荐"
            unCheckedChildren="否"
            loading={togglingId === r.record_id}
            onChange={(checked) => handleRecommend(r, checked)}
          />
        );
      },
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 110,
      align: 'center',
      fixed: 'right',
      render: (v) => <StatusTag value={v} type="deviceStatus" />,
    },
    {
      title: "锁定",
      dataIndex: "lock_status",
      width: 80,
      align: 'center',
      fixed: 'right',
      render: (v) =>
        v === 1 ? <Tag color="red">已锁定</Tag> : <Tag>未锁</Tag>,
    },
    {
      title: "入库时间",
      dataIndex: "created_at",
      width: 170,
      align: 'center',
      render: formatDate,
    },
  ];

  const user = (() => {
    try {
      return JSON.parse(localStorage.getItem("peripheral_user") || "{}");
    } catch {
      return {};
    }
  })();
  const visibleColumns =
    user?.role === "admin"
      ? columns
      : columns.filter(
          (c: any) => !["收购成本", "追加成本"].includes(String(c.title)),
        );

  return (
    <div>
      <PageHeader
        title="整机库存"
        description="序列号视图，逐台核对实物；成本字段仅管理员可见"
      />
      <div style={{ marginBottom: 16, display: "flex", gap: 8 }}>
        <Input
          prefix={<ScanOutlined />}
          placeholder="扫描或输入序列号"
          value={sn}
          onChange={(e) => setSn(e.target.value)}
          onPressEnter={() => sn && history.push(`/trace/${sn.trim()}`)}
          style={{ maxWidth: 360 }}
          allowClear
        />
        <Button onClick={() => sn && history.push(`/trace/${sn.trim()}`)}>
          追溯
        </Button>
      </div>
      <Tabs
        activeKey={statusTab}
        onChange={(k) => setStatusTab(k)}
        items={[
          { key: "", label: "全部" },
          ...OPTIONS.deviceStatus.map((o) => ({ key: String(o.value), label: o.label })),
        ]}
        style={{ marginBottom: 8 }}
      />
      <SearchTable
        api="/api/device/page"
        columns={visibleColumns}
        title="整机单品库存"
        fixedConditions={statusTab ? { status: { op: "eq", values: [statusTab] } } : undefined}
        refreshKey={`${statusTab}|${reloadKey}`}
        fields={[
          { name: "serial_no", label: "序列号" },
          { name: "product_name", label: "商品名称" },
          { name: "brand_name", label: "品牌", type: "select", options: brands },
          {
            name: "warehouse_id",
            label: "仓位",
            type: "select",
            options: warehouses,
          },
          {
            name: "condition_grade",
            label: "成色",
            type: "select",
            options: OPTIONS.condition,
          },
          {
            name: "lock_status",
            label: "锁定",
            type: "select",
            options: [
              { label: "未锁定", value: 0 },
              { label: "已锁定", value: 1 },
            ],
          },
          {
            name: "is_recommended",
            label: "推荐",
            type: "select",
            options: [
              { label: "已推荐", value: 1 },
              { label: "未推荐", value: 0 },
            ],
          },
        ]}
      />
    </div>
  );
}

function TextCost({ value }: { value: any }) {
  return <span>{formatMoney(value)}</span>;
}
