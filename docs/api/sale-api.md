# 销售与退货 API 文档

> 更新时间：2026-11-26 18:30:00
> 文档版本：v2.3
> 负责人：开发团队

> **实现状态**：v2.3 契约已完成后端实现（服务层、控制器、路由）与数据库迁移 `20261126163102_sale_v23_settlement_logs`，可供联调。部署前需执行该迁移。

## 更新记录

### v2.3.1 (2026-12-07)

- [调整] 平台到账金额（资金流水口径）对齐支付宝/闲鱼账单：`receivable_amount = 客户应付 - platform_fee`，卖家承担运费不再从应收扣减；平台实际打款 = 售价 - 平台费（例：售价 600、平台费 4.5 → 到账 595.5）
- [调整] 卖家承担运费作为销售费用单独记录，只参与订单贡献利润扣减，不影响 `settled_amount`/`pending_amount` 等资金字段
- [调整] 订单贡献利润 `order_contribution_profit = receivable_amount - total_cost - 卖家承担运费`
- [调整] 测试用例 S-09、S-11 同步新口径

### v2.3 (2026-11-26)

- [修正] 拆分标准毛利与订单贡献利润，退货按退货金额占比回冲利润
- [新增] 销售回款流水、退货退款流水、流水查询接口与幂等约束
- [新增] Locked 订单预收款退款、坏账核销、操作日志与退货运费归属
- [调整] 冲红前必须清零已收预收款，避免资金悬空
- [调整] 坏账核销不隐藏应收金额，新增 `writeoff_amount` 独立统计

### v2.3 修订评审结论

修订清单整体合理，可解决资金对账、重复结算、Locked 订单定金悬空和毛利口径歧义问题。本次采纳并做以下调整：

1. **标准毛利与订单贡献利润拆分**：采纳。`gross_profit` 回归 `total_amount - total_cost`，用于财务与商品毛利；新增订单贡献利润表达扣除卖家运费、平台费后的业务收益。
2. **回款/退款流水**：采纳。流水为资金事实来源，`settled_amount`、`refunded_amount` 仅作为汇总冗余字段。流水金额统一存正数，增加 `direction` 区间流入/流出，避免退款语义歧义。
3. **Locked 预收款退款**：采纳。同时要求退款时扣减买家累计交易额；`/void` 前必须将已收预收款退款至 0，否则拒绝冲红。
4. **幂等约束**：采纳。`request_id` 必填且按业务表唯一；相同 `request_id` 但金额不一致时返回 409，不能静默成功。
5. **退货运费归属**：采纳。`return_shipping_bearer=seller` 时计入售后成本，不直接冲减销售毛利。
6. **坏账核销**：采纳但调整口径。不通过直接清零 `pending_amount` 隐藏应收，新增 `writeoff_amount` 独立累计；`pending_amount = receivable_amount - settled_amount - writeoff_amount`，报表单独统计坏账。
7. **操作日志**：采纳。关键资金和状态动作与业务事务同库同事务写入，保证可追溯。
8. **P2 项**：单品优惠、销售改单、费用子表、差价补偿、渠道对账导出不在 v2.3 契约范围内，仅作为后续迭代规划。

### v2.2 (2026-11-26)

- [完善] 区分初始已到账、累计回款、未到账余额、本次回款/尾款等口径
- [完善] 增加物流状态、收款状态、退款状态与 API 操作的可用性矩阵
- [新增] 销售/退款金额与状态联动的测试用例

### v2.1 (2026-11-26)

- [修复] 部分退货数量/金额累计校验、超退封顶、配件报废不回补库存
- [修复] 报表现金流统一使用 `settled_amount` / `refunded_amount`
- [修复] 开单初始到账同步累计买家交易额，退款到账同步扣减

### v2.0 (2026-11-24)

- [重构] 物流、资金、退款三条状态线拆分：`ship_status` 只管物流，新增 `payment_status`、`refund_status`
- [新增] 买家确认收货 `POST /api/sale/confirm_receive`、销售到账结算 `POST /api/sale/settle`
- [新增] 退货运费 `shipping_fee`/`return_shipping_fee` 与平台费 `platform_fee` 计入应收与毛利
- [变更] 退货拆为“退货入库”和“退款到账”两步，新增 `POST /api/sale/return/settle`

### v1.0 (2026-11-19)

