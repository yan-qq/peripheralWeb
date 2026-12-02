import React, { useEffect, useState } from "react";
import { Button, Card, Space } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { useSearchParams } from "umi";
import PageHeader from "@/components/PageHeader";
import CrudPage from "@/components/CrudPage";
import { useOptions } from "@/hooks/useOptions";
import { formatMoney } from "@/utils/request";
import { OPTIONS } from "@/constants";
import type { Option } from "@/constants";
import StatusTag from "@/components/StatusTag";

type CategoryOption = Option & { objectType?: string };

export default function ProductSettings() {
  const { options: allCategories } = useOptions("categoryWithTypeValue");
  const categories = allCategories as CategoryOption[];
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get("code") || "";
  return (
    <div>
      <PageHeader
        title="商品档案"
        description="三类商品对象统一建档；整机的序列号、配件的 SKU 由系统按编码规则生成"
      />
      <CrudPage
        title="商品"
        api="/api/product"
        adminOnly
        defaultParams={initialCode ? { code: { op: "like", values: [initialCode] } } : undefined}
        defaultSearchValues={initialCode ? { code: initialCode } : undefined}
        fields={[
          {
            name: "code",
            label: "商品编码 / SKU",
            required: true,
            disabledOnEdit: true,
          },
          { name: "name", label: "商品名称", required: true },
          {
            name: "object_type",
            label: "对象类型",
            type: "select",
            options: OPTIONS.objectType,
            required: true,
            disabledOnEdit: true,
          },
          {
            name: "category_id",
            label: "分类",
            type: "select",
            dependsOn: "object_type",
            dynamicOptions: (values) =>
              categories.filter(
                (c) => !values?.object_type || c.objectType === values.object_type,
              ),
            required: true,
            disabledOnEdit: true,
          },
          { name: "brand_name", label: "品牌" },
          { name: "model", label: "型号" },
          { name: "spec", label: "规格" },
          { name: "compat", label: "兼容说明" },
          { name: "unit", label: "单位", placeholder: "如 颗 / 套 / 件" },
          { name: "market_price", label: "参考市场价", type: "number" },
          { name: "warn_threshold", label: "库存预警阈值", type: "number" },
          {
            name: "status",
            label: "状态",
            type: "switch",
            initialValue: true,
          },
          { name: "remark", label: "备注", type: "textarea" },
        ]}
        columns={[
          {
            title: '序号',
            dataIndex: 'index',
            align: 'center',
            width: 70,
            render: (_, __, index) => index + 1,
          },
          { title: "编码", dataIndex: "code", align: "center", width: 150 },
          { title: "商品名称", dataIndex: "name", align: "center", width: 180 },
          {
            title: "类型",
            dataIndex: "object_type",
            width: 100,
            align: "center",
            render: (v) =>
              OPTIONS.objectType.find((o) => o.value === v)?.label || v,
          },
          {
            title: "分类",
            dataIndex: "category_name",
            align: "center",
            width: 130,
          },
          {
            title: "品牌",
            dataIndex: "brand_name",
            width: 110,
            align: "center",
            render: (v) => v || "-",
          },
          {
            title: "规格",
            dataIndex: "spec",
            width: 130,
            align: "center",
            render: (v) => v || "-",
          },
          {
            title: "参考价",
            dataIndex: "market_price",
            width: 120,
            align: "center",
            render: formatMoney,
          },
          {
            title: "可用库存",
            dataIndex: "qty_available",
            width: 110,
            align: "center",
          },
          {
            title: "预警阈值",
            dataIndex: "warn_threshold",
            width: 100,
            align: "center",
          },
          {
            title: "状态",
            dataIndex: "status",
            width: 90,
            fixed: "right",
            align: "center",
            render: (v) => <StatusTag value={v} type="enabledStatus" />,
          },
        ]}
        searchFields={["code", "name", "object_type"]}
      />
    </div>
  );
}
