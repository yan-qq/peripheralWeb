# 组装管理 API 文档

> 更新时间：2026-11-29 10:00:00
> 文档版本：v1.1
> 负责人：开发团队

## 更新记录

### v1.1 (2026-11-29)

- [变更] 领料成本改为事务内锁定商品行计算，避免并发入库导致成本快照不一致
- [变更] 组装时重新校验产出商品/物料的启用状态与对象类型
- [变更] 产出设备继承商品档案的品牌、型号、规格、更多属性
- [变更] `labor_cost` 改为可空：不传取配方标准，传 0 表示显式零人工费

### v1.0 (2026-11-19)

- 初始版本：按 BOM 配方组装单（提交即生效）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 组装开单 | POST | `/api/assemble/create` | Token | 领料扣库存、成品入库、成本结转 |
| 组装详情 | POST | `/api/assemble/one` | Token | 工单+用料明细 |
| 组装分页 | POST | `/api/assemble/page` | Token | 条件分页 |

---

## 1. 组装开单

- **路径**：`/api/assemble/create`；**数据来源**：`per_assemble_order`、`per_assemble_item`、`per_bom`、`per_product`、`per_device`
- **业务逻辑**：
  1. 配方须存在且 `status=enabled`、物料清单非空；产出商品须启用且为 `custom`，每个物料须启用且为 `part`。
  2. 事务内锁定物料行，逐项校验 `qty_available >= bom.qty`，按锁定后的 `avg_cost×qty` 汇总 `material_cost`，再扣减可用库存。
  3. 成品成本 `cost=round2(material_cost+labor_cost)`，生成 `object_type=custom` 的成品单品：`condition_grade=99new`、`source_type=store`、`status=saleable`、入可售仓，记录 `bom_id`/`bom_version`，并继承商品档案的 `brand_name`/`model`/`spec`/`attributes`。
  4. 单号 `ZZ+日期+随机串`，产出序列号取分类码（空则 `CK`）+yyMMdd+随机串；工单状态 `audited`（提交即生效）。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| bom_id | string | 是 | BOM 配方 ID（须启用） | — | 必填 |
| worker_name | string | 否 | 组装人 | 空取当前登录人 | — |
| assemble_time | time.Time | 否 | 组装时间 | 空取当前 | — |
| labor_cost | float64? | 否 | 人工费 | `50` | ≥0；不传取配方标准，传 0 表示显式零人工费 |
| batch_no | string | 否 | 批次号 | `BATCH-001` | — |
| remark | string | 否 | 客户定制要求 | — | — |

- **data**：`{"record_id":"...","order_no":"ZZ..."}`；错误：配方停用→400「配方已停用」；缺料→400「物料不足」。

## 2. 详情与分页

- `/one` Body `GetReq` → data：`{"order": AssembleOrder, "items": [AssembleItem]}`。
- `/page` Body `QueryPageReq[AssembleQueryParams]`，条件字段 `order_no`/`bom_code`/`output_serial`/`worker_name`；data：`PaginationData<AssembleOrder>`。

**响应字段**：
- `AssembleOrder`（`per_assemble_order`）：`record_id`、`order_no`、`bom_id`、`bom_code`、`bom_version`（锁定版本）、`output_product_id`、`output_product_name`、`output_serial`、`output_device_id`、`worker_name`、`assemble_time`、`labor_cost`、`material_cost`、`batch_no`、`status`、`remark` + 公共字段。
- `AssembleItem`（`per_assemble_item`）：`record_id`、`order_id`、`product_id`、`product_name`、`qty`、`unit_cost`、`cost` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `status` | **非字典字段**：audited |
| 产出 `object_type` | **非字典字段**：custom（客制成品） |
| 产出 `condition_grade` | 固定 `99new`（字典 `condition` 中存在该值） |

## 数据关系说明

```
per_bom ── per_assemble_order(bom_id, bom_version 锁定)
              ├─ per_assemble_item（领料明细，扣减 per_product.qty_available）
              └─ per_device(output_device_id，产出成品 serial_no=output_serial)
```

## 注意事项

1. 请求**不含明细**，领料数量完全按 BOM 配方；被组装单引用的 BOM 禁止修改，历史工单领料明细已快照。
2. 组装完成后可直接销售成品单品，追溯记录中会出现 `assemble` 类型。
3. `labor_cost` 不传时使用配方标准，传 0 表示本次工单零人工费。
4. 产出成品直接置为可售，不经过质检；如业务需要质检，应在组装后补 QC 流程。