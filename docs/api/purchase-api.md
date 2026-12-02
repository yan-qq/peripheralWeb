# 收购管理 API 文档

> 更新时间：2026-11-28 22:18:00
> 文档版本：v2.4
> 负责人：开发团队

## 更新记录

### v2.4 (2026-11-28)

- [修正] 明细成本统一为 `cost=price×qty+feeShare`，配件分摊费用计入库存成本；入库单价按 `cost/qty`
- [修正] 分摊尾差改用“整数分 + 最大余数法”，避免单条 `fee_share` 出现负数
- [完善] 自动商品档案按“分类+名称+品牌+型号+规格”匹配，整机也关联 `product_id`
- [完善] 整机 `object_type` 按分类对象类型写入；分页增加 `category_code` 过滤
- [完善] 到货登记去重、目标为空时重新汇总、`arrived_at` 取最晚到货时间

### v2.3 (2026-11-28)

- [新增] 单据与明细增加到货状态 `arrival_status`：`unarrived` 未到货 / `arrived` 已到货，及到货时间 `arrived_at`
- [新增] `POST /api/purchase/arrive`：审核后按明细批量登记到货，自动汇总单据状态
- [新增] 分页支持 `arrival_status`、`brand_name` 查询条件
- [完善] 品牌字段 `brand_name` 在创建、编辑、详情、分页、审核建档中的使用

### v2.2 (2026-11-28)

- [移除] 单据与明细的到账金额/到账状态字段：`settled_amount`、`pending_amount`、`payment_status`、`settled_at`
- [移除] `POST /api/purchase/settle` 到账登记接口与 `payment_status` 分页条件

### v2.1 (2026-11-28)

- [新增] 收购明细增加 `brand_name` 品牌、`model` 型号、`spec` 规格、`attributes` 更多属性（JSON 对象串）
- [变更] 外设描述字段在审核时同步写入配件档案与整机单品档案

### v2.0 (2026-11-28)

- [变更] 收购明细不再选择商品档案 `product_id`，改为手工填写 `product_name` 并选择 `category_code` 商品分类
- [变更] 审核时配件按“分类 + 商品名称”自动复用或创建配件档案后入库，整机序列号前缀取明细 `category_code`

### v1.3 (2026-11-24)

- [变更] `source_type` 改为字典 `source`，可在基础资料字典中配置启用的收购来源

### v1.2 (2026-11-24)

- [新增] `POST /api/purchase/delete`：仅草稿/待审核状态可删除，事务内同时删除明细
- [新增] `POST /api/purchase/withdraw`：仅待审核状态可撤回审核，pending→draft

### v1.1 (2026-11-20)

- [新增] `POST /api/purchase/update`：仅草稿/待审核状态可编辑，全量替换明细并重算金额

### v1.0 (2026-11-19)

- 初始版本：收购单创建、提交、审核、冲红、详情与分页

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 收购开单 | POST | `/api/purchase/create` | Token | 创建草稿（draft） |
| 编辑收购单 | POST | `/api/purchase/update` | Token | 仅 draft/pending 可编辑 |
| 提交审核 | POST | `/api/purchase/submit` | Token | draft→pending |
| 审核入库 | POST | `/api/purchase/audit` | Token | pending→audited（生成单品/配件入账） |
| 到货登记 | POST | `/api/purchase/arrive` | Token | 仅 audited 可登记，按明细批量标记到货 |
| 冲红 | POST | `/api/purchase/void` | Token | draft/pending→void |
| 删除 | POST | `/api/purchase/delete` | Token | 仅 draft/pending 可删除（同时删明细） |
| 撤回审核 | POST | `/api/purchase/withdraw` | Token | pending→draft |
| 收购详情 | POST | `/api/purchase/one` | Token | 单据+明细 |
| 收购分页 | POST | `/api/purchase/page` | Token | 条件分页 |

---

## 1. 收购开单

