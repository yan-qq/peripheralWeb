# 基础资料 API 文档

> 更新时间：2026-11-19 10:40:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：仓库、渠道、字典、分类、品牌、系统参数六组基础资料接口

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 仓库创建 | POST | `/api/basic/warehouse/create` | Token | 仓库档案 |
| 仓库更新 | POST | `/api/basic/warehouse/update` | Token | 仓库档案 |
| 仓库详情 | POST | `/api/basic/warehouse/one` | Token | 仓库档案 |
| 仓库删除 | POST | `/api/basic/warehouse/delete` | Token | 仓库档案 |
| 仓库分页 | POST | `/api/basic/warehouse/page` | Token | 仓库档案 |
| 渠道创建 | POST | `/api/basic/channel/create` | Token | 销售渠道 |
| 渠道更新 | POST | `/api/basic/channel/update` | Token | 销售渠道 |
| 渠道详情 | POST | `/api/basic/channel/one` | Token | 销售渠道 |
| 渠道删除 | POST | `/api/basic/channel/delete` | Token | 销售渠道 |
| 渠道分页 | POST | `/api/basic/channel/page` | Token | 销售渠道 |
| 字典创建 | POST | `/api/basic/dict/create` | Token | 成色/故障标签 |
| 字典更新 | POST | `/api/basic/dict/update` | Token | 成色/故障标签 |
| 字典详情 | POST | `/api/basic/dict/one` | Token | 成色/故障标签 |
| 字典删除 | POST | `/api/basic/dict/delete` | Token | 成色/故障标签 |
| 字典分页 | POST | `/api/basic/dict/page` | Token | 成色/故障标签 |
| 字典按类型列表 | POST | `/api/basic/dict/list_by_type` | Token | 仅返回启用项 |
| 分类创建 | POST | `/api/basic/category/create` | Token | 商品分类（序列号前缀） |
| 分类更新 | POST | `/api/basic/category/update` | Token | 商品分类（序列号前缀） |
| 分类详情 | POST | `/api/basic/category/one` | Token | 商品分类（序列号前缀） |
| 分类删除 | POST | `/api/basic/category/delete` | Token | 商品分类（序列号前缀） |
| 分类分页 | POST | `/api/basic/category/page` | Token | 商品分类（序列号前缀） |
| 品牌创建 | POST | `/api/basic/brand/create` | Token | 品牌档案 |
| 品牌更新 | POST | `/api/basic/brand/update` | Token | 品牌档案 |
| 品牌详情 | POST | `/api/basic/brand/one` | Token | 品牌档案 |
| 品牌删除 | POST | `/api/basic/brand/delete` | Token | 品牌档案 |
| 品牌分页 | POST | `/api/basic/brand/page` | Token | 品牌档案 |
| 系统参数创建 | POST | `/api/basic/sys_param/create` | Token + 管理员 | 系统配置 |
| 系统参数更新 | POST | `/api/basic/sys_param/update` | Token + 管理员 | 系统配置 |
| 系统参数详情 | POST | `/api/basic/sys_param/one` | Token + 管理员 | 系统配置 |
| 系统参数删除 | POST | `/api/basic/sys_param/delete` | Token + 管理员 | 系统配置 |
| 系统参数分页 | POST | `/api/basic/sys_param/page` | Token + 管理员 | 系统配置 |
| 系统参数按键查 | POST | `/api/basic/sys_param/get_by_key` | Token + 管理员 | 系统配置 |

> 每个路径都是独立接口，末尾动作段为固定字面量。调用时必须写完整路径（如 `/api/basic/category/page`、`/api/basic/category/create`），不存在括号展开或路径参数。
>
> `get_by_key` 仅路由层限制管理员；其余 sys_param 接口路由 + Service 双重校验。公共约定见 `common-api.md`。

---

> 以下各章节中的 `/warehouse/...`、`/channel/...` 等路径均相对于 `/api/basic`，完整路径按上方接口列表拼接。

## 1. 仓库

**数据来源**：`per_warehouse`。创建/更新/删除/详情/分页均为标准结构（见公共约定）。

| 接口 | Body | data |
| --- | --- | --- |
| `/warehouse/create` | `code`(必填)、`name`(必填)、`warehouse_type`(必填)、`location`、`status`、`remark` | `CreateRes` |
| `/warehouse/update` | `record_id`(必填)、`name`、`location`、`status`、`remark` | 无 |
| `/warehouse/one` | `GetReq` | `Warehouse` |
| `/warehouse/delete` | `DeleteReq` | 无 |
| `/warehouse/page` | `QueryPageReq[WarehouseQueryParams]` | `PaginationData<Warehouse>` |

- **校验**：`code`≤50、`name`≤100；`warehouse_type` 必须 ∈ `pending_qc`/`saleable`/`repair`/`part`/`scrap`（代码内置，非字典）；`status` 空默认 `enabled`。
- **查询条件**：`code`、`name`、`warehouse_type`、`status`（Condition[string]）。
- **响应字段**：`record_id`、`code`、`name`、`warehouse_type`、`location`、`status`、`remark` + 公共字段。
- **默认种子（API 实测）**：`W01` pending_qc / `W02` saleable / `W03` repair / `W04` part / `W05` scrap。各类型默认仓位按 `created_at asc` 取启用首条。