- 初始版本：销售开单、出库、冲红、退货与单据查询

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 | v2.3 状态 |
| --- | --- | --- | --- | --- | --- |
| 销售开单 | POST | `/api/sale/create` | Token（条件管理员） | 开单锁定库存、计算成本毛利；有初始回款时生成回款流水 | 调整 |
| 销售出库 | POST | `/api/sale/ship` | Token | locked→shipped | 已有 |
| 确认收货 | POST | `/api/sale/confirm_receive` | Token | shipped→delivered | 已有 |
| 销售到账结算 | POST | `/api/sale/settle` | Token | 支持部分到账/尾款，写入回款流水，支持幂等 | 调整 |
| 预收款退款 | POST | `/api/sale/prepay_refund` | Token + 管理员 | locked 订单退回已收预收款 | 新增 |
| 坏账核销 | POST | `/api/sale/bad_debt_writeoff` | Token + 管理员 | 核销无法收回的尾款 | 新增 |
| 销售冲红 | POST | `/api/sale/void` | Token + 管理员 | 未出库单取消；已收预收款必须先退零 | 调整 |
| 销售详情/分页 | POST | `/api/sale/{one,page}` | Token | — | 已有 |
| 退货建单 | POST | `/api/sale/return/create` | Token | 退货入库，refund_status=refunding；支持退货运费归属 | 调整 |
| 退货退款结算 | POST | `/api/sale/return/settle` | Token | 支持部分退款到账，写入退款流水，支持幂等 | 调整 |
| 退货详情/分页 | POST | `/api/sale/return/{one,page}` | Token | — | 已有 |
| 回款流水分页 | POST | `/api/sale/settle_log/page` | Token | 查询销售回款/预收款退款流水 | 新增 |
| 退款流水分页 | POST | `/api/sale/return_settle_log/page` | Token | 查询退货退款流水 | 新增 |

---

## 1. 销售开单

- **数据来源**：`per_sale_order`、`per_sale_item`、`per_device`、`per_product`、`per_channel`
- **业务逻辑**：
  1. 渠道须存在且 `enabled`；`discount_amount>=0`、`shipping_fee>=0`、`platform_fee>=0`。
  2. 整机明细：单品须 `saleable` 且未锁定，数量强制 1，成本=`device.cost+device.extra_cost`，开单置 `lock_status=1`。
  3. 配件明细：成本=`round2(product.avg_cost×qty)`；可用库存不足时默认拒绝（系统参数 `part.negative.stock=1` 且管理员可放行）；锁定库存。
  4. 金额口径：
     - 客户应付 = `total_amount - discount_amount + (shipping_bearer=buyer ? shipping_fee : 0)`
     - 平台到账金额 `receivable_amount` = 客户应付 - `platform_fee`；卖家承担运费不扣减，作为销售费用单独记录
     - 标准毛利 `gross_profit = round2(total_amount - total_cost)`，`gross_rate = round2(gross_profit/total_amount×100, 2)`
     - 订单贡献利润 `order_contribution_profit = round2(receivable_amount - total_cost)`，`order_contribution_rate = round2(order_contribution_profit/receivable_amount×100, 2)`
  5. 平台代收场景：`received_amount` 传 0 或省略，`payment_status=pending_settlement`，`pending_amount=receivable_amount`；线下即时收款可传初始到账金额。
  6. `received_amount>0` 时必须同步生成一条 `per_sale_settle_log`：`direction=inflow`、`settle_type=prepay`。
  7. 标准毛利或订单贡献利润为负时仍仅管理员可开单；`ship_status=locked`、`status=audited`；单号 `XS+日期+随机串`。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| customer_id | string | 否 | 买家客户 ID | — | — |
| customer_name | string | 是 | 买家名称 | `李买家` | 必填 |
| channel_id | string | 是 | 渠道 ID | — | 渠道须启用 |
| sale_time | time.Time | 否 | 销售时间 | 空取当前 | — |
| discount_amount | float64 | 否 | 优惠金额 | `0` | ≥0 |
| shipping_fee | float64 | 否 | 销售运费 | `12` | ≥0 |
| shipping_bearer | string | 否 | 运费承担方，空默认 seller | `buyer` | buyer/seller/platform |
| platform_fee | float64 | 否 | 平台手续费/佣金 | `8` | ≥0 |
| received_amount | float64 | 否 | 开单时登记的初始已到账金额，即首付/预收款；平台代收单传 0 | `0` | ≥0，≤应收金额 |
| external_order_no | string | 否 | 外部平台单号 | — | — |
| operator_name | string | 否 | 操作员 | 空取当前登录人 | — |
| remark | string | 否 | 备注 | — | — |
| items | array | 是 | 明细 | 见下 | min=1 |

**items[]**：`item_type`(必填 device/part)、`device_id`(整机必填)、`product_id`(配件必填)、`qty`(必填,>0)、`unit_price`(必填,>0)。

- **data**：`{"record_id":"...","order_no":"XS..."}`；错误示例：负毛利非管理员→400「低于成本出货需要管理员授权」。

## 2. 出库 / 确认收货 / 到账结算 / 冲红

- `/ship`、`/confirm_receive`、`/void` Body 均为 `{"record_id":"..."}`；`/settle` Body 见下。

