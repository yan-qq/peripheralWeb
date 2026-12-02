# BOM 配方 API 文档

> 更新时间：2026-11-29 10:00:00
> 文档版本：v1.1
> 负责人：开发团队

## 更新记录

### v1.1 (2026-11-29)

- [变更] 已被组装单引用的配方禁止修改与删除，需新建版本
- [变更] BOM 物料禁止重复 SKU，物料/产出商品须为启用状态
- [变更] 删除配方时同步删除物料明细，避免孤儿数据
- [新增] `status` 仅支持 enabled/disabled

### v1.0 (2026-11-19)

- 初始版本：BOM 配方创建、更新、删除、详情、分页

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 配方创建 | POST | `/api/bom/create` | Token | 新建配方（产出须为 custom 商品） |
| 配方更新 | POST | `/api/bom/update` | Token | 同 CreateReq，record_id 必填；重建物料清单 |
| 配方详情 | POST | `/api/bom/one` | Token | 配方+物料清单 |
| 配方删除 | POST | `/api/bom/delete` | Token | 软删除（hard=true 物理删除） |
| 配方分页 | POST | `/api/bom/page` | Token | 条件分页 |

---

## 1. 配方创建 / 更新

- **数据来源**：`per_bom`、`per_bom_item`、`per_product`
- **业务逻辑**：校验产出商品存在、启用且 `object_type=custom` → 校验每个物料商品存在、启用且 `object_type=part`，同一物料禁止重复 → `bom_code+version` 唯一 → 事务写配方与明细（更新时先删旧明细再重建）；`product_name`/`output_product_name` 空自动补；`status` 空默认 `enabled`，仅允许 enabled/disabled；`labor_cost<0` 拒绝。
- **版本与引用约束**：配方一旦被任意组装单引用，禁止修改（含物料、产出商品、编码/版本）和删除；需要调整配方时请新建版本。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| record_id | string | 更新必填 | 创建时空（服务层生成） | — | — |
| bom_code | string | 是 | 配方编码 | `BOM-KB65-001` | 与 version 组合唯一 |
| name | string | 是 | 配方名称 | `65%键盘标准配方` | — |
| version | string | 是 | 版本 | `v1.0` | — |
| output_product_id | string | 是 | 产出商品 ID | — | 商品须 custom 类型 |
| output_product_name | string | 否 | 产出商品名快照 | 空自动补 | — |
| labor_cost | float64 | 否 | 标准人工费 | `50` | ≥0 |
| compat_desc | string | 否 | 兼容说明 | — | — |
| status | string | 否 | 启用状态 | `enabled` | enabled/disabled，空默认 enabled |
| remark | string | 否 | 备注 | — | — |
| items | array | 是 | 物料清单 | 见下 | min=1 |

**items[]**：`product_id`(必填，part 类型)、`qty`(必填,>0)、`unit`、`product_name`、`remark`。

- **data**：`{"record_id":"..."}`。

## 2. 详情 / 删除 / 分页

- `/one` Body `GetReq` → data：`{"bom": Bom, "items": [BomItem]}`。
- `/delete` Body `DeleteReq` → 无 data；删除前校验组装单引用，删除时同步删除 `per_bom_item`。
- `/page` Body `QueryPageReq[BomQueryParams]`；条件字段 `bom_code`/`name`/`status`；data：`PaginationData<Bom>`。

**响应字段**：
- `Bom`（`per_bom`）：`record_id`、`bom_code`、`name`、`version`、`output_product_id`、`output_product_name`、`labor_cost`、`compat_desc`、`status`、`remark` + 公共字段。
- `BomItem`（`per_bom_item`）：`record_id`、`bom_id`、`product_id`、`product_name`、`qty`、`unit`、`remark` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `status` / 商品 `object_type` | **非字典字段**（代码内置）；产出必须 `custom`，物料必须 `part` |

## 数据关系说明

```
per_bom ─┬─ per_bom_item（bom_id → per_product，物料须 part）
         └─ per_assemble_order（bom_id + bom_version 锁定，驱动领料与产出）
```

## 注意事项

1. 配方启停由 `status` 控制，已停用配方不能用于组装。
2. 已被组装单引用的配方不可修改或删除；历史组装工单的领料明细已在 `per_assemble_item` 快照，但 BOM 配方本身通过新建版本维护。
3. 产出必须是启用的 `custom` 类型商品；普通 `device` 商品不能作为 BOM 产出。
4. 同一 BOM 内同一物料只能出现一次，需要合并数量后再提交。
5. 删除配方会同步删除物料明细；硬删除后不可恢复。