## 2. 渠道

**数据来源**：`per_channel`。结构同仓库。

| 接口 | Body | data |
| --- | --- | --- |
| `/channel/create` | `code`(必填)、`name`(必填)、`markup_percent` float64、`status`、`remark` | `CreateRes` |
| `/channel/update` | `record_id`(必填)、`name`、`markup_percent`、`status`、`remark` | 无 |
| `/channel/one`/`delete`/`page` | 标准 | `Channel` / 无 / 分页 |

- **校验**：`code`≤50、`name`≤100、`markup_percent∈[0,10000]`；查询条件 `code`/`name`/`status`。
- **响应字段**：`record_id`、`code`、`name`、`markup_percent`（加价百分比，decimal(5,2)）、`status`、`remark`。
- **默认种子（API 实测）**：`xianyu` 闲鱼、`dyshop` 抖音小店、`dylive` 抖音直播、`wechat` 微信私域、`store` 线下门店、`wholesale` 同行批发。

## 3. 字典

**数据来源**：`per_dict`。结构同仓库；另有 `list_by_type`。

| 接口 | Body | data |
| --- | --- | --- |
| `/dict/create` | `dict_type`(必填)、`code`(必填)、`label`(必填)、`sequence` int、`status`、`remark` | `CreateRes` |
| `/dict/update` | `record_id`(必填)、`label`、`sequence`、`status`、`remark` | 无 |
| `/dict/list_by_type` | `dict_type`(必填) | `[]Dict` |

- **校验**：`dict_type`≤30、`code`≤50、`label`≤100；`list_by_type` 仅返回 `status=enabled`，按 `sequence asc`。
- **查询条件**：`dict_type`/`code`/`label`/`status`；响应字段：`record_id`、`dict_type`、`code`、`label`、`sequence`、`status`、`remark`。
- **字典类型与取值（API 实测，详见 common-api.md）**：`condition` 成色 6 项、`fault` 故障标签 7 项。

## 4. 分类

**数据来源**：`per_category`。分类 `code` 用作整机序列号前缀。

| 接口 | Body | data |
| --- | --- | --- |
| `/category/create` | `code`(必填，≤20)、`name`(必填)、`object_type`(必填)、`sequence`、`status`、`remark` | `CreateRes` |
| `/category/update` | `record_id`(必填)、`name`、`sequence`、`status`、`remark` | 无 |
| `/category/one`/`delete`/`page` | 标准 | `Category` / 无 / 分页 |

- `object_type` ∈ `device`/`part`/`custom`（代码内置，非字典）；查询条件 `code`/`name`/`object_type`/`status`。
- 响应字段：`record_id`、`code`（序列号前缀）、`name`、`object_type`、`sequence`、`status`、`remark`。

## 5. 品牌

**数据来源**：`per_brand`。`create`：`code`(必填,≤50)、`name`(必填,≤100)、`remark`；`update`：`record_id`(必填)、`name`、`remark`。查询条件 `code`/`name`。响应字段：`record_id`、`code`、`name`、`remark`。

## 6. 系统参数

**数据来源**：`per_system_param`，全部接口需管理员。

| 接口 | Body | data |
| --- | --- | --- |
| `/sys_param/create` | 直接绑定实体：`param_key`(必填)、`param_value`(必填)、`remark` | `CreateRes` |
| `/sys_param/update` | `record_id`(必填)、`param_value`(必填)、`remark` | 无 |
| `/sys_param/get_by_key` | `param_key`(必填) | `{param_key, param_value}` |
| `/sys_param/one`/`delete`/`page` | 标准 | `SystemParam` / 无 / 分页 |

- 查询条件：`param_key`。响应字段：`record_id`、`param_key`、`param_value`、`remark`。
- **关键参数**：`part.negative.stock`（配件负库存，值 `1` 且管理员才可突破）、`device.stagnant.days`（呆滞天数，默认 90）。

## 数据关系说明

```
per_category（分类）── code 被 per_product 冗余为 category_code，用于生成序列号
per_dict（字典）── dict_type=condition/fault，被收购/质检明细引用
per_warehouse（仓库）── warehouse_type 决定各业务单据目标仓位
per_system_param（系统参数）── key-value 控制全局开关
```

## 错误响应

| 场景 | message |
| --- | --- |
| 编码重复/非法枚举/长度超限 | 参数错误（400） |
| 非管理员调用 sys_param | 无权限（403） |
| 参数键不存在 | `GetByKey` 返回资源不存在错误 |

## 注意事项

1. 基础资料删除为软删除，已被业务单据引用的记录删除后历史单据仍显示原快照名称。
2. `status` 为空创建时统一默认 `enabled`。
3. 字典值以 common-api.md 实测值为准，前端不得硬编码其它编码。