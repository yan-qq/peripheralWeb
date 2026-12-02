# 树形字典 API 文档

> 更新时间：2026-11-19 11:50:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：字典 CRUD、分页与树形查询（管理端接口需管理员）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 字典创建 | POST | `/api/dictionary/create` | Token + 管理员 | 支持父级，自动维护路径 |
| 字典更新 | POST | `/api/dictionary/update` | Token + 管理员 | 父级变更校验 |
| 字典删除 | POST | `/api/dictionary/delete` | Token + 管理员 | 有子级时拒绝 |
| 字典详情 | POST | `/api/dictionary/one` | Token | 按 record_id |
| 字典分页 | POST | `/api/dictionary/page` | Token | 条件分页 |
| 字典树 | POST | `/api/dictionary/tree` | Token | 内存组装树形结构 |

> 与 `/api/basic/dict/*`（基础资料字典：成色/故障标签）为**两套不同数据**：本模块是任意层级树形字典（表 `per_dictionary`），基础资料字典表为 `per_dict`。

---

## 1. 字典创建

- **Body**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| code | string | 是 | 字典编码 | `sex` | 1~100 |
| name | string | 是 | 字典名称 | `性别字典` | 1~100 |
| sequence | int | 否 | 排序值 | `10` | — |
| parent_id | string | 否 | 父级 ID；空为根 | — | 父级须存在 |
| remark | string | 否 | 备注 | — | — |

- **业务逻辑**：生成 32 位 record_id，`parent_path` = 父级路径 + 自身 ID + `,`（根层级仅自身 ID）；父级不存在→400。
- **data**：`{"record_id":"..."}`。

## 2. 字典更新

- **Body**：`record_id`(必填)、`code`、`name`、`sequence`、`parent_id`、`remark`。
- **业务规则**：父级不能为自身或其后代（按路径前缀判定），否则 400「父级不能为自身或其后代」；父级变更时重算自身 `parent_path`（**注意：本版本不级联重算后代路径**）。

## 3. 字典删除 / 详情 / 分页 / 树

- `/delete` Body `DeleteReq`；存在子级→400「存在子级字典，禁止删除」。
- `/one` Body `GetReq` → `Dictionary`。
- `/page` Body `QueryPageReq[DictionaryQueryParams]`；条件：`code`/`name`/`parent_id`/`parent_path`；data：`PaginationData<Dictionary>`。
- `/tree` Body 同上；按 `sequence desc`、`id asc` 查询后在内存组装 `children`。

**响应字段**（`per_dictionary`）：`record_id`、`code`、`name`、`sequence`、`parent_id`、`parent_path`、`remark`、`children` []Dictionary + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `parent_path` | 路径格式 `id1,id2,`（逗号分隔，含自身，以逗号结尾），用于树层级与后代判定 |

## 数据关系说明

```
per_dictionary（树形字典）
  ├─ parent_id → per_dictionary.record_id
  └─ parent_path（物化路径，逗号分隔）
```

## 注意事项

1. 删除有子级节点前须先删除全部子级。
2. 更新父级后，历史后代的 `parent_path` 不会自动级联刷新，请谨慎调整父级。