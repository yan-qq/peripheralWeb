# 商品管理 API 测试用例

> 依据：`product-api.md` v1.0、`common-api.md` v1.0
> 适用服务：默认 `http://127.0.0.1:8090`（以实际部署为准）

## 测试前准备

1. 登录获取 Token：

```bash
curl -s -X POST http://127.0.0.1:8090/authx/login \
  -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"admin123"}'
```

取响应 `data.token`，后续请求携带 `Authorization: Bearer {TOKEN}`。

2. 准备有效分类 ID（创建商品时 `category_id` 必须已存在）：

```bash
# 整机分类，取响应 list[0].record_id 作为 {CATEGORY_DEVICE_ID}
curl -s -X POST http://127.0.0.1:8090/api/basic/category/page \
  -H 'Authorization: Bearer {TOKEN}' -H 'Content-Type: application/json' \
  -d '{"pagination":{"offset":0,"limit":20},"conditions":{"object_type":{"op":"eq","values":["device"]}}}'

# 配件分类，取响应 list[0].record_id 作为 {CATEGORY_PART_ID}
curl -s -X POST http://127.0.0.1:8090/api/basic/category/page \
  -H 'Authorization: Bearer {TOKEN}' -H 'Content-Type: application/json' \
  -d '{"pagination":{"offset":0,"limit":20},"conditions":{"object_type":{"op":"eq","values":["part"]}}}'
```

3. 为避免编码唯一冲突，示例中的编码请追加时间戳，例如 `P-KB-001-20261123`。

4. 所有成功响应均需满足公共结构：`status=200`、`code=0`、`message=""`、`errors=[]`。

## 用例汇总

| 用例编号 | 接口 | 场景 | 预期结果 |
| --- | --- | --- | --- |
| TC-PRODUCT-001 | `/api/product/create` | 创建整机商品（必填字段齐全） | 创建成功，返回 `record_id`；分类信息回填；库存与成本初始为 0 |
| TC-PRODUCT-002 | `/api/product/create` | 重复 `code` 创建 | 400，提示编码已存在 |
| TC-PRODUCT-003 | `/api/product/create` | 非法 `object_type` | 400，非法对象类型 |
| TC-PRODUCT-004 | `/api/product/create` | `category_id` 不存在 | 400，分类不存在 |
| TC-PRODUCT-005 | `/api/product/create` + `/api/product/warn_list` | 配件预警阈值命中 | 新建配件出现在预警清单，且按可用库存升序 |
| TC-PRODUCT-006 | `/api/product/update` | 更新档案并尝试改编码/分类 | 更新成功；`code`/`category_id` 保持不变 |
| TC-PRODUCT-007 | `/api/product/page` | 多条件分页查询 | 返回符合条件的记录，`total` 与过滤结果一致 |
| TC-PRODUCT-008 | `/api/product/one` + `/api/product/delete` | 详情查询与软删除 | 详情字段完整；删除后查询不到该记录 |

---

## TC-PRODUCT-001 创建整机商品成功

**请求**

```http
POST /api/product/create
Authorization: Bearer {TOKEN}
Content-Type: application/json
```

```json
{
  "code": "P-KB-001",
  "name": "机械键盘 65%",
  "category_id": "{CATEGORY_DEVICE_ID}",
  "object_type": "device",
  "brand_name": "佳达隆",
  "model": "KB65-X",
  "spec": "热插拔",
  "unit": "台",
  "market_price": 399,
  "remark": "测试用例"
}
```

**断言**

- `data.record_id` 非空（26 位 ULID）。
- `/api/product/one` 回读该记录：`status=enabled`（空值默认）、`category_code`/`category_name` 已按分类回填。
- `qty_available=0`、`qty_locked=0`、`avg_cost=0`。
- `object_type=device`、`model=KB65-X`。

---

## TC-PRODUCT-002 重复编码创建失败

**前置**：TC-PRODUCT-001 已创建 `code=P-KB-001`。

**请求**：`POST /api/product/create`，Body 仅修改 `code` 为已存在值、另起一个新 `name`。

