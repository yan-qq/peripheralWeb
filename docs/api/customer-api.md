# 客户管理 API 文档

> 更新时间：2026-11-19 10:45:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：客户 CRUD 与分页查询

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 客户创建 | POST | `/api/customer/create` | Token | 新增买家/卖家 |
| 客户更新 | POST | `/api/customer/update` | Token | 更新客户档案 |
| 客户详情 | POST | `/api/customer/one` | Token | 按 record_id 查询 |
| 客户删除 | POST | `/api/customer/delete` | Token | 软删除（hard=true 物理删除） |
| 客户分页 | POST | `/api/customer/page` | Token | 条件分页 |

> 公共响应/分页/错误码见 `common-api.md`。

---

## 1. 客户创建

- **路径**：`/api/customer/create`；**数据来源**：`per_customer`
- **业务逻辑**：校验 `customer_type` ∈ seller/buyer → 生成 record_id → 写入；`flag` 空默认 `normal`；`total_amount` 初始化 0，后续由收购审核与销售到账结算（`settle`）累加；退货退款不在该字段扣减，以销售/退货单的 `settled`/`refunded` 字段为准，不允许前端写入。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| customer_type | string | 是 | 客户类型（代码内置） | `seller` | seller/buyer |
| name | string | 是 | 姓名/名称 | `张同学` | ≤100 |
| phone | string | 否 | 电话 | `13800000000` | — |
| wechat | string | 否 | 微信 | `zhangsan` | — |
| address | string | 否 | 地址 | — | — |
| flag | string | 否 | 客户标记（代码内置） | `normal` | normal/caution，空默认 normal |
| preference | string | 否 | 偏好 | — | — |
| remark | string | 否 | 备注 | — | — |

- **data**：`{"record_id":"..."}`；错误：非法类型/姓名超长→400。

## 2. 其它接口

| 接口 | Body | data | 规则 |
| --- | --- | --- | --- |
| `/update` | `record_id`(必填)、`name`、`phone`、`wechat`、`address`、`flag`、`preference`、`remark` | 无 | `customer_type` 不可改 |
| `/one` | `GetReq` | `Customer` | — |
| `/delete` | `DeleteReq` | 无 | 软删除 |
| `/page` | `QueryPageReq[CustomerQueryParams]` | `PaginationData<Customer>` | 条件 `customer_type`/`name`/`phone`/`flag` |

**Customer 响应字段**（`per_customer`）：`record_id`、`customer_type`（seller/buyer）、`name`、`phone`、`wechat`、`address`、`flag`（normal/caution）、`total_amount` float64（累计交易额，系统累加）、`preference`、`remark` + 公共字段。

**分页示例**：

```json
{"pagination":{"offset":0,"limit":20},"conditions":{"customer_type":{"op":"eq","values":["buyer"]},"name":{"op":"like","values":["张"]}}}
```

## 数据关系说明

```
per_customer（客户）
  ├─ record_id（主键）
  ├─ customer_type：seller（收购卖家）/ buyer（销售买家）
  └─ total_amount：由 per_purchase_order.audit 与 per_sale_order.settle 累加；退款到账（per_sale_order.return/settle）同步扣减，明细以销售/退货单的 settled/refunded 字段为准
```

## 注意事项

1. `total_amount` 为系统维护字段，创建/更新接口不写入。
2. 客户标记 `caution` 用于业务提醒，非字典字段，不可自定义。