- **路径**：`/api/purchase/create`；**数据来源**：`per_purchase_order`、`per_purchase_item`
- **业务逻辑**：校验卖家/来源/商品分类/费用分摊/明细 → 生成 `CG+yyyyMMdd+6位随机串` 单号 → 计算 `items_amount=Σprice×qty`、`total_amount=items_amount+fee_amount` → 按明细计算 `payable_amount=cost=price×qty+分摊费用`、初始化到货状态 → 草稿落库；`purchaser_name` 取当前登录人。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| seller_name | string | 是 | 卖家名称 | `张同学` | 1~100 字符 |
| seller_id | string | 否 | 客户档案 ID | — | — |
| source_type | string | 是 | 来源（字典 `source`，可配置） | `personal` | 必须为字典中启用的 code |
| purchase_time | time.Time | 否 | 收购时间 | `2026-11-19T10:00:00+08:00` | 空取当前 |
| fee_amount | float64 | 否 | 附加费用 | `10` | ≥0 |
| fee_desc | string | 否 | 费用说明 | `交通费` | 有附加费时建议填写 |
| apportion_type | string | 条件必填 | 费用分摊方式 | `by_count` | 有附加费时必填：by_count/by_amount |
| remark | string | 否 | 备注 | — | — |
| items | array | 是 | 收购明细 | 见下 | min=1 |

> `items_amount` / `total_amount` / `arrival_status` / `arrived_at` 及明细上的 `payable_amount` / `fee_share` / `arrived_at` 均为服务层计算字段，创建接口传入会被忽略；明细 `arrival_status` 可传入 `unarrived`/`arrived`，默认 `unarrived`。

**items[] 明细**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| item_type | string | 是 | `device` 整机 / `part` 配件（代码内置） | `device` | 二选一 |
| category_code | string | 是 | 商品分类编码（基础资料分类，代替商品档案选择） | `KB` | 分类须存在且启用；整机须 device/custom，配件须 part |
| product_name | string | 是 | 手工填写的商品名称 | `机械键盘` | 1~100 字符 |
| goods_name | string | 否 | 开单卡片展示名称 | `商品 1` | 空则取 `product_name`，≤100 字符 |
| brand_name | string | 否 | 品牌 | `罗技` | ≤100 字符 |
| model | string | 否 | 型号 | `MX Master 3S` | ≤100 字符 |
| spec | string | 否 | 规格参数（颜色、连接方式、键位/轴体、传感器等） | `石墨黑/三模/87键` | ≤200 字符 |
| attributes | string | 否 | 更多属性 JSON 对象串，存放非标准外设参数 | `{"dpi":40000,"switch":"红轴","layout":"87键"}` | 空则忽略；非空须为合法 JSON 对象，≤2000 字符 |
| condition_grade | string | 整机必填 | 成色 | `95new` | 字典 `condition` |
| flaw_desc | string | 否 | 瑕疵描述 | `键帽打油` | — |
| faults | string | 整机必填 | 故障标签 JSON 数组串 | `["key_fail"]` | 字典 `fault`；整机不允许为空 |
| photos | string | 否 | 实拍图 JSON 数组串 | — | — |
| price | float64 | 是 | 单价 | `150` | >0 |
| qty | int | 是 | 数量 | `1` | 1~100000；整机强制 1 |
| arrival_status | string | 否 | 明细到货状态 | `unarrived` | `unarrived` 未到货 / `arrived` 已到货；空则未到货 |
| remark | string | 否 | 明细备注 | — | — |

> `product_id` 不再接收（传入会被忽略）；审核时按“分类 + 商品名称 + 品牌 + 型号 + 规格”自动复用或创建内部商品档案，配件与整机都会回填 `product_id`。`brand_name`/`model`/`spec`/`attributes` 会同步写入商品档案与整机单品档案。

- **data**：`{"record_id":"...","order_no":"CG20261119XXXXXX"}`。
- **错误示例**：整机缺 `faults` → 400「整机商品必须填写故障清单」。

```json
{"status":400,"code":400,"message":"整机商品必须填写故障清单","errors":[]}
```

## 2. 编辑收购单（仅草稿/待审核）