| 接口 | 状态流转 | 业务动作 |
| --- | --- | --- |
| `/ship` | `locked→shipped` | 整机 `sold`、配件核销锁定库存；不累加买家购买金额 |
| `/confirm_receive` | `shipped→delivered` | 记录买家确认收货时间 `delivered_at`；货款仍可在平台 |
| `/settle` | `payment_status` 更新 | 记录实际到账金额，写入回款流水，累加买家购买金额，支持分多次到账 |
| `/prepay_refund` | `settled_amount` 减少 | locked 订单退回预收款，写入流出流水，扣减买家累计交易额 |
| `/bad_debt_writeoff` | `writeoff_amount` 增加 | 管理员核销无法收回的尾款，独立统计坏账 |
| `/void` | `locked→closed` | 管理员；`settled_amount=0` 才允许冲红，释放锁定，单据 `status=void` |

**`/settle` Body**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| record_id | string | 是 | 销售单 ID |
| request_id | string | 是 | 客户端生成的全局唯一幂等号，建议 UUID v4 |
| amount | float64 | 是 | 本次回款金额，可为部分回款或尾款，>0 且 ≤ `pending_amount` |
| settle_type | string | 是 | `prepay` 定金/预收款、`balance` 尾款、`partial` 部分回款 |
| settled_time | time.Time | 否 | 到账时间，空取当前 |
| remark | string | 否 | 结算备注 |

- `/settle` 可多次调用：第一笔可能用于补登初始回款，后续为部分回款或尾款。
- 每次成功调用必须插入一条 `per_sale_settle_log`：`direction=inflow`、`amount>0`。
- 当 `settled_amount >= receivable_amount` 时 `payment_status=settled`、`pending_amount=0`；否则 `partial_settled`。

### 2.1 预收款退款（Locked 订单退定金）

`POST /api/sale/prepay_refund`

| 参数 | 类型 | 必填 | 说明 | 校验 |
| --- | --- | --- | --- | --- |
| record_id | string | 是 | 销售单 ID | 原单存在 |
| request_id | string | 是 | 幂等号 | 全局唯一 |
| amount | float64 | 是 | 本次退款金额 | >0，≤`settled_amount` |
| settled_time | time.Time | 否 | 退款时间 | 空取当前 |
| remark | string | 否 | 退款原因 | — |

规则：

1. 仅 `ship_status=locked` 且 `status=audited` 允许调用。
2. 写入 `per_sale_settle_log`：`direction=outflow`、`settle_type=prepay_refund`、`amount` 存正数。
3. 更新 `settled_amount=settled_amount-amount`、`pending_amount=receivable_amount-settled_amount-writeoff_amount`。
4. 同步扣减买家累计交易额 `customer.total_amount`。
5. 部分退款后仍可继续退款；全部退零后才允许 `/void`。

### 2.2 坏账核销

`POST /api/sale/bad_debt_writeoff`

| 参数 | 类型 | 必填 | 说明 | 校验 |
| --- | --- | --- | --- | --- |
| record_id | string | 是 | 销售单 ID | 原单存在 |
| request_id | string | 是 | 幂等号 | 全局唯一 |
| writeoff_amount | float64 | 是 | 本次核销金额 | >0，≤当前 `pending_amount` |
| remark | string | 否 | 坏账原因 | — |

规则：

1. 仅 `ship_status=shipped` 或 `delivered` 允许调用。
2. 不修改 `receivable_amount` 和 `settled_amount`，新增/累计 `writeoff_amount`。
3. 核销后 `pending_amount=round2(receivable_amount-settled_amount-writeoff_amount)`。
4. `writeoff_status=none/partial/written_off` 按 `settled_amount+writeoff_amount` 与 `receivable_amount` 判断。
5. 坏账核销不写入回款流水，单独进入坏账统计和操作日志。

## 3. 退货建单与退款到账

### 3.1 退货建单

- 原销售单 `ship_status` 必须为 `shipped` 或 `delivered`。
- **Body**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| sale_order_id | string | 是 | 原销售单 ID | — | 原单须 shipped/delivered |
| return_time | time.Time | 否 | 退货时间 | 空取当前 | — |
| refund_amount | float64 | 否 | 应退金额 | `399` | ≥0，≤退货明细金额合计 |
| return_shipping_fee | float64 | 否 | 退货运费 | `12` | ≥0 |
| return_shipping_bearer | string | 否 | 退货运费承担方，空默认 seller | `seller` | buyer/seller |
| disposal | string | 是 | 退回去向（代码内置） | `saleable` | saleable/repair/disasm/scrap |
| operator_name | string | 否 | 操作员 | 空取当前登录人 | — |
| remark | string | 否 | 备注 | — | — |
| items | array | 是 | 退货明细 | 见下 | min=1 |

**items[]**：`sale_item_id`(必填，须属于原单)、`qty`(必填,>0，≤剩余可退数量)、`amount`(≥0；空取 `原明细金额 × 退货数量 / 原明细数量`)。

