# 角色与授权 API 文档

> 更新时间：2026-11-19 12:05:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：角色分类、角色 CRUD、角色详情与全量授权（事务）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 分类创建/更新/删除/列表 | POST | `/api/role/category/{create,update,delete,list}` | Token + 管理员 | 角色分类 |
| 角色创建 | POST | `/api/role/create` | Token + 管理员 | 新建角色 |
| 角色更新 | POST | `/api/role/update` | Token + 管理员 | — |
| 角色删除 | POST | `/api/role/delete` | Token + 管理员 | 同时清理授权 |
| 角色详情 | POST | `/api/role/one` | Token | 含授权菜单与动作 ID |
| 角色分页 | POST | `/api/role/page` | Token | 条件分页 |
| 角色授权 | POST | `/api/role/grant` | Token + 管理员 | 全量覆盖菜单与动作（事务） |

---

## 1. 角色分类

- `/category/create`：Body `name`(必填)、`sequence`、`desc`、`remark` → `CreateRes`。
- `/category/update`：`record_id`(必填) + 上述可选字段 → 无 data。
- `/category/delete`：`DeleteReq`；**分类下存在角色时拒绝**→400「分类下存在角色，禁止删除」。
- `/category/list`：无请求体 → `[]RoleCategory`。

## 2. 角色创建 / 更新 / 删除

- `/create` Body：`category_id`(必填，分类须存在)、`code`(必填)、`name`(必填)、`sequence`、`desc`、`remark`；data：`CreateRes`。
- `/update` Body：`record_id`(必填)、`category_id`、`name`、`sequence`、`desc`、`remark`；data：无。
- `/delete` Body：`DeleteReq`；事务内先清理 `per_role_menu`/`per_role_action` 再删除角色。

## 3. 角色详情 / 分页

- `/one` Body `GetReq` → data：`{"role": Role, "menu_ids": [...], "action_ids": [...]}`（授权 ID 列表从授权表读取）。
- `/page` Body `QueryPageReq[RoleQueryParams]`；条件 `code`/`name`/`category_id`；data：`PaginationData<Role>`。

## 4. 角色授权（全量覆盖）

- **Body**：

| 参数 | 类型 | 必填 | 说明 | 示例 |
| --- | --- | --- | --- | --- |
| role_id | string | 是 | 角色 ID（须存在） | — |
| menu_ids | []string | 否 | 授权菜单 ID 列表 | `["menu-1","menu-2"]` |
| actions | array | 否 | 授权动作列表 | 见下 |

**actions[]**：`menu_id`(必填)、`action_id`(必填)。

- **业务逻辑**：事务内先删除该角色全部旧授权 → 逐条写入新的 `per_role_menu`/`per_role_action` → 提交；任一步失败整体回滚。提交后 `/one` 可回读一致。
- **data**：无（成功 `data` 字段省略）。

## 响应字段

| 实体（表） | 字段 |
| --- | --- |
| `RoleCategory`（`per_role_category`） | `record_id`、`name`、`sequence`、`desc`、`remark`、`roles` []Role |
| `Role`（`per_role`） | `record_id`、`category_id`、`code`、`name`、`sequence`、`desc`、`remark`、`role_category`、`role_menus`、`role_actions` |
| `RoleMenu`（`per_role_menu`） | `record_id`、`role_id`、`menu_id` |
| `RoleAction`（`per_role_action`） | `record_id`、`role_id`、`menu_id`、`action_id` |

> 详情接口的 `menu_ids`/`action_ids` 是便捷投影，字段来源于上述授权表。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `role.code` | **非字典字段**：角色唯一编码（业务自定义，如 `operator`），与系统用户角色 `admin`/`sales` 等不是同一概念 |

## 数据关系说明

```
per_role_category ─┬─ per_role（category_id）
per_role ─┬─ per_role_menu（role_id → per_menu.record_id）
          └─ per_role_action（role_id → per_menu_action.record_id，menu_id 冗余）
```

## 错误响应

| 场景 | message |
| --- | --- |
| 分类下存在角色 | 分类下存在角色，禁止删除（400） |
| 角色不存在 | 角色不存在（400） |
| 授权写入失败 | 服务端回滚并返回 500 |

## 注意事项

1. 授权是**全量覆盖**语义：未出现在 `menu_ids`/`actions` 中的旧授权会被清除。
2. 本模块的 `per_role` 是独立角色档案；登录 JWT 中的 `role` 来自 `per_user.role`（代码内置枚举），两套体系当前未打通，请勿混用 ID。
3. 删除角色会级联清理授权记录，但不会删除关联菜单与动作。