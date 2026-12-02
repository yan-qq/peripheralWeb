# 菜单与动作 API 文档

> 更新时间：2026-11-19 12:00:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：菜单 CRUD/树、菜单动作 CRUD/列表（管理端接口需管理员）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 菜单创建 | POST | `/api/menu/create` | Token + 管理员 | 支持父子层级 |
| 菜单更新 | POST | `/api/menu/update` | Token + 管理员 | — |
| 菜单删除 | POST | `/api/menu/delete` | Token + 管理员 | 有子级时拒绝 |
| 菜单详情 | POST | `/api/menu/one` | Token | 含动作列表 |
| 菜单树 | POST | `/api/menu/tree` | Token | 树形查询 |
| 动作创建 | POST | `/api/menu/action/create` | Token + 管理员 | 按钮/API 权限项 |
| 动作更新 | POST | `/api/menu/action/update` | Token + 管理员 | — |
| 动作删除 | POST | `/api/menu/action/delete` | Token + 管理员 | — |
| 动作列表 | POST | `/api/menu/action/list` | Token | 按菜单列出动作 |

> 与角色授权配合：菜单与动作 ID 用于 `/api/role/grant`（见 role-api.md）。

---

## 1. 菜单创建

- **Body**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| name | string | 是 | 菜单名称 | `收购管理` | 必填 |
| sequence | int | 否 | 排序值 | `90` | — |
| parent_id | string | 否 | 父级 ID；空为根 | — | 父级须存在 |
| unique_code | string | 否 | 唯一编码（配置在顶级菜单） | `pc` | — |
| hidden | int8 | 否 | 绝对隐藏 | `1` | 1 否 / 2 是，空默认 1 |
| hidden_in_client | int8 | 否 | 客户端不显示 | `1` | 1 否 / 2 是，空默认 1 |
| icon | string | 否 | 图标 | — | — |
| router | string | 否 | 页面路由 | `/admin/purchase` | — |
| desc | string | 否 | 描述 | — | — |
| remark | string | 否 | 备注 | — | — |

- **业务逻辑**：生成 record_id，`parent_path` 自动维护（格式 `id1,id2,`），父级不存在→400。
- **data**：`{"record_id":"..."}`。

## 2. 菜单更新 / 删除 / 详情 / 树

- `/update`：`record_id`(必填) + 上述可选字段；父级不能为自身；父级变更重算自身路径。
- `/delete`：`DeleteReq`；有子级→400「存在子级菜单，禁止删除」。
- `/one`：`GetReq` → `Menu`（含 `actions` 动作列表，服务端显式组装）。
- `/tree`：`QueryPageReq[MenuQueryParams]`；条件 `name`/`parent_id`/`unique_code`；按 `sequence desc`、`id asc` 组装 `children`。

## 3. 菜单动作

| 接口 | Body | data |
| --- | --- | --- |
| `/action/create` | `menu_id`(必填)、`code`(必填)、`name`(必填)、`resource`、`sequence` | `CreateRes` |
| `/action/update` | `record_id`(必填)、`code`、`name`、`resource`、`sequence` | 无 |
| `/action/delete` | `DeleteReq` | 无 |
| `/action/list` | `GetReq`（`record_id` 传菜单 ID） | `[]MenuAction` |

- 创建时校验所属菜单存在；`resource` 通常为 API 路径（如 `/api/purchase/audit`），仅作描述，不参与鉴权。

## 响应字段

| 实体（表） | 字段 |
| --- | --- |
| `Menu`（`per_menu`） | `record_id`、`name`、`sequence`、`parent_id`、`parent_path`、`unique_code`、`hidden`、`hidden_in_client`、`icon`、`router`、`desc`、`remark`、`children` []Menu、`actions` []MenuAction |
| `MenuAction`（`per_menu_action`） | `record_id`、`menu_id`、`code`、`name`、`resource`、`sequence`、`remark` |

以上均含公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `hidden` / `hidden_in_client` | **非字典字段**（代码内置）：1=否、2=是，默认 1 |
| `unique_code` | 代码内置菜单编码（如 `pc`），由前端路由约定，非字典 |

## 数据关系说明

```
per_menu ─┬─ parent_id/parent_path（树形）
          └─ per_menu_action（menu_id）
per_role_menu / per_role_action → 授权时引用的 menu_id / action_id
```

## 注意事项

1. 当前 `unique_code` 与 `hidden` 字段未参与运行时鉴权，仅作前端渲染/展示控制。
2. 菜单删除有子级保护；动作删除无引用校验，删除后角色授权中的失效 ID 不会自动清理。