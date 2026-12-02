# 公共约定 API 文档（全部模块通用）

> 更新时间：2026-11-19 10:30:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：统一响应、认证、分页查询、通用请求、枚举与字典取值

---

## 1. 服务与路由

- 服务监听 `http://127.0.0.1:8090`（默认配置 `cmd/peripheral/configs/config.toml`，端口以实际部署为准）。
- 健康检查 `GET /healthz`（无需认证），登录 `POST /authx/login`（无需认证）。
- 全部业务接口前缀 `/api`，需 `Authorization: Bearer <token>`；错误码与响应结构见下。

## 2. 响应结构

成功（`status=200, code=0`）：

```json
{ "status": 200, "code": 0, "message": "", "data": {}, "errors": [] }
```

失败：`status`/`code` 与 HTTP 状态码一致，`message` 为错误说明，`errors` 为错误详情数组。

| 状态码 | 说明 |
| --- | --- |
| 400 | 参数或业务规则错误 |
| 401 | Token 缺失/无效/过期，或账号密码错误 |
| 403 | 无权限（非管理员调用管理员接口、账号禁用） |
| 404 | 资源不存在 |
| 500 | 服务端异常 |

## 3. 认证

- 登录返回 `data.token`，有效期 24 小时（`auth.expire_hours`，配置可调）。
- JWT claims：`user_id`、`user_name`、`role`、`iat`、`exp`。
- 角色：`admin` / `purchaser` / `qc_repairer` / `assembler` / `sales` / `keeper`；标注「管理员」的接口要求 `role=admin`。

## 4. 通用请求结构

| 结构 | 字段 | 说明 |
| --- | --- | --- |
| `Pagination` | `offset` int, `limit` int, `sort` string? | 分页；`limit<=0→20`，`>1000→1000`，`offset<0→0`；`sort` 如 `created_at desc,id desc`，白名单过滤 |
| `QueryPageReq[P]` | `pagination: Pagination`, `conditions: P` | 分页查询体；`P` 为模块查询参数，字段均为 `{op, values}` 条件对象 |
| `Condition[T]` | `op` string?, `values` []T? | 操作符：`eq`（默认）、`ne`、`like`（自动包 `%`）、`gt`、`gte`、`lt`、`lte`、`in`、`between`；`purchase_time`/`sale_time` 区间需 `values` 两个值 |
| `GetReq` | `record_id` string(必填), `extra` string? | 单条查询 |
| `DeleteReq` | `record_id` string(必填), `hard` bool | `hard=true` 物理删除，否则软删除 |
| `RecordIdReq` | `record_id` string(必填) | 提交/审核/冲红/出库 |
| `CreateRes` | `record_id` string | 创建成功返回 |
| `OrderNoRes` | `record_id` string, `order_no` string | 单据创建成功返回 |
| `PaginationData[T]` | `pagination`, `list` []T, `total` int, `hasNext` bool? | 分页结果 |

所有实体共有字段（内嵌 `Model`）：`id`（26 位 ULID）、`created_at`、`updated_at`、`operator_id`、`created_by`；`deleted_at` 不返回。所有 `record_id` 由服务端生成，前端传入忽略。

## 5. 单据号与序列号

- 单据号 = 前缀 + `yyyyMMdd` + 6 位随机串：`CG` 收购、`ZJ` 质检、`WX` 维修、`ZZ` 组装、`CJ` 拆件、`DB` 调拨、`PD` 盘点、`BF` 报废、`XS` 销售、`TH` 退货。
- 整机序列号 = 分类编码（空则 `DEV`，组装空则 `CK`）+ `yyMMdd` + 6 位随机串，唯一索引兜底。

## 6. 枚举（代码内置，非字典字段，不可自定义）

| 分类 | 取值 |
| --- | --- |
| 通用状态 | `enabled` / `disabled` |
| 单据状态 | `draft` / `pending` / `audited` / `void`（销售出库另用 `locked`/`shipped`/`returned`/`closed`；维修工单 `repairing`/`finished`） |
| 对象类型 | `device` 整机 / `part` 配件 / `custom` 客制化成品 |
| 仓库类型 | `pending_qc` / `saleable` / `repair` / `part` / `scrap` |
| 收购来源 | `personal` / `store` / `wholesale` |
| 费用分摊 | `by_count` / `by_amount` |
| 设备状态 | `pending_qc` / `pending_repair` / `repairing` / `saleable` / `pending_disasm` / `disassembled` / `scrapped` / `sold` / `returned` |
| 设备锁定 | `0` 未锁 / `1` 已锁 |
| 质检结论/流向 | `pass` / `fail`；流向 `saleable` / `repair` / `disasm` / `scrap` |
| 维修结果 | `fixed` / `unfixable` / `disasm` |
| 退货去向 | `saleable` / `repair` / `disasm` / `scrap` |
| 拆件类型 | `device` / `custom` |
| 客户类型/标记 | `seller` / `buyer`；`normal` / `caution` |
| 字典类型 | `condition` 成色 / `fault` 故障标签 |

## 7. 字典取值（已通过 `/api/basic/dict/list_by_type` 实际查询验证）

| 字典类型 | 编码:名称 |
| --- | --- |
| `condition`（成色） | `99new`:99新, `95new`:95新, `9new`:9新, `85new`:85新, `8new`:8新, `broken`:故障机 |
| `fault`（故障标签） | `key_fail`:按键失灵, `double_click`:轴体连击, `light_abnormal`:灯效异常, `shell_crack`:外壳开裂, `port_loose`:接口松动, `water_trace`:进水痕迹, `cap_missing`:缺键帽 |

默认仓库种子（`/api/basic/warehouse/page` 实测）：`W01`=`pending_qc`、`W02`=`saleable`、`W03`=`repair`、`W04`=`part`、`W05`=`scrap`。
默认渠道种子（`/api/basic/channel/page` 实测）：`xianyu` 闲鱼、`dyshop` 抖音小店、`dylive` 抖音直播、`wechat` 微信私域、`store` 线下门店、`wholesale` 同行批发。

## 8. 系统参数键

| 参数键 | 含义 | 默认值 |
| --- | --- | --- |
| `part.negative.stock` | 允许配件负库存（值 `1` 开启，且仍需管理员授权） | 关闭 |
| `device.stagnant.days` | 呆滞单品天数阈值 | 90 |