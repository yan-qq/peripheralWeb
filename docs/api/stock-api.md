# 库存管理 API 文档

> 更新时间：2026-11-19 11:35:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：调拨、盘点、报废三单接口

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 调拨建单 | POST | `/api/stock/transfer/create` | Token | 整机仓位变更（提交即生效） |
| 调拨详情/分页 | POST | `/api/stock/transfer/{one,page}` | Token | — |
| 盘点建单 | POST | `/api/stock/stocktake/create` | Token | 生成 pending 盘点单 |
| 盘点审核 | POST | `/api/stock/stocktake/audit` | Token + 管理员 | 差异调整配件库存 |
| 盘点详情/分页 | POST | `/api/stock/stocktake/{one,page}` | Token | — |
| 报废建单 | POST | `/api/stock/scrap/create` | Token | 整机/配件报废（提交即生效） |
| 报废详情/分页 | POST | `/api/stock/scrap/{one,page}` | Token | — |

---

## 1. 调拨

- **Body(create)**：`device_id`(必填)、`to_warehouse_id`(必填)、`transfer_time`(空取当前)、`remark`。
- **业务规则**：整机锁定（`lock_status=1`）禁止调拨；调入仓须存在且不同于当前仓；事务写单并更新设备仓位，状态 `audited`；单号 `DB+日期+随机串`。
- **data**：`OrderNoRes{record_id, order_no}`；详情返回 `TransferOrder`；分页条件 `order_no`/`serial_no`。

## 2. 盘点

- **Body(create)**：

| 参数 | 类型 | 必填 | 说明 | 校验 |
| --- | --- | --- | --- | --- |
| warehouse_id | string | 是 | 盘点仓库 | 须存在 |
| stocktake_time | time.Time | 否 | 盘点时间 | 空取当前 |
| items | array | 是 | 盘点明细 | min=1 |

**items[]**：`target_type`(必填，`part`/`device`)、`device_id`/`serial_no`（整机）、`product_id`/`product_name`（配件）、`book_qty`(必填,≥0)、`actual_qty`(必填,≥0)、`reason`。

- **业务规则**：`diff_qty=actual_qty-book_qty`；配件盘点 `book_qty` 必须等于系统 `product.qty_available`，否则报「配件账面数量与系统不符」；建单状态 `pending`；单号 `PD+日期+随机串`。
- **审核** Body：`{"record_id":"..."}`；**仅管理员**；仅 `pending` 可审；事务内对 `target_type=part && diff_qty!=0` 调 `AdjustStock` 调整账面库存（整机盘点仅记录差异）；状态置 `audited`。
- **data**：create → `OrderNoRes`；one → `{"order":StocktakeOrder,"items":[StocktakeItem]}`；page → 分页；条件 `order_no`/`warehouse_id`/`status`。

## 3. 报废

- **Body(create)**：

| 参数 | 类型 | 必填 | 说明 | 校验 |
| --- | --- | --- | --- | --- |
| scrap_type | string | 是 | `device` 整机 / `part` 配件（代码内置） | 二选一 |
| device_id | string | 整机必填 | 单品 ID | 已售/锁定禁止 |
| product_id | string | 配件必填 | SKU ID | — |
| qty | int | 配件必填 | 数量 | >0 |
| reason | string | 是 | 报废原因 | 必填 |
| residual_value | float64 | 否 | 残值 | ≥0 |
| scrap_time | time.Time | 否 | 时间 | 空取当前 |
| remark | string | 否 | 备注 | — |

- **业务规则**：
  - 整机：转默认报废仓；`loss_amount=round2(device.cost+device.extra_cost-residual_value)`，负数归零。
  - 配件：`loss_amount=round2(product.avg_cost×qty-residual_value)`，负数归零；事务内扣减可用库存。
  - 单据状态 `audited`，单号 `BF+日期+随机串`。
- **data**：`OrderNoRes`；详情 `ScrapOrder`；分页条件 `order_no`/`scrap_type`/`serial_no`。

## 响应字段

| 实体（表） | 字段 |
| --- | --- |
| `TransferOrder`（`per_transfer_order`） | `record_id`、`order_no`、`device_id`、`serial_no`、`from_warehouse_id`、`from_warehouse_name`、`to_warehouse_id`、`to_warehouse_name`、`keeper_name`、`transfer_time`、`status`、`remark` |
| `StocktakeOrder`（`per_stocktake_order`） | `record_id`、`order_no`、`warehouse_id`、`warehouse_name`、`keeper_name`、`stocktake_time`、`status`、`remark` |
| `StocktakeItem`（`per_stocktake_item`） | `record_id`、`order_id`、`target_type`、`device_id`、`serial_no`、`product_id`、`product_name`、`book_qty`、`actual_qty`、`diff_qty`、`reason` |
| `ScrapOrder`（`per_scrap_order`） | `record_id`、`order_no`、`scrap_type`、`device_id`、`serial_no`、`product_id`、`product_name`、`qty`、`reason`、`residual_value`、`loss_amount`、`operator_name`、`scrap_time`、`status`、`remark` |

以上均含公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `target_type` / `scrap_type` / `status` | **非字典字段**（代码内置）：part/device；draft/pending/audited；盘点审核要求管理员 |

## 数据关系说明

```
per_transfer_order → per_device（仓位变更）
per_stocktake_order ─ per_stocktake_item → per_product（差异调整 qty_available）
per_scrap_order → per_device / per_product（报废出库、loss_amount 计入报表）
```

## 注意事项

1. 盘点审核是库存三单中唯一需要管理员权限的操作。
2. 报废损失计入经营汇总报表 `scrap_loss`，按 `scrap_time` 区间统计。
3. 调拨、报废均为提交即生效，无审核流程。