```json
{
  "code": "P-KB-001",
  "name": "重复编码测试",
  "category_id": "{CATEGORY_DEVICE_ID}",
  "object_type": "device"
}
```

**断言**

- `status=400`、`code=400`。
- `message` 包含编码已存在语义。
- 不产生新 `record_id`。

---

## TC-PRODUCT-003 非法对象类型

**请求**

```json
{
  "code": "P-KB-002",
  "name": "非法类型测试",
  "category_id": "{CATEGORY_DEVICE_ID}",
  "object_type": "keyboard"
}
```

**断言**

- `status=400`、`code=400`。
- `message` 指向 `object_type` 非法；合法值仅 `device`/`part`/`custom`。

---

## TC-PRODUCT-004 分类不存在

**请求**

```json
{
  "code": "P-KB-003",
  "name": "无效分类测试",
  "category_id": "CATEGORY_NOT_EXIST",
  "object_type": "device"
}
```

**断言**

- `status=400`、`code=400`。
- `message` 指向分类不存在。

---

## TC-PRODUCT-005 配件库存预警

**请求**：创建配件，`warn_threshold=10`。

```json
{
  "code": "P-SW-001",
  "name": "佳达隆红轴",
  "category_id": "{CATEGORY_PART_ID}",
  "object_type": "part",
  "unit": "颗",
  "warn_threshold": 10,
  "part_params": "{\"轴体\":\"红轴\"}",
  "status": "enabled"
}
```

随后调用预警清单：

```http
POST /api/product/warn_list
Authorization: Bearer {TOKEN}
Content-Type: application/json

{}
```

**断言**

- 创建成功，`qty_available=0`、`warn_threshold=10`。
- 预警清单包含该配件；因 `0 <= 10` 命中（含等于阈值）。
- 清单按 `qty_available` 升序排列。
- 非 `part` 商品（如 TC-PRODUCT-001 的整机）不出现在清单中。

---

## TC-PRODUCT-006 更新商品档案

**前置**：TC-PRODUCT-001 创建的商品，`record_id={RECORD_ID}`。

**请求**

```json
{
  "record_id": "{RECORD_ID}",
  "name": "机械键盘 65% 热插拔版",
  "spec": "热插拔 RGB",
  "market_price": 459,
  "status": "disabled",
  "code": "P-KB-HACK",
  "category_id": "CATEGORY_NOT_EXIST"
}
```

**断言**

- `status=200`、`code=0`，`data` 为空。
- `/api/product/one` 回读：`name`、`spec`、`market_price`、`status` 已更新。
- `code` 仍为 `P-KB-001`，`category_id` 仍为原分类（文档说明更新不含 `code`/`category_id`）。
- 另测：`status="invalid"` 更新应返回 400。

---

## TC-PRODUCT-007 条件分页查询

**请求**

```json
{
  "pagination": { "offset": 0, "limit": 10, "sort": "created_at desc" },
  "conditions": {
    "object_type": { "op": "eq", "values": ["part"] },
    "name": { "op": "like", "values": ["红轴"] },
    "status": { "op": "eq", "values": ["enabled"] }
  }
}
```

**断言**

- `list` 中每条记录均满足：`object_type=part`、`name` 含“红轴”、`status=enabled`。
- `total` 等于符合条件的总条数，`pagination` 回显分页参数。
- `offset=0`、`limit=10` 生效；`hasNext` 与总数一致。

---

## TC-PRODUCT-008 详情查询与软删除

**步骤 1：查询详情**

```json
{ "record_id": "{RECORD_ID}" }
```

**断言**：`data` 包含 `record_id`、`code`、`name`、`category_code`、`category_name`、`object_type`、`avg_cost`、`qty_available`、`qty_locked`、`status` 等字段；不含 `deleted_at`。

**步骤 2：软删除**

```json
{ "record_id": "{RECORD_ID}", "hard": false }
```

**断言**

- `status=200`、`code=0`。
- 再次调用 `/api/product/one` 或 `/api/product/page` 查询该 `record_id`，应查不到该商品（按软删除约定）。
- 数据库层面记录仍存在（仅写入删除时间），如需验证请查库。