- **业务规则**：按销售明细累计校验已退数量和已退金额，不允许超退/超退金额；部分退货时原销售单保持 `shipped/delivered`，全部数量退完才置 `returned`。整机按去向回流（saleable→可售仓、repair→维修仓、scrap→报废仓、disasm 保持原仓），沿用原序列号改状态；配件按去向回补库存，`disposal=scrap` 不回补；`refund_amount>0` 时原销售单与退货单 `refund_status=refunding`，`refund_amount=0` 时退货单直接置 `refunded`；单号 `TH+日期+随机串`。
- **利润回冲**：退货建单即按退货金额占比回冲标准毛利与订单贡献利润。比率使用 `returned_goods_ratio = min(1, Σreturn_item.amount / sale_order.total_amount)`；有效利润 = 原利润 × `(1-returned_goods_ratio)`。退款到账不重复回冲利润。
- **data**：`OrderNoRes`。

### 3.2 退货退款到账

`POST /api/sale/return/settle` Body：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| record_id | string | 是 | 退货单 ID |
| request_id | string | 是 | 客户端生成的全局唯一幂等号 |
| amount | float64 | 是 | 本次退款到账金额，>0 且 ≤ 待退款金额 |
| settled_time | time.Time | 否 | 到账时间，空取当前 |
| remark | string | 否 | 结算备注 |

- 支持分多次退款；每次成功调用写入 `per_return_settle_log`。
- `refunded_amount >= refund_amount` 时退货单 `refund_status=refunded`；原销售单需等待无其他未结清退货单后才置 `refunded`。
- 退款到账更新现金流；利润回冲在退货建单时已完成，不在退款到账时重复计算。

## 4. 金额与状态口径

### 4.1 金额字段关系

**开单时计算：**

```text
customer_payable      = total_amount - discount_amount
                      + (shipping_bearer = buyer    ? shipping_fee : 0)

receivable_amount     = customer_payable - platform_fee
                        （卖家承担运费不扣减，作为销售费用单列）

seller_shipping_fee   = (shipping_bearer = seller ? shipping_fee : 0)

initial_received      = create.received_amount
settled_amount        = initial_received
writeoff_amount       = 0
pending_amount        = receivable_amount - settled_amount - writeoff_amount
received_amount(resp) = settled_amount

gross_profit              = round2(total_amount - total_cost, 2)
gross_rate                = round2(gross_profit / total_amount * 100, 2)
order_contribution_profit = round2(receivable_amount - total_cost - seller_shipping_fee, 2)
order_contribution_rate   = round2(order_contribution_profit / receivable_amount * 100, 2)
```

**结算、预收款退款与核销：**

```text
/settle:
  settled_amount += /settle.amount

/prepay_refund:
  settled_amount -= /prepay_refund.amount

/bad_debt_writeoff:
  writeoff_amount += /bad_debt_writeoff.writeoff_amount

pending_amount = max(0, receivable_amount - settled_amount - writeoff_amount)
received_amount(resp) = settled_amount
```

**口径对照：**

| 业务口径 | API 字段 | 说明 |
| --- | --- | --- |
| 首付/预收款/初始已到账 | `/create.received_amount` | 仅表示开单时登记的初始回款 |
| 累计回款/净已到账 | `settled_amount` | 初始到账 + 回款流水流入 - 预收款退款流出 |
| 兼容字段 | `received_amount` | 响应中与 `settled_amount` 相同；不要把它理解为“首付款快照” |
| 未到账余额/待回款尾款 | `pending_amount` | `receivable_amount - settled_amount - writeoff_amount` |
| 本次回款/尾款回款 | `/settle.amount` | 某一笔流入流水，阶段以 `settle_type` 标记 |
| 已核销坏账 | `writeoff_amount` | 不计入回款，也不隐藏 `receivable_amount` |
| 尾款计划额 | 派生值 | `receivable_amount - /create.received_amount`，不落库 |
| 客户应付 | 派生值 | `total_amount - discount_amount + buyer 承担运费` |
| 卖方实际应收（平台到账金额） | `receivable_amount` | 客户应付 - 平台费；与支付宝/闲鱼账单打款金额一致，卖家承担运费不扣减 |
| 标准毛利 | `gross_profit` | `total_amount - total_cost`，不扣卖家运费/平台费 |
| 订单贡献利润 | `order_contribution_profit` | `receivable_amount - total_cost - 卖家承担运费`；运费作为销售费用在此扣减 |

> 说明：v2.3 起回款、预收款退款、退款流水分别落库；`settled_amount`、`refunded_amount`、`writeoff_amount` 是汇总冗余字段，对账以流水为准。

### 4.2 收款状态流转

| `payment_status` | 触发条件 | 金额关系 |
| --- | --- | --- |
| `pending_settlement` | 开单时 `settled_amount=0` | `pending_amount=receivable_amount-writeoff_amount` |
| `partial_settled` | 有现金到账但未全部收回 | `0 < settled_amount < receivable_amount` |
| `settled` | 现金全部到账 | `settled_amount=receivable_amount`，`pending_amount=writeoff_amount` |

`payment_status` 仅描述现金回款，不因坏账核销自动置为 `settled`；坏账完成度使用 `writeoff_status` 表达。

