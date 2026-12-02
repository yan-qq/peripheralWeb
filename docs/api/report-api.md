# 经营报表 API 文档

> 更新时间：2026-11-19 11:45:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：6 个经营统计报表接口（全部需管理员）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 经营汇总 | POST | `/api/report/summary` | Token + 管理员 | 收购/销售/毛利/损失汇总 |
| 单品利润 | POST | `/api/report/device_profit` | Token + 管理员 | 逐台销售毛利 |
| 库存价值 | POST | `/api/report/stock_value` | Token + 管理员 | 当前库存快照 |
| 渠道统计 | POST | `/api/report/channel_stat` | Token + 管理员 | 按渠道聚合 |
| 分类统计 | POST | `/api/report/category_stat` | Token + 管理员 | 按商品聚合 |
| 收支流水 | POST | `/api/report/flow_stat` | Token + 管理员 | 按日/月聚合 |

> 路由层 `adminRole()` + Service 层 `requireAdmin()` 双重校验；非管理员→403。

---

## 公共请求

`TimeRangeReq`：`start_time`（必填，含）、`end_time`（必填，须晚于 start_time），格式 `2026-11-01T00:00:00+08:00`。

```json
{"start_time":"2026-11-01T00:00:00+08:00","end_time":"2026-11-30T23:59:59+08:00"}
```

`FlowStatReq` 另含 `granularity` string（`day`/`month`，空或非二者按 `day`）。`/stock_value` 无请求体。

## 1. 经营汇总 `/summary`

- **data 字段**：`purchase_amount`（已审收购额）、`sale_amount`（非 void 销售额，含锁定未出库）、`received_amount`（实收）、`refund_amount`（退款）、`gross_profit`/`gross_rate`（毛利/率）、`repair_material_cost`（已结维修材料费）、`assemble_labor_cost`（组装人工）、`scrap_loss`（报废损失）、`order_count`（销售单数）。
- **统计口径**：各单据按自身时间字段（purchase_time/sale_time/return_time/created_at/assemble_time/scrap_time）落入 `[start,end]`；`gross_rate=gross_profit/sale_amount×100`（sale_amount>0 时）。

## 2. 单品利润 `/device_profit`

- **data**：`{"list":[DeviceProfitRow],"total_profit":float64}`；`DeviceProfitRow`：`serial_no`、`product_name`、`object_type`、`sale_order_no`、`channel_name`、`sale_time`、`cost`（`device.cost+extra_cost`，按序列号关联）、`sale_amount`（明细金额）、`profit`（明细毛利）。按销售时间倒序；仅 `device`/`custom` 明细。

## 3. 库存价值 `/stock_value`

- **data**：`device_cost` float64、`device_count` int（在库整机状态：pending_qc/pending_repair/repairing/saleable/pending_disasm，成本含 extra_cost）；`part_cost` float64（`Σqty_available×avg_cost`）、`part_sku_count` int（有库存的配件 SKU 数）；`stagnant_count` int（saleable 且入库超过 `device.stagnant.days`，默认 90 天）。无时间参数。

## 4. 渠道统计 `/channel_stat`

- **data**：`[]ChannelStatRow`：`channel_name`、`order_count`、`sale_amount`、`gross_profit`；按销售额降序；非 void 销售单按 sale_time 区间。

## 5. 分类统计 `/category_stat`

- **data**：`[]CategoryStatRow`：`product_name`、`item_type`、`qty`、`amount`；按商品名+类型分组，数量降序；非 void 销售单区间。

## 6. 收支流水 `/flow_stat`

- **data**：`[]FlowStatRow`：`period`（`YYYY-MM-DD` 或 `YYYY-MM`）、`income`（销售到账额 `settled_amount`，按到账时间）、`outcome`（已审收购额按 purchase_time）、`refund`（退款到账额 `refunded_amount`，按退款到账时间）；三类按 period 合并，升序。

## 响应示例

```json
{"status":200,"code":0,"message":"","data":{"purchase_amount":270,"sale_amount":399,"gross_profit":249,"gross_rate":62.4,"order_count":1},"errors":[]}
```

## 错误响应

| HTTP | 场景 |
| --- | --- |
| 400 | 时间区间缺失或 end_time 不晚于 start_time |
| 403 | 非管理员调用 |
| 500 | 数据库查询异常 |

## 数据关系说明

```
报表不落表，实时聚合：
per_purchase_order / per_sale_order / per_return_order / per_repair_order /
per_assemble_order / per_scrap_order / per_device / per_product
```

## 注意事项

1. 销售类报表排除 `status=void` 单据；收购类仅统计 `audited`；退款无状态过滤。
2. 时间区间使用半开闭区间 `[start, end]`（均包含），请传入完整日的 `23:59:59`。
3. `stock_value` 为实时库存快照，不传时间参数。