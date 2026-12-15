# 组装管理 API 文档

> 更新时间：2026-12-06
> 文档版本：v1.2
> 负责人：开发团队

## 更新记录

### v1.2 (2026-12-06)

- [新增] 组装开单不再强制依赖 BOM：`bom_id` 可选，支持 `items` 手工自由选料；不加载 BOM 时 `bom_id`/`bom_code`/`bom_version` 为空
- [新增] `output_product_id`/`output_serial`：可手工指定产出成品与序列号，序列号留空自动生成且全局唯一
- [新增] 物料行支持 `unit_cost` 按单微调（不回写商品档案），新增 `unit`/`remark` 字段
- [新增] 组装单 `total_cost`（物料成本 + 人工费），领料明细 `unit`/`remark`
- [新增] `/api/assemble/save_bom`：将实际领料清单保存为新 BOM 配方（可选后置动作）
- [新增] 分页支持 `free_only` 筛选自由组装单，可导出实际领料明细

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
| 组装开单 | POST | `/api/assemble/create` | Token | BOM 可选，自由选料；领料扣库存、成品入库、成本结转 |
| 保存配方 | POST | `/api/assemble/save_bom` | Token | 将组装单实际领料清单保存为新 BOM 配方 |
| 组装详情 | POST | `/api/assemble/one` | Token | 工单 + 实际领料明细 |
| 组装分页 | POST | `/api/assemble/page` | Token | 条件分页，支持自由组装筛选 |

---

## 1. 组装开单

- **路径**：`/api/assemble/create`；**数据来源**：`per_assemble_order`、`per_assemble_item`、`per_bom`、`per_product`、`per_device`
- **业务逻辑**：
  1. `bom_id` 可选：传入时校验配方 `status=enabled` 并作为物料来源与追溯依据；不传则完全按 `items` 自由组装，`bom_id`/`bom_code`/`bom_version` 为空。
  2. 物料来源：`items` 非空时以 `items` 为准（加载 BOM 后临时增删改不回写配方）；`items` 为空时按 BOM 物料清单领料。
  3. 产出成品：`output_product_id` 优先，未传时取 BOM 的产出成品；须启用且为 `custom`。每个物料须启用且为 `part`，同一 SKU 不可重复。
  4. 事务内锁定物料行，逐项校验 `qty_available >= qty`，缺料返回明细；单价取 `unit_cost`（不传用 `avg_cost`），汇总 `material_cost`，扣减可用库存。
  5. 成品总成本 `total_cost=material_cost+labor_cost`，生成 `object_type=custom` 的成品单品：`condition_grade=99new`、`source_type=store`、`status=saleable`、入可售仓；自由组装不写 `bom_id`/`bom_version`。
  6. 单号 `ZZ+日期+随机串`；`output_serial` 不传时取分类码（空则 `CK`）+yyMMdd+随机串，手工传入时校验全局唯一；工单状态 `audited`（提交即生效）。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| bom_id | string | 否 | BOM 配方 ID（可选，须启用） | — | 与 `items` 至少一个 |
| output_product_id | string | 否 | 产出成品商品 ID | — | 未传时取 BOM 产出成品；须启用且为 `custom` |
| output_serial | string | 否 | 成品序列号 | `KB651206AB` | 手工传入须全局唯一，留空自动生成 |
| items | array | 否 | 领料明细 | 见下方 | 与 `bom_id` 至少一个；物料须为启用配件、同一 SKU 不重复 |
| items[].product_id | string | 是 | 物料 SKU ID | — | 必填，`object_type=part` |
| items[].qty | int | 是 | 领用数量 | `2` | >0，且不超过可用库存 |
| items[].unit_cost | float64 | 否 | 单位成本（可微调） | `12.5` | ≥0；不传取 `avg_cost` |
| items[].unit | string | 否 | 单位 | `颗` | 不传取商品档案单位 |
| items[].remark | string | 否 | 说明 | — | ≤200 |
| worker_name | string | 否 | 组装人 | 空取当前登录人 | — |
| assemble_time | time.Time | 否 | 组装时间 | 空取当前 | — |
| labor_cost | float64? | 否 | 人工费 | `50` | ≥0；不传时加载 BOM 取配方标准、自由组装为 0；传 0 表示显式零人工费 |
| batch_no | string | 否 | 批次号 | `BATCH-001` | — |
| remark | string | 否 | 客户定制要求 | — | — |