收款状态独立于物流状态。`/settle` 仅允许 `ship_status=shipped` 或 `delivered` 的销售单；`locked` 单即使已有首付，也不能继续登记尾款，必须先 `/ship`。

### 4.3 物流状态与操作矩阵

| `ship_status` | 含义 | `/ship` | `/confirm_receive` | `/settle` | `/prepay_refund` | `/bad_debt_writeoff` | `/void` | `/return/create` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `locked` | 已开单未出库 | 是 | 否 | 否 | 是 | 否 | 是，且 `settled_amount=0` | 否 |
| `shipped` | 已出库待收货 | 否 | 是 | 是 | 否 | 是 | 否 | 是 |
| `delivered` | 买家已收货 | 否 | 否 | 是 | 否 | 是 | 否 | 是 |
| `returned` | 已全部退货 | 否 | 否 | 否 | 否 | 否 | 否 | 否 |
| `closed` | 已冲红关闭 | 否 | 否 | 否 | 否 | 否 | 否 | 否 |

部分退货时不改变 `ship_status`，仍保持 `shipped/delivered`；全部可退数量退完后才置为 `returned`。

### 4.4 退款字段关系

```text
return_order.total_amount    = Σ return_item.amount
return_order.refund_amount   = 计划退款金额
return_order.refunded_amount = 已完成退款金额
sale_order.refunded_amount   = Σ return_order.refunded_amount
```

规则：

- `refund_amount > 0`：退货单先置 `refund_status=refunding`，通过 `/return/settle` 分次登记退款。
- `refund_amount = 0`：退货单直接置 `refund_status=refunded`，不产生待退款。
- 原销售单的 `refund_status` 只有在当前退货单结清，且没有其他未结清退货单时才置 `refunded`。
- `return_shipping_fee` 记录退货运费金额，`return_shipping_bearer` 表示归属：
  - `seller`：卖家承担，计入售后成本，不直接冲减 `gross_profit`；订单贡献利润如需展示净收益，可在报表层扣减售后成本。
  - `buyer`：买家承担，不参与本单利润成本统计。
- 长期 `refund_status=refunding` 的退货单应由后台任务监控并告警，人工介入处理；v2.3 不定义自动改状态。

### 4.5 三条状态线独立性

| 状态线 | 字段 | 关注点 |
| --- | --- | --- |
| 物流 | `ship_status` | 是否出库、是否收货、是否全部退货、是否关闭 |
| 收款 | `payment_status` | 应收是否全部回款 |
| 退款 | `refund_status` | 是否存在退货退款、退款是否完成 |

示例组合：`ship_status=delivered`、`payment_status=settled`、`refund_status=refunding` 表示“已收货、货款已收齐，但退款仍在处理中”。

### 4.6 资金流水与幂等

**`per_sale_settle_log`（销售资金流水）**

| 字段 | 说明 |
| --- | --- |
| record_id | 流水 ID |
| sale_order_id | 销售单 ID |
| request_id | 幂等号，表内唯一 |
| direction | `inflow` 回款流入 / `outflow` 预收款退款流出 |
| amount | 金额，固定正数 |
| settle_type | `prepay` / `balance` / `partial` / `prepay_refund` |
| settled_time | 资金时间 |
| operator_name | 操作员 |
| remark | 备注 |
| created_at / updated_at / deleted_at | 公共字段 |

**`per_return_settle_log`（退货退款流水）**

| 字段 | 说明 |
| --- | --- |
| record_id | 流水 ID |
| return_order_id | 退货单 ID |
| sale_order_id | 原销售单 ID，便于对账 |
| request_id | 幂等号，表内唯一 |
| amount | 退款流出金额，固定正数 |
| settled_time | 退款到账时间 |
| operator_name | 操作员 |
| remark | 备注 |
| created_at / updated_at / deleted_at | 公共字段 |

幂等规则：

1. `/settle`、`/return/settle`、`/prepay_refund` 必传 `request_id`。
2. 服务端使用数据库唯一索引兜底，不能只依赖先查询后插入。
3. 相同 `request_id` 重复请求：返回原流水结果，响应可带 `idempotent=true`，金额与状态不变。
4. 相同 `request_id` 但金额、单据不一致：返回 409 冲突。
5. 流水创建后不可修改金额；错账通过反向流水补偿。

**流水查询：**

- `POST /api/sale/settle_log/page`：条件支持 `sale_order_id`、`order_no`、`direction`、`settle_type`、`settled_time` 区间、`request_id`。
- `POST /api/sale/return_settle_log/page`：条件支持 `return_order_id`、`sale_order_id`、`sale_order_no`、`settled_time` 区间、`request_id`。
- 响应均为 `PaginationData<...SettleLog>`，列表按 `settled_time DESC, created_at DESC` 排序。

### 4.7 操作日志

新增 `per_operation_log`：

