# 商品管理 API 文档

> 更新时间：2026-11-19 10:50:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：商品档案 CRUD、分页、库存预警清单

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 商品创建 | POST | `/api/product/create` | Token | 新建整机/配件/客制商品 |
| 商品更新 | POST | `/api/product/update` | Token | 更新档案（编码不可改） |
| 商品详情 | POST | `/api/product/one` | Token | 按 record_id 查询 |
| 商品删除 | POST | `/api/product/delete` | Token | 软删除 |
| 商品分页 | POST | `/api/product/page` | Token | 条件分页 |
| 库存预警 | POST | `/api/product/warn_list` | Token | 可用库存低于阈值的配件 |

---

## 1. 商品创建

- **路径**：`/api/product/create`；**数据来源**：`per_product`、`per_category`
- **业务逻辑**：校验 `object_type` → 校验 `code` 唯一 → 读取分类回填 `category_code`/`category_name`（序列号前缀来源）→ 生成 record_id 落库，`status` 空默认 `enabled`；库存字段 `qty_available`/`qty_locked`/`avg_cost` 初始 0。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| code | string | 是 | SKU 编码，唯一 | `P-KB-001` | ≤50 |
| name | string | 是 | 商品名称 | `机械键盘 65%` | ≤100 |
| category_id | string | 是 | 分类 ID（须存在） | — | — |
| object_type | string | 是 | `device`/`part`/`custom`（代码内置） | `device` | 三选一 |
| brand_name | string | 否 | 品牌 | `佳达隆` | — |
| model | string | 否 | 型号（DB 列 `model`） | `KB65-X` | — |
| spec | string | 否 | 规格 | `热插拔` | — |
| compat | string | 否 | 兼容说明 | — | — |
| unit | string | 否 | 单位 | `台`/`颗`/`套` | — |
| market_price | float64 | 否 | 市场价 | `399` | 0~10000000 |
| warn_threshold | int | 否 | 配件库存预警阈值 | `10` | 0~1000000 |
| part_params | string | 否 | 配件参数（JSON 串） | `{"轴体":"红轴"}` | — |
| images | string | 否 | 图片（JSON 数组串） | `["url1"]` | — |
| status | string | 否 | 状态 | `enabled` | enabled/disabled，空默认 enabled |
| remark | string | 否 | 备注 | — | — |

- **data**：`{"record_id":"..."}`；错误：编码已存在/非法对象类型/分类不存在→400。

## 2. 其它接口

| 接口 | Body | data | 规则 |
| --- | --- | --- | --- |
| `/update` | `record_id`(必填) + 上述可选字段（不含 code/category_id） | 无 | `status` 非空仅 enabled/disabled |
| `/one` | `GetReq` | `Product` | — |
| `/delete` | `DeleteReq` | 无 | 软删除 |
| `/page` | `QueryPageReq[ProductQueryParams]` | `PaginationData<Product>` | 条件 `code`/`name`/`object_type`/`category_id`/`brand_name`/`status` |
| `/warn_list` | 无 | `[]Product` | `object_type=part && qty_available<=warn_threshold`，按可用库存升序 |

**Product 响应字段**（`per_product`）：`record_id`、`code`、`name`、`category_id`、`category_code`（序列号前缀冗余）、`category_name`、`brand_name`、`object_type`、`model`、`spec`、`compat`、`unit`、`market_price` float64、`avg_cost` float64（加权平均成本，入库时自动计算）、`qty_available` int、`qty_locked` int、`warn_threshold` int、`part_params`、`images`、`status`、`remark` + 公共字段。

**库存成本规则（系统内部，非直接接口）**：
- 入库加权平均：`avg_cost = (原avg_cost×原qty + 本次单价×本次qty) / 新qty`。
- 扣减：仅当 `qty_available >= qty` 成功，否则 `ErrInsufficientStock`。
- 锁定：整机销售锁 `lock_status=1`；配件销售从可用转锁定，负库存开关见 `part.negative.stock`（需管理员）。

## 数据关系说明

```
per_category（分类）── category.code → per_product.category_code（序列号前缀）
per_product（商品）
  ├─ object_type=device：整机档案，收购审核后生成 per_device 单品
  ├─ object_type=part：配件档案，库存数量在 qty_available/qty_locked
  └─ object_type=custom：客制成品，BOM 产出的要求类型
```

## 字典说明

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `object_type` | string | **非字典字段**（代码内置）：`device`/`part`/`custom`，不可自定义 |
| `status` | string | **非字典字段**（代码内置）：`enabled`/`disabled` |

## 注意事项

1. 商品编码唯一，创建后不可修改；`model` 对应数据库列名 `model`，响应 JSON 字段名 `model`。
2. `avg_cost`/`qty_available`/`qty_locked` 由业务单据维护，不通过商品接口写入。
3. 配件预警以 `qty_available <= warn_threshold` 判定，包含等于阈值。