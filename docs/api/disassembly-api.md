# 拆件管理 API 文档

> 更新时间：2026-11-29 10:00:00
> 文档版本：v1.1
> 负责人：开发团队

## 更新记录

### v1.1 (2026-11-29)

- [变更] 客制改配拆件强制校验设备来源 BOM，拆出物料与数量不得超过 BOM 用量
- [变更] 拆出物料必须为启用的配件商品（`object_type=part`）
- [变更] 事务内锁定设备与物料，设备状态条件更新，防止并发覆盖
- [变更] `loss_amount`、`unit_cost` 改为可空：不传自动取值，传 0 表示显式零值

### v1.0 (2026-11-19)

- 初始版本：拆件单（原机退出库存、配件回补）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 拆件开单 | POST | `/api/disassembly/create` | Token | 提交即生效 |
| 拆件详情 | POST | `/api/disassembly/one` | Token | 工单+拆出配件 |
| 拆件分页 | POST | `/api/disassembly/page` | Token | 条件分页 |

---

## 1. 拆件开单

- **路径**：`/api/disassembly/create`；**数据来源**：`per_disassembly_order`、`per_disassembly_item`、`per_device`、`per_product`
- **业务逻辑**：
  1. 校验拆件类型：`device`（整机拆件）须设备状态 `pending_disasm`；`custom`（客制逆向改配）须设备 `object_type=custom` 且状态 `saleable`；已锁定设备禁止拆件。
  2. `custom` 拆件必须存在设备来源 `bom_id`，拆出物料必须属于该 BOM，且同一物料的累计拆出数量不得超过 BOM 用量。
  3. 拆出物料必须为启用的配件商品（`object_type=part`）；`unit_cost` 不传取 `product.avg_cost`，传 0 表示显式零成本；`cost=round2(unit_cost×qty)`。
  4. `loss_amount` 不传时自动 = `round2(device.cost+device.extra_cost-Σcost)`，负数归零；传 0 表示显式零损失，禁止负数。
  5. 事务内锁定设备与物料，逐件加权平均回补配件库存 → 写工单 → 原机条件更新为 `disassembled` 并清空仓位；单号 `CJ+日期+随机串`，状态 `audited`。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| disasm_type | string | 是 | 拆件类型（代码内置） | `device` | device/custom |
| device_id | string | 是 | 原机单品 ID | — | 状态/锁定校验 |
| disassembler_name | string | 否 | 拆件人 | 空取当前登录人 | — |
| disasm_time | time.Time | 否 | 拆件时间 | 空取当前 | — |
| loss_amount | float64? | 否 | 报废损失 | `120` | ≥0；不传按账面差额自动计算，传 0 表示显式零损失 |
| remark | string | 否 | 备注 | — | — |
| items | array | 是 | 拆出配件明细 | 见下 | min=1 |

**items[]**：`product_id`(必填，须启用且为 part 类型)、`qty`(必填，1~100000)、`unit_cost`(可选，不传取账面成本，传 0 表示显式零成本)、`product_name`(空自动补)。`custom` 拆件时同一物料的累计数量不得超过 BOM 用量。

- **data**：`{"record_id":"...","order_no":"CJ..."}`；错误：状态不符/设备锁定→400；明细为空→400。

## 2. 详情与分页

- `/one` Body `GetReq` → data：`{"order": DisassemblyOrder, "items": [DisassemblyItem]}`。
- `/page` Body `QueryPageReq[DisassemblyQueryParams]`，条件字段 `order_no`/`serial_no`/`disasm_type`；data：`PaginationData<DisassemblyOrder>`。

**响应字段**：
- `DisassemblyOrder`（`per_disassembly_order`）：`record_id`、`order_no`、`disasm_type`、`device_id`、`serial_no`、`disassembler_name`、`disasm_time`、`loss_amount`、`status`、`remark` + 公共字段。
- `DisassemblyItem`（`per_disassembly_item`）：`record_id`、`order_id`、`product_id`、`product_name`、`qty`、`unit_cost`（拆解时点账面成本）、`cost` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `disasm_type` | **非字典字段**（代码内置）：device 无法修复整机 / custom 客制成品逆向拆件 |
| `status` | **非字典字段**：audited |

## 数据关系说明

```
per_device(disassembled) ← per_disassembly_order(device_id)
    ├─ per_device.bom_id → per_bom/per_bom_item（custom 拆件物料与数量上限）
    └─ per_disassembly_item → per_product（加权平均 StockIn 回补 qty_available/avg_cost）
```

## 注意事项

1. 拆件后原机退出库存（状态 `disassembled`、清空仓位），配件以账面成本回补，不产生新的采购成本。
2. `custom` 拆件只允许拆出设备来源 BOM 中的配件，且累计数量不能超过 BOM 单台用量；允许少拆（损坏件不回收）。
3. `loss_amount` 不传时按账面差额计算；传 0 表示显式零损失；负数会被拒绝。
4. `unit_cost` 不传时取商品账面成本；显式传入 0 表示零成本入账，需谨慎使用。
5. 追溯记录中会出现 `disassembly` 类型，记录原机序列号。