| 字段 | 说明 |
| --- | --- |
| record_id | 日志 ID |
| biz_type | `sale` / `sale_return` |
| biz_id | 销售单或退货单 ID |
| action | `create` / `ship` / `confirm_receive` / `settle` / `return` / `return_settle` / `void` / `prepay_refund` / `bad_debt_writeoff` |
| operator_name | 操作员 |
| operate_time | 操作时间 |
| content | 变更前后关键金额、状态 JSON |
| remark | 备注 |
| created_at / updated_at / deleted_at | 公共字段 |

要求：

1. 开单、出库、确认收货、结算、预收款退款、退货建单、退款结算、冲红、坏账核销必须写日志。
2. 资金类日志与业务更新在同一数据库事务内写入。
3. 日志只追加，不提供业务侧修改和删除。

## 5. 详情与分页

- `/one` → `{"order":SaleOrder,"items":[SaleItem]}`；`/return/one` → `{"order":ReturnOrder,"items":[ReturnItem]}`。
- `/page` 条件：`order_no`/`customer_name`/`channel_id`/`ship_status`/`payment_status`/`refund_status`/`serial_no`（明细子查询）/`sale_time`（两值区间）。
- `/return/page` 条件：`order_no`/`sale_order_no`/`customer_name`。

**响应字段**：
- `SaleOrder`（`per_sale_order`）：`record_id`、`order_no`、`customer_id`、`customer_name`、`channel_id`、`channel_name`、`sale_time`、`total_amount`、`discount_amount`、`shipping_fee`、`shipping_bearer`、`platform_fee`、`receivable_amount`、`settled_amount`、`pending_amount`、`writeoff_amount`、`writeoff_status`、`received_amount`（响应兼容字段，等同 `settled_amount`；创建入参中的 `received_amount` 表示初始已到账）、`payment_status`、`refund_status`、`refunded_amount`、`delivered_at`、`total_cost`、`gross_profit`、`gross_rate`、`order_contribution_profit`、`order_contribution_rate`、`ship_status`、`external_order_no`、`operator_name`、`remark`、`status`。
- `SaleItem`（`per_sale_item`）：`record_id`、`order_id`、`item_type`、`device_id`、`serial_no`、`product_id`、`product_name`、`qty`、`unit_price`、`amount`、`unit_cost`、`cost`、`profit`。
- `ReturnOrder`（`per_return_order`）：`record_id`、`order_no`、`sale_order_id`、`sale_order_no`、`customer_id`、`customer_name`、`return_time`、`total_amount`、`refund_amount`、`return_shipping_fee`、`return_shipping_bearer`、`refund_status`、`refunded_amount`、`settled_at`、`disposal`、`operator_name`、`status`、`remark`。
- `ReturnItem`（`per_return_item`）：`record_id`、`order_id`、`sale_item_id`、`item_type`、`device_id`、`serial_no`、`product_id`、`product_name`、`qty`、`amount`。
- `SaleSettleLog`（`per_sale_settle_log`）：`record_id`、`sale_order_id`、`request_id`、`direction`、`amount`、`settle_type`、`settled_time`、`operator_name`、`remark`。
- `ReturnSettleLog`（`per_return_settle_log`）：`record_id`、`return_order_id`、`sale_order_id`、`request_id`、`amount`、`settled_time`、`operator_name`、`remark`。

## 6. 测试用例

以下用例用于验证销售回款、尾款、物流状态与退货退款的联动。金额单位为元。

### 6.1 销售与回款

| 编号 | 场景 | 请求/前置条件 | 期望结果 |
| --- | --- | --- | --- |
| S-01 | 平台代收单，无初始回款 | `/create` 传 `items.amount=400`，`discount_amount=0`，`received_amount=0` | `receivable_amount=400`，`settled_amount=0`，`pending_amount=400`，`received_amount=0`；`ship_status=locked`；`payment_status=pending_settlement` |
| S-02 | 开单即收首付 | `/create` 传 `received_amount=100`，其余同 S-01 | `settled_amount=100`，`pending_amount=300`，`payment_status=partial_settled`；`ship_status=locked` |
| S-03 | 出库不改变金额 | S-02 后调用 `/ship` | `ship_status=shipped`；金额字段与收款状态不变 |
| S-04 | 出库后补部分回款 | S-03 后调用 `/settle`，`amount=100` | `settled_amount=200`，`pending_amount=200`，`payment_status=partial_settled` |
| S-05 | 登记尾款结清 | S-04 后调用 `/settle`，`amount=200`，`remark=尾款` | `settled_amount=400`，`pending_amount=0`，`payment_status=settled` |
| S-06 | 确认收货不改变回款 | S-05 后调用 `/confirm_receive` | `ship_status=delivered`，记录 `delivered_at`；金额与收款状态不变 |
| S-07 | 超额结算拒绝 | S-05 后再次 `/settle`，`amount=0.01` | 返回 400；金额与状态不变 |
| S-08 | 未出库不能登记尾款 | S-01 未 `/ship` 直接 `/settle` | 返回 400；`ship_status=locked`，`payment_status=pending_settlement` |
| S-09 | 卖家承担运费与平台费 | `items.amount=400`，`discount_amount=20`，`shipping_fee=12`，`shipping_bearer=seller`，`platform_fee=8`，`received_amount=0` | 客户应付为 380；`receivable_amount=372`（=380−8，运费 12 不扣减，作为销售费用），`pending_amount=372`，`payment_status=pending_settlement` |
| S-10 | 买家承担运费 | `items.amount=400`，`discount_amount=20`，`shipping_fee=12`，`shipping_bearer=buyer`，`platform_fee=8`，`received_amount=0` | 客户应付为 392；`receivable_amount=384`，`pending_amount=384` |
| S-11 | 应收为负拒绝 | `total_amount=100`，`discount_amount=0`，`platform_fee=120`（运费不参与应收计算） | `receivable_amount` 为负，返回 400「应收金额不能为负数」 |
| S-12 | 冲红前预收款必须退零 | S-02 后直接调用 `/void` | 返回 400；必须先 `/prepay_refund` 将 `settled_amount` 退至 0 后才可冲红 |

