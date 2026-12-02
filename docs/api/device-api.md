# 整机单品 API 文档

> 更新时间：2026-11-28 20:50:00
> 文档版本：v1.1
> 负责人：开发团队

## 更新记录

### v1.1 (2026-11-28)

- [新增] 单品支持品牌、型号、规格、更多属性字段的更新与品牌分页查询

### v1.0 (2026-11-19)

- 初始版本：单品查询、更新、删除、分页、序列号追溯、呆滞清单

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 单品详情 | POST | `/api/device/one` | Token | 按 record_id |
| 按序列号查询 | POST | `/api/device/by_serial` | Token | 按 serial_no |
| 单品更新 | POST | `/api/device/update` | Token | 品牌/型号/规格/属性/成色/瑕疵/故障/实拍/货位/备注 |
| 单品删除 | POST | `/api/device/delete` | Token + 管理员 | 软删除 |
| 单品分页 | POST | `/api/device/page` | Token | 条件分页 |
| 全链路追溯 | POST | `/api/device/trace` | Token | 按序列号聚合 9 类单据轨迹 |
| 呆滞清单 | POST | `/api/device/stagnant` | Token | 在售超期未售单品 |

> `/one`、`/by_serial`、`/trace`、`/stagnant` 支持 JSON/Query 两种绑定；公共约定见 `common-api.md`。

---

## 1. 单品详情 / 按序列号查询

- **Body**：`GetReq{record_id}` 或 `GetBySerialReq{serial_no}`（均必填）；**data**：`Device`。

## 2. 单品更新 / 删除

- `/update` Body：`record_id`(必填)、`brand_name`、`model`、`spec`、`attributes`、`condition_grade`、`flaw_desc`、`faults`、`photos`、`location`、`remark`。**仅允许修改这些字段，状态流转必须走业务单据**；`serial_no` 不可改。`model` 对应响应字段 `model`，`attributes` 为 JSON 对象串。
- `/delete` Body：`DeleteReq`；仅管理员；软删除（hard=true 物理删除）。

## 3. 单品分页

Body：`QueryPageReq[DeviceQueryParams]`。查询条件：`serial_no`、`product_name`、`brand_name`、`object_type`、`status`、`warehouse_id`、`condition_grade`、`seller_name`（Condition[string]）、`lock_status`（Condition[int]）。data：`PaginationData<Device>`。

分页示例：

```json
{"pagination":{"offset":0,"limit":20},"conditions":{"status":{"op":"eq","values":["saleable"]},"lock_status":{"op":"eq","values":[0]}}}
```

## 4. 全链路追溯

- **Body**：`{"serial_no":"KB2611195puovg"}`（必填）。
- **业务逻辑**：按序列号查询单品后，聚合 purchase/qc/repair/assemble/disassembly/transfer/sale/return/scrap 九类单据记录，按时间升序排序。
- **data 字段**：`device` Device 对象；`records` 轨迹数组，每项：`time` time.Time、`doc_type`（单据类型枚举）、`doc_no`（单号）、`action`（动作）、`operator`（操作人）、`detail`（详情，可空）。
- **响应示例**：

```json
{"status":200,"code":0,"data":{"device":{"serial_no":"KB2611195puovg","status":"sold"},"records":[{"time":"2026-11-19T09:00:00+08:00","doc_type":"purchase","doc_no":"CG20261119XXXXXX","action":"收购入库","operator":"admin","detail":"成本150"}]}}
```

## 5. 呆滞清单

- **Body**：`{"days":90}`（`days<=0` 时取系统参数 `device.stagnant.days`，默认 90）。
- **data**：`[]Device`；筛选当前状态可售且入库时间超过阈值的单品。

## Device 响应字段（表 `per_device`）

`record_id`、`serial_no`（唯一）、`product_id`、`product_name`、`category_code`、`brand_name`、`model`、`spec`、`attributes`（JSON 对象串）、`object_type`（device/custom）、`condition_grade`（成色字典值）、`flaw_desc`、`faults`（故障标签 JSON 数组）、`source_type`、`seller_id`、`seller_name`、`purchase_time` time.Time、`cost` float64（收购分摊后成本）、`extra_cost` float64（维修追加成本）、`photos`（JSON 数组串）、`status`（设备状态枚举）、`warehouse_id`、`warehouse_name`、`location`、`lock_status` int（0/1）、`lock_order_id`、`bom_id`、`bom_version`、`remark` + 公共字段。

## 字典说明

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `condition_grade` | string | 成色字典（`condition`），实测值 99new/95new/9new/85new/8new/broken |
| `faults` | string | 故障标签 JSON 数组（`fault` 字典），实测值见 common-api.md |
| `status` | string | **非字典字段**（代码内置）：pending_qc/pending_repair/repairing/saleable/pending_disasm/disassembled/scrapped/sold/returned |
| `lock_status` | int | **非字典字段**（代码内置）：0 未锁、1 已锁 |
| `doc_type` | string | **非字典字段**（代码内置）：purchase/qc/repair/assemble/disassembly/transfer/sale/return/scrap |

## 数据关系说明

```
per_device（单品）
  ├─ serial_no ← per_purchase_item.serial_no（收购审核生成）
  ├─ warehouse_id → per_warehouse.record_id（当前仓位）
  ├─ lock_order_id → per_sale_order.record_id（销售开单锁定）
  └─ per_qc_order / per_repair_order / per_transfer_order / per_return_order 通过 device_id/serial_no 关联
```

## 注意事项

1. 单品状态只能通过质检/维修/组装/拆件/调拨/销售/退货/报废等单据改变。
2. 追溯按 `serial_no` 查询；组装产出的客制成品同样有序列号（`CK` 前缀）。
3. 成本 `cost` 为收购含分摊成本，`extra_cost` 为后续维修追加，在库价值 = 两者之和。