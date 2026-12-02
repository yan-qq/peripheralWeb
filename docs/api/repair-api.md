# 维修管理 API 文档

> 更新时间：2026-11-19 11:15:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：维修工单创建、结单、详情与分页

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 维修建单 | POST | `/api/repair/create` | Token | 待修设备进入维修中 |
| 维修结单 | POST | `/api/repair/finish` | Token | 处理结果、扣减换件库存、追加成本 |
| 维修详情 | POST | `/api/repair/one` | Token | 工单+用料明细 |
| 维修分页 | POST | `/api/repair/page` | Token | 条件分页 |

---

## 1. 维修建单

- **路径**：`/api/repair/create`；**数据来源**：`per_repair_order`、`per_device`
- **业务逻辑**：设备须 `pending_repair`（质检 fail→repair）→ 生成 `WX+日期+随机串` 单号 → 建单 `repairing` → 设备转 `repairing` 并入住维修仓。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| device_id | string | 是 | 待修单品 ID | — | 状态须 pending_repair |
| fault_desc | string | 是 | 故障描述 | `R 键失灵` | 1~500 字符 |
| repair_items_desc | string | 否 | 维修项目说明 | `更换轴体` | — |
| remark | string | 否 | 备注 | — | — |

- **data**：`{"record_id":"...","order_no":"WX..."}`。

## 2. 维修结单

- **路径**：`/api/repair/finish`；仅 `repairing` 工单可结单。
- **业务逻辑**：
  1. 校验结果 ∈ fixed/unfixable/disasm。
  2. 逐项按配件加权平均成本（`product.avg_cost`）计算用料成本 `cost=round2(avg_cost×qty)`，扣减可用库存（不足报错）。
  3. `material_cost=Σcost`，`AddExtraCost` 累加到原设备 `extra_cost`。
  4. 状态流转：`fixed`→设备 `saleable`+可售仓；`unfixable`/`disasm`→`pending_disasm`（无仓位）；工单置 `finished`。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| record_id | string | 是 | 维修工单 ID | — | — |
| result | string | 是 | 维修结果（代码内置） | `fixed` | fixed/unfixable/disasm |
| labor_cost | float64 | 否 | 人工费 | `20` | ≥0 |
| items | array | 否 | 换件用料 | 见下 | — |
| remark | string | 否 | 备注 | — | — |

**items[]**：`product_id`(必填)、`qty`(必填,>0)、`product_name`(空自动补)。

## 3. 详情与分页

- `/one` Body `GetReq` → data：`{"order": RepairOrder, "items": [RepairItem]}`。
- `/page` Body `QueryPageReq[RepairQueryParams]`，条件字段 `order_no`/`serial_no`/`result`/`status`；data：`PaginationData<RepairOrder>`。

**响应字段**：
- `RepairOrder`（`per_repair_order`）：`record_id`、`order_no`、`device_id`、`serial_no`、`fault_desc`、`repair_items_desc`、`labor_cost`、`material_cost`（自动汇总）、`result`、`status`、`remark` + 公共字段。
- `RepairItem`（`per_repair_item`）：`record_id`、`order_id`、`product_id`、`product_name`、`qty`、`unit_cost`（加权平均）、`cost` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `status` | **非字典字段**：repairing / finished |
| `result` | **非字典字段**：fixed 修复 / unfixable 无法修复 / disasm 修复成本高于残值 |

## 数据关系说明

```
per_repair_order ─┬─ per_repair_item（order_id，扣减 per_product.qty_available）
                  └─ per_device（extra_cost 累加 material_cost，status 更新）
```

## 注意事项

1. 结单后不可再修改工单；换件成本计入设备追加成本，影响后续销售毛利与在库价值。
2. 用料库存不足时整单失败（事务回滚）。