### 6.2 退货与退款

| 编号 | 场景 | 请求/前置条件 | 期望结果 |
| --- | --- | --- | --- |
| R-01 | 配件部分退货金额自动折算 | 原销售明细 `qty=2`、`amount=400`，原单已出库；`/return/create` 传 `qty=1`，`amount=0`，`refund_amount=200` | 退货明细 `amount=200`，退货单 `total_amount=200`、`refund_amount=200`、`refund_status=refunding`；原单保持 `shipped/delivered`，`refund_status=refunding` |
| R-02 | 退货明细金额显式传入 | 原明细 `qty=2`、`amount=400`；`items.qty=1`、`items.amount=180`，`refund_amount=180` | 退货单 `total_amount=180`、`refund_amount=180` |
| R-03 | 退款部分到账 | R-01 后调用 `/return/settle`，`amount=100` | 退货单 `refunded_amount=100`，`refund_status=refunding`；原销售单 `refunded_amount=100`，`refund_status=refunding` |
| R-04 | 退款结清 | R-03 后调用 `/return/settle`，`amount=100` | 退货单 `refunded_amount=200`、`refund_status=refunded`；原销售单 `refunded_amount=200`、`refund_status=refunded` |
| R-05 | 退款金额超过退货金额拒绝 | 退货明细金额合计 200，传 `refund_amount=201` | 返回 400「退款金额不能超过退货金额」 |
| R-06 | 退货数量超限拒绝 | 原明细 `qty=2`，已退 `qty=1`，再传 `items.qty=2` | 返回 400「退货数量超出可退数量」 |
| R-07 | 退货金额超限拒绝 | 原明细 `amount=400`，历史已退金额 200，本次再退 201 | 返回 400「退货金额超出可退金额」 |
| R-08 | 部分退货后仍可继续退货 | 原明细 `qty=2`、`amount=400`，第一次退 `qty=1` | 原单保持 `shipped/delivered`；可再次退 `qty=1` |
| R-09 | 全部退货后原单置为 returned | 原明细 `qty=2`、`amount=400`，累计退货数量达到 2 | 原销售单 `ship_status=returned` |
| R-10 | 多个退货单时销售退款状态 | 原单有两个退货单：A `refund_amount=100`，B `refund_amount=100`；A 已退款结清，B 未结清 | 原销售单保持 `refund_status=refunding`；B 结清后才置 `refunded` |
| R-11 | 零退款退货 | 退货明细金额 200，传 `refund_amount=0` | 退货单 `refund_status=refunded`，不进入退款结算流程；原销售单 `refund_status` 不因本次零退款变为 `refunding` |
| R-12 | 已退款退货单不能再次结算 | R-04 后再调用 `/return/settle` | 返回 400「退货单退款已结清」 |

### 6.3 状态组合断言

| 编号 | 断言 |
| --- | --- |
| C-01 | `ship_status` 与 `payment_status` 相互独立；出库、确认收货不自动改变收款金额 |
| C-02 | `payment_status=settled` 且 `refund_status=refunding` 是合法组合，表示已收齐货款但退款未完成 |
| C-03 | `ship_status=locked` 时不允许 `/settle` 与 `/return/create` |
| C-04 | `ship_status=delivered` 时允许 `/settle` 与 `/return/create`，不允许 `/ship`、`/confirm_receive` |
| C-05 | `refund_status=refunded` 不隐含 `payment_status=settled`；退款与收款分别按各自累计字段判断 |

### 6.4 v2.3 资金流水与新增动作

