import React from "react";
import { Button, Progress, Space, Tag, Tooltip } from "antd";
import { history } from "umi";
import PageHeader from "@/components/PageHeader";
import SearchTable from "@/components/SearchTable";
import { formatMoney } from "@/utils/request";
import { loadOptions, OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import type { ColumnsType } from "antd/es/table";

export default function InventoryParts() {
  const [categories, setCategories] = React.useState<Option[]>([]);
  React.useEffect(() => {
    loadOptions.category("part").then(setCategories);
  }, []);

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
      />
    </div>
  );
}