- **路径**：`/api/purchase/update`；**Body**：与创建接口字段相同，额外 `record_id`（必填）指向要编辑的单据；`order_no`/`status`/`purchaser_name` 传入会被忽略。
- **业务逻辑**：
  1. 校验 `record_id` 非空与单据存在；状态必须为 `draft` 或 `pending`，否则 400「仅草稿/待审核状态可编辑」（**已审核/已冲红单据禁止编辑**）。
  2. 复用创建的明细校验规则：分类存在且启用、分类类型与 `item_type` 匹配、商品名称必填、外设描述字段长度与 JSON 校验、整机成色与故障清单、`price>0`、`qty` 范围、来源与费用分摊规则。
  3. 重算 `items_amount=Σprice×qty`、`total_amount=items_amount+fee_amount`、`payable_amount=cost=price×qty+分摊费用`；整机 `qty` 强制 1；`goods_name` 为空时取 `product_name`。
  4. 按明细 `arrival_status` 重算单据到货状态（全部明细已到货才为 `arrived`）；明细 `arrived_at` 为空且状态为已到货时取 `purchase_time`。
  5. 事务内更新主表 + **全量删除旧明细后重建**（明细 `record_id` 重新生成）；单据号、状态、收购员保持不变。
- **data**：无（成功时响应省略 data 字段）。
- **编辑示例**：

```json
{
  "record_id": "e6bfd783-0a12-48a0-8e0a-cad9a43eab23",
  "seller_name": "编辑后卖家",
  "source_type": "store",
  "fee_amount": 20,
  "apportion_type": "by_amount",
  "remark": "草稿编辑测试",
  "items": [
    { "item_type": "part", "category_code": "SCR", "product_name": "螺丝", "brand_name": "通用", "model": "M2x6", "spec": "不锈钢/十字", "attributes": "{\"head\":\"圆头\",\"count\":20}", "price": 3.3, "qty": 20, "arrival_status": "unarrived" }
  ]
}
```

> 编辑是"全量替换"语义：未出现在 `items` 中的旧明细会被删除，前端需要提交完整明细列表；到货状态按本次提交重算，已审核单据需通过 `/arrive` 登记。

## 3. 提交 / 审核 / 到货 / 撤回 / 冲红 / 删除

`submit`/`audit`/`withdraw`/`void` 的 Body 均为 `{"record_id":"..."}`。

- **submit**：仅 `draft`→`pending`。
- **audit**：仅 `pending`→`audited`；事务内：
  - 费用分摊：`by_count` 按数量比例、`by_amount` 按金额比例，按整数分计算并用最大余数法分配尾差；所有明细 `cost=price×qty+feeShare`，`payable_amount=cost`，配件入库单价为 `cost/qty`。
  - 配件：按“分类 + 商品名称 + 品牌 + 型号 + 规格”查找内部商品档案，不存在则自动建档，再按加权平均成本 `StockIn` 入账。
  - 整机：按同一匹配规则查找/自动创建商品档案并回填 `product_id`，`object_type` 取分类对象类型；以明细 `category_code` 生成唯一 `serial_no`（分类码+yyMMdd+随机串，空则回落 `DEV`），建档 `per_device`，状态 `pending_qc`，入 `pending_qc` 默认仓。
  - 累加卖家 `total_amount`，更新单据状态 `audited`。
- **withdraw**：仅 `pending`→`draft`；已审核单据不可撤回。
- **void**：仅 `draft`/`pending`→`void`；已审核单据不可直接冲红（须走退货/报废）。
- **delete**：Body 为 `DeleteReq`，即 `{"record_id":"...","hard":false}`。仅 `draft`/`pending` 可删除；事务内先物理删除全部明细，再按 `hard` 删除单据（`hard=false` 软删除，`hard=true` 物理删除）。已审核单据不可删除，须走退货/报废。

> `void` 保留单据并标记为 `void`，`delete` 会移除单据及其明细；两者都仅适用于未审核单据。

### 3.1 收购到货登记

- **路径**：`/api/purchase/arrive`；仅 `audited` 单据可登记，按明细批量标记到货。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| record_id | string | 是 | 收购单 ID | — | 单据须存在且为 audited |
| item_ids | array[string] | 是 | 已到货明细 ID 列表 | `["197ef897-..."]` | min=1；每项须属于该单据 |
| arrived_time | time.Time | 否 | 到货时间 | `2026-11-28T15:00:00+08:00` | 空取当前 |