| 编号 | 场景 | 请求/前置条件 | 期望结果 |
| --- | --- | --- | --- |
| S-13 | Locked 订单预收款退款 | 原单 `receivable_amount=400`、`settled_amount=100`、`ship_status=locked`；`/prepay_refund` 传 `amount=100`、`request_id=P-001` | `settled_amount=0`、`pending_amount=400`；生成 `direction=outflow`、`settle_type=prepay_refund` 流水；买家累计交易额扣减 100；之后可 `/void` |
| S-14 | 结算幂等成功 | `/settle` 第一次传 `request_id=A`、`amount=100` 成功；再次传相同 `request_id`、`amount=100` | 第二次返回成功且 `idempotent=true`；不新增流水，`settled_amount` 不变 |
| S-15 | 幂等号冲突 | 相同 `request_id=A` 但 `amount=200` | 返回 409；不修改金额，不新增流水 |
| S-16 | 回款流水类型 | `/settle` 传 `settle_type=balance`、`amount=200` | 生成 `direction=inflow`、`settle_type=balance`、`amount=200` 流水；汇总字段与流水合计一致 |
| S-17 | 坏账核销部分金额 | 原单 `receivable_amount=400`、`settled_amount=200`、`pending_amount=200`；核销 `writeoff_amount=100` | `writeoff_amount=100`、`pending_amount=100`、`writeoff_status=partial`；`settled_amount` 和 `receivable_amount` 不变 |
| S-18 | 坏账核销结清 | 在 S-17 基础上再核销 100 | `writeoff_amount=200`、`pending_amount=0`、`writeoff_status=written_off`；`payment_status` 仍按现金到账保持 `partial_settled` |
| S-19 | 坏账超额拒绝 | 当前 `pending_amount=100`，核销 `writeoff_amount=101` | 返回 400；金额与状态不变 |
| S-20 | 预收款超额退款 | 当前 `settled_amount=100`，`/prepay_refund` 传 `amount=100.01` | 返回 400；不生成流水，金额不变 |
| R-13 | 卖家承担退货运费 | 退货单 `return_shipping_fee=10`、`return_shipping_bearer=seller` | 10 元计入售后成本；不直接冲减 `gross_profit`；报表可单独统计售后成本 |
| R-14 | 买家承担退货运费 | 退货单 `return_shipping_fee=10`、`return_shipping_bearer=buyer` | 10 元不计入本单售后成本；买家退款金额仍以 `refund_amount` 为准 |
| R-15 | 退货利润回冲 | 原单 `total_amount=400`、`total_cost=250`、`gross_profit=150`、`order_contribution_profit=120`；退货明细金额 200 | `returned_goods_ratio=0.5`；有效 `gross_profit=75`、有效 `order_contribution_profit=60` |
| R-16 | 退款流水幂等 | `/return/settle` 相同 `request_id` 重复提交 | 第二次返回成功且不新增流水；退货单与销售单退款金额不变 |
| R-17 | 退款流水分页 | 完成多笔退款后查询 `/return_settle_log/page` | 每笔退款一条流水；金额合计等于退货单 `refunded_amount` |

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `ship_status` | **非字典字段**：locked / shipped / delivered / returned / closed |
| `payment_status` | **非字典字段**：pending_settlement / partial_settled / settled |
| `refund_status` | **非字典字段**：none / refunding / refunded |
| `shipping_bearer` | **非字典字段**：buyer / seller / platform |
| `return_shipping_bearer` | **非字典字段**：buyer / seller，空默认 seller |
| `settle_type` | **非字典字段**：prepay / balance / partial / prepay_refund |
| `direction` | **非字典字段**：inflow / outflow |
| `writeoff_status` | **非字典字段**：none / partial / written_off |
| `disposal` | **非字典字段**：saleable / repair / disasm / scrap |
| `item_type` | **非字典字段**：device / part（客制成品为 custom） |

## 数据关系说明

```
per_sale_order ─┬─ per_sale_item（device_id/serial_no → per_device；product_id → per_product）
                ├─ per_sale_settle_log（回款/预收款退款流水，request_id 唯一）
                ├─ per_return_order ← per_return_item（sale_item_id，回流整机/回补配件）
                │       └─ per_return_settle_log（退款流水，request_id 唯一）
                └─ per_operation_log（biz_type=sale/sale_return，biz_id=单据ID）
```

## 注意事项

1. 开单即锁定库存，只有 `/ship` 才真正出库；`/void` 仅管理员且未出库可用。
2. 平台代收场景不要在创建时填 `received_amount`；货款到账后通过 `/settle` 分次登记。
3. 配件负库存需系统参数 `part.negative.stock=1` **且**管理员身份，双重条件缺一不可。
4. 退货后设备状态由 `disposal` 决定，追溯记录新增 `return` 类型；退款是否到账由 `refund_status` 独立跟踪。
5. v2.3 的流水、预收款退款、坏账核销、操作日志已随迁移 `20261126163102_sale_v23_settlement_logs` 落地；部署环境执行迁移后方可调用新增接口。
6. P2 规划项：单品优惠、销售改单、销售费用子表、差价补偿、渠道对账导出；不阻塞 v2.3。