- **data**：`{"record_id":"...","order_no":"ZZ..."}`；错误：配方停用→400「配方已停用」；物料非配件/停用→400；缺料→400「缺料: 名称 需 X，当前可用 Y」；序列号重复→400；无物料→400。

## 2. 保存配方

- **路径**：`/api/assemble/save_bom`；**业务逻辑**：读取组装单实际领料明细，校验物料不重复后生成一条独立 BOM 记录（不修改原组装单，也不影响历史追溯）。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| order_id | string | 是 | 组装单记录 ID |
| bom_code | string | 否 | 配方编码，不传自动生成 `BOM+日期+随机串` |
| name | string | 否 | 配方名称，不传为「产出成品名 + 配方」 |
| version | string | 否 | 版本，不传 `v1` |
| compat_desc | string | 否 | 兼容说明 |
| remark | string | 否 | 备注 |

- **data**：`{"record_id":"...","bom_code":"BOM...","name":"...","version":"v1"}`；同版本编码已存在→400；明细为空或重复→400。

## 3. 详情与分页

- `/one` Body `GetReq` → data：`{"order": AssembleOrder, "items": [AssembleItem]}`。
- `/page` Body `QueryPageReq[AssembleQueryParams]`，条件字段 `order_no`/`bom_code`/`output_serial`/`worker_name`/`free_only`；`free_only` 非空即筛选 `bom_code=''` 的自由组装单；data：`PaginationData<AssembleOrder>`。
- 导出：前端按当前筛选拉取组装单后逐单取 `/one`，导出**实际领用物料明细**（含物料、用量、单位、单价、成本、说明），而非 BOM 原始清单。

**响应字段**：
- `AssembleOrder`（`per_assemble_order`）：`record_id`、`order_no`、`bom_id`、`bom_code`、`bom_version`（自由组装为空）、`output_product_id`、`output_product_name`、`output_serial`、`output_device_id`、`worker_name`、`assemble_time`、`labor_cost`、`material_cost`、`total_cost`、`batch_no`、`status`、`remark` + 公共字段。
- `AssembleItem`（`per_assemble_item`）：`record_id`、`order_id`、`product_id`、`product_name`、`qty`、`unit`、`unit_cost`、`cost`、`remark` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `status` | **非字典字段**：audited |
| 产出 `object_type` | **非字典字段**：custom（客制成品） |
| 产出 `condition_grade` | 固定 `99new`（字典 `condition` 中存在该值） |

## 数据关系说明

```
per_bom ──(可选)── per_assemble_order(bom_id, bom_version 锁定；自由组装为空)
                        ├─ per_assemble_item（实际领料明细，扣减 per_product.qty_available）
                        └─ per_device(output_device_id，产出成品 serial_no=output_serial)
```

## 注意事项

1. 组装单不强制绑定 BOM：加载 BOM 仅作快捷填充，本次组装以调整后的领料清单为准，不回写配方。
2. 历史工单领料明细已快照，统一按 `per_assemble_item` 追溯实际领用物料与成本；自由组装单 `bom_code` 为空。
3. `labor_cost` 不传时：加载 BOM 取配方标准，自由组装为 0；传 0 表示本次工单零人工费。
4. 产出成品直接置为可售，不经过质检；如业务需要质检，应在组装后补 QC 流程。
5. 发货/组装只影响库存数量与成本，不影响组装追溯链路。