- **到货状态**：

| 取值 | 说明 | 判定 |
| --- | --- | --- |
| `unarrived` | 未到货 | 明细尚未登记到货 |
| `arrived` | 已到货 | 明细已登记到货；单据为全部明细已到货 |

- **业务逻辑**：明细 ID 去重后更新 `arrival_status=arrived`、`arrived_at` → 重新汇总全部明细；若全部明细已到货，单据置为 `arrived`，`arrived_at` 取全部明细中最晚到货时间；已到货明细重复登记会跳过。
- **data**：无（成功时响应省略 data 字段）。
- **请求示例**：

```json
{"record_id":"e6bfd783-0a12-48a0-8e0a-cad9a43eab23","item_ids":["197ef897-f8b7-42cc-9171-f31192e0f426"],"arrived_time":"2026-11-28T15:00:00+08:00"}
```

## 4. 详情与分页

- `/one` Body `GetReq` → data：`{"order": PurchaseOrder, "items": [PurchaseItem]}`。
- `/page` Body：`QueryPageReq[PurchaseQueryParams]`；条件字段 `order_no`、`seller_name`、`source_type`、`status`、`arrival_status`、`brand_name`（关联明细模糊匹配）、`category_code`（关联明细精确匹配），以及 `purchase_time`（`values` 需 2 个时间构成区间）。data：`PaginationData<PurchaseOrder>`。

**响应字段**：
- `PurchaseOrder`（`per_purchase_order`）：`record_id`、`order_no`、`seller_id`、`seller_name`、`source_type`、`purchaser_name`、`purchase_time`、`fee_amount`、`fee_desc`、`apportion_type`、`items_amount`、`total_amount`、`arrival_status`、`arrived_at`、`status`、`remark` + 公共字段。
- `PurchaseItem`（`per_purchase_item`）：`record_id`、`order_id`、`item_type`、`category_code`、`product_id`（审核后配件与整机都会回填内部档案 ID）、`product_name`、`goods_name`、`brand_name`、`model`、`spec`、`attributes`、`serial_no`、`condition_grade`、`flaw_desc`、`faults`、`photos`、`price`、`qty`、`fee_share`、`cost`（行总成本）、`payable_amount`（等于 `cost`）、`arrival_status`、`arrived_at`、`remark` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `source_type` | 字典字段（`per_dict.dict_type=source`），仅可选的启用项有效；默认种子：personal 个人上门 / store 到店出售 / wholesale 同行批量 |
| `category_code` | 非字典字段，来源于 `per_category`（基础资料-商品分类）；整机须 device/custom，配件须 part |
| `arrival_status` | **非字典字段**（代码内置）：unarrived 未到货 / arrived 已到货 |
| `apportion_type` | **非字典字段**（代码内置）：by_count 按数量 / by_amount 按金额 |
| `item_type` | **非字典字段**（代码内置）：device / part |
| `status` | **非字典字段**（代码内置）：draft / pending / audited / void |
| `condition_grade` / `faults[]` | 字典，实测值见 `common-api.md` |

## 数据关系说明

```
per_purchase_order ─┬─ per_purchase_item（order_id）
                    ├─ per_customer.seller_id → total_amount 累加
                    ├─ per_purchase_item.category_code → per_category.code（序列号前缀）
                    ├─ per_purchase_item.product_id → per_product（审核自动复用/建档）
                    └─ per_device（审核生成 serial_no，状态 pending_qc）
```

## 注意事项

1. 收购开单不扣库存、不产生单品；**只有审核通过才入账**。
2. 整机单条 `qty` 必须为 1，一机一序列号；序列号前缀取明细所选分类编码。
3. 明细 `cost` 为行总成本（含分摊附加费用），`payable_amount` 与 `cost` 相等；配件入库单价为 `cost/qty`，用于财务对账，不表示付款状态。
4. 编辑是明细全量替换，前端需提交完整明细列表；到货状态按提交重算。
5. 审核后登记到货请用 `/arrive`，单据在所有明细到货后才标记为 `arrived`；到货登记只更新状态，不改变审核时已完成的入库/建档结果。
