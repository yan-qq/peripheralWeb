# 经营报表 API 文档

> 更新时间：2026-12-06
> 文档版本：v1.2
> 负责人：开发团队

## 更新记录

### v1.2 (2026-12-06)

- [调整] 利润指标统一为**仅回款确认毛利**：只统计已实际到账销售订单；销售未到账、在途订单仅作应收资金展示
- [移除] `/summary` 的 `profit_basis` 参数；前端看板与经营汇总页不再提供口径切换按钮
- [修正] `nonrefundable_fees` 纳入平台费：收入按客户支付口径还原平台费，费用同时扣平台费与卖家运费，一增一减不重复
- [明确] 费用跟随订单回款按比例计入；库存数量与库存价值不受利润规则影响

### v1.1 (2026-12-06)

- [新增] `/summary` 支持 `profit_basis`（`fulfillment` 履约确认 / `cash` 回款，默认前者），前端看板与经营汇总页提供口径切换
- [新增] `pending_amount` 作为应收资金指标与利润解耦；新增 `fulfilled_amount`/`in_transit_amount`/`in_transit_count`
- [修正] 应收已扣平台费，费用只统计卖家承担运费，不再重复扣减
- [明确] 毛利/净利/毛利率可为负，属正常业务结果，前端不做截断

### v1.0 (2026-11-19)

- 初始版本：6 个经营统计报表接口（全部需管理员）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 经营汇总 | POST | `/api/report/summary` | Token + 管理员 | 已到账销售毛利/净利，未到账与在途仅作应收资金展示 |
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

`FlowStatReq` 另含 `granularity` string（`day`/`month`，空或非二者按 `day`）。`/stock_value` 无请求体。`/summary` 与其它接口一致，仅接收 `TimeRangeReq`，没有利润口径参数。

## 1. 经营汇总 `/summary`

- **利润规则（统一）**：**仅回款确认毛利**。利润、毛利、毛利率、净利润只统计已完成平台结算、资金实际回款的销售订单；销售未到账与在途订单只统计应收金额，不确认收入、不结转成本、不影响当期利润。
- **data 字段**：
  - 已到账、参与利润计算：`received_amount`（实际到账净额）、`refund_amount`（已到账订单退款）、`sale_cost`/`returned_cost`（按到账比例结转的净成本）、`nonrefundable_fees`（按到账比例结转的平台费与卖家运费）、`net_income`（到账净额+还原平台费−退款）、`net_cost`、`gross_profit`、`gross_rate`、`order_count`、`net_profit`
  - 应收资金、不参与利润：`pending_amount`（销售未到账）、`fulfilled_amount`（已签收应收）、`in_transit_amount`/`in_transit_count`（在途订单）
  - 规模与成本损失：`purchase_amount`、`sale_amount`、`repair_material_cost`、`assemble_labor_cost`、`scrap_loss`
- **确认时点**：发货未签收计入在途；已签收未打款计入销售未到账，均不确认收入与毛利；平台打款到账（含部分到账）后，按到账金额确认收入，成本与费用按 `settled_amount/(settled_amount+pending_amount)` 比例结转，后续到账继续按比例确认，不重复产生利润。
- **公式**：
  - `ratio=settled_amount/(settled_amount+pending_amount)`
  - `income=Σ(settled_amount+platform_fee×ratio)`（客户支付口径，还原应收已扣平台费）
  - `sale_cost=Σ(total_cost×ratio)`，`nonrefundable_fees=Σ((platform_fee+卖家运费)×ratio)`
  - `gross_profit=income−refund_amount−(sale_cost−returned_cost)−nonrefundable_fees`
  - `gross_rate=gross_profit/income×100`（income>0 时），`net_profit=gross_profit−repair_material_cost−scrap_loss`
  - 平台费在收入中还原、在费用中扣除，一增一减，不重复扣减（与销售单 `order_contribution_profit` 一致）
- **负数语义**：毛利、净利、毛利率为负是正常业务结果，前端原样展示，不截断为 0。
- **库存不受影响**：发货照常扣减库存，`stock_value` 的数量与金额不随利润规则变化。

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
{"status":200,"code":0,"message":"","data":{"purchase_amount":3270.6,"sale_amount":500,"received_amount":496.6,"pending_amount":0,"fulfilled_amount":496.6,"in_transit_amount":0,"in_transit_count":0,"refund_amount":496.6,"sale_cost":348.6,"returned_cost":348.6,"net_income":3.4,"net_cost":0,"nonrefundable_fees":9,"gross_profit":-5.6,"gross_rate":-1.12,"repair_material_cost":0,"assemble_labor_cost":0,"scrap_loss":0,"net_profit":-5.6,"order_count":1},"errors":[]}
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

1. 销售类报表排除 `status=void` 与 `ship_status=closed` 单据；收购类仅统计 `audited`。
2. `/summary` 利润类指标只统计 `settled_amount>0` 的销售单；退款与回库成本也只统计原销售单已到账部分。
3. 时间区间使用半开闭区间 `[start, end]`（均包含），请传入完整日的 `23:59:59`。
4. `stock_value` 为实时库存快照，不传时间参数。
