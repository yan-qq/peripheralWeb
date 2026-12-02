# 认证与用户管理 API 文档

> 更新时间：2026-11-19 10:35:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：登录、修改密码、用户 CRUD

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 登录 | POST | `/authx/login` | 无 | 账号密码登录，下发 JWT |
| 修改密码 | POST | `/api/user/change_password` | Token | 修改当前登录人密码 |
| 用户详情 | POST | `/api/user/one` | Token | 按 record_id 查询 |
| 用户分页 | POST | `/api/user/page` | Token | 条件分页 |
| 创建用户 | POST | `/api/user/create` | Token + 管理员 | 新建用户 |
| 更新用户 | POST | `/api/user/update` | Token + 管理员 | 更新姓名/角色/状态等 |
| 重置密码 | POST | `/api/user/reset_password` | Token + 管理员 | 重置指定用户密码 |
| 删除用户 | POST | `/api/user/delete` | Token + 管理员 | 软删除（hard=true 物理删除） |

> 公共响应结构、Header、分页与错误码见 `common-api.md`。

---

## 1. 登录

- **路径**: `/authx/login`；**数据来源**: `per_user`
- **业务逻辑**: 按用户名查询 → 校验密码（bcrypt）→ 校验 `status=enabled` → 生成 JWT（24h）。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| username | string | 是 | 登录名 | `admin` | 必填 |
| password | string | 是 | 明文密码 | `admin123` | 必填 |

- **data 字段**：`token` string（Bearer JWT）、`record_id` string、`username` string、`realname` string、`role` string。
- **响应示例**：

```json
{"status":200,"code":0,"message":"","data":{"token":"eyJ...","record_id":"...","username":"admin","realname":"系统管理员","role":"admin"},"errors":[]}
```

- **错误**：用户名/密码错误→401「用户名或密码错误」；禁用→403「用户已被禁用」。

```json
{"status":401,"code":401,"message":"用户名或密码错误","errors":[]}
```

---

## 2. 用户创建

- **路径**: `/api/user/create`；**数据来源**: `per_user`
- **业务逻辑**: 校验登录名唯一 → 校验角色白名单 → bcrypt 哈希 → `status` 强制 `enabled` → `record_id` = 32 位随机 ID。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| username | string | 是 | 登录名，唯一 | ` ZhangSan ` → `ZhangSan` | ≤50 字符 |
| password | string | 是 | 初始密码（bcrypt 存储） | `abc123456` | 6~50 字符 |
| realname | string | 是 | 姓名 | `张三` | ≤50 |
| role | string | 是 | 角色，代码内置 | `purchaser` | 见角色枚举 |
| phone | string | 否 | 手机号 | `13800000000` | — |
| remark | string | 否 | 备注 | — | — |

- **data**：`{"record_id":"..."}`。
- **角色枚举（代码内置，非字典）**：`admin` 管理员 / `purchaser` 收购 / `qc_repairer` 质检维修 / `assembler` 组装 / `sales` 销售 / `keeper` 库管。
- **错误**：登录名已存在→400；非法角色→400；密码长度非法→400。

---

## 3. 用户更新 / 删除 / 详情 / 分页 / 改密 / 重置密码

| 接口 | Body 参数 | data | 关键规则 |
| --- | --- | --- | --- |
| `/api/user/update` | `record_id`(必填)、`realname`、`role`、`phone`、`status`、`remark` | 无 | `status` 非空仅 `enabled`/`disabled`；登录名与 record_id 不可变 |
| `/api/user/delete` | `record_id`(必填)、`hard` bool | 无 | 软删；`hard=true` 物理删除 |
| `/api/user/one` | `record_id`(必填)、`extra`? | `User` | 密码哈希不返回 |
| `/api/user/page` | `pagination`、`conditions` | `PaginationData<User>` | 条件字段 `username`/`realname`/`role`/`status` |
| `/api/user/change_password` | `old_password`(必填)、`new_password`(必填) | 无 | 校验旧密码；新密码长度 6~50；取当前登录人 record_id |
| `/api/user/reset_password` | `record_id`(必填)、`password`(必填) | 无 | 管理员；密码长度 6~50 |

**User 响应字段**（表 `per_user`）：`record_id`、`username`、`realname`、`role`（角色枚举）、`phone`、`status`（`enabled`/`disabled`）、`remark`，以及公共字段。`password_hash` 不响应。

**分页查询示例**：

```json
{"pagination":{"offset":0,"limit":20,"sort":"created_at desc"},"conditions":{"status":{"op":"eq","values":["enabled"]},"role":{"op":"in","values":["sales","keeper"]}}}
```

---

## 数据关系说明

```
per_user（用户）
  ├─ record_id（主键，32位随机ID）
  ├─ role（代码内置角色，非字典）
  └─ status（代码内置：enabled/disabled）
```

## 注意事项

1. 首次部署若用户表为空，系统自动创建 `admin / admin123`，请登录后立即改密。
2. 用户删除为软删除，登录查询自动排除已删除记录。
3. `record_id` / `username` / `created_at` / `created_by` 更新时不可修改。