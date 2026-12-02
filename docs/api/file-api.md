# 文件记录 API 文档

> 更新时间：2026-11-20 10:24:06
> 文档版本：v2.0
> 负责人：开发团队

## 更新记录

### v2.0 (2026-11-20)

- [修改] `/api/file/create` 由 JSON 元数据落库改为 **multipart/form-data 二进制上传**（表单字段 `file`）
- [新增] 文件落盘、静态访问路由（`/files`，可配置）、大小上限（默认 20MB）
- [修改] 响应 `data` 新增 `name`/`url`/`size` 字段；删除该章节旧版 JSON 元数据请求示例

### v1.1 (2026-11-20)

- [新增] 文件记录创建接口的参数说明表、请求示例与响应示例
- [新增] 说明两种上传方式（服务端托管 / 前端直传对象存储）及对应落库流程

### v1.0 (2026-11-19)

- 初始版本：文件记录 CRUD 与分页（仅元数据，文件本体由对象存储托管）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 文件记录创建（二进制上传） | POST | `/api/file/create` | Token | multipart 上传，落盘 + 元数据落库 |
| 文件记录更新 | POST | `/api/file/update` | Token | 名称/地址/备注 |
| 文件记录删除 | POST | `/api/file/delete` | Token | 软删除 |
| 文件记录详情 | POST | `/api/file/one` | Token | 按 record_id |
| 文件记录分页 | POST | `/api/file/page` | Token | 条件分页 |

---

## 1. 二进制文件上传

- **接口路径**：`/api/file/create`；**请求方法**：POST；**认证方式**：Bearer Token
- **数据来源**：`per_file`（元数据表）+ 本地磁盘 `output/uploads`（文件内容）
- **静态访问**：`GET /files/<record_id><扩展名>`（免认证，前缀可配置）

### 业务逻辑

#### 核心逻辑流程

```
1. 前端以 multipart/form-data 提交文件（表单字段名 file）与可选 remark
2. 服务端读取文件二进制，校验非空且不超过大小上限(默认 20MB)
3. 生成 32 位 record_id，按 <record_id><原始扩展名> 落盘到上传目录
4. 写入 per_file 元数据记录(name=原始文件名, url=/files/<存储名>, size=字节数)
5. 返回 record_id/name/url/size，前端通过 url 下载或预览文件
```

#### 关键逻辑说明

- **文件内容由本服务落盘保存**（非对象存储），存储文件名为 `record_id + 原始扩展名`（小写），避免中文/特殊字符路径问题。
- 静态路由 `/files/*` 免认证对外开放；落库失败时自动删除已写盘文件。
- 上传目录、URL 前缀与大小上限由配置 `[file]` 控制：`dir`（默认 `output/uploads`）、`url_prefix`（默认 `/files`）、`max_size_mb`（默认 20）。

### 请求参数

#### Header 参数

| 参数名 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| Authorization | string | 是 | Bearer Token（格式：`Bearer <token>`） |
| Content-Type | string | 是 | `multipart/form-data`（含 boundary，由客户端自动生成） |

#### Form 参数（POST, multipart/form-data）

| 参数名 | 类型 | 必填 | 说明 | 示例 | 校验规则 |
| --- | --- | --- | --- | --- | --- |
| file | file（二进制） | 是 | 上传文件本体，字段名固定为 `file` | `商品实拍-KB65-001.jpg` | 非空，≤ `max_size_mb`（默认 20MB） |
| remark | string | 否 | 备注 | `收购验机实拍` | — |

请求示例（curl）：

```bash
curl -X POST http://127.0.0.1:8090/api/file/create \
  -H "Authorization: Bearer <token>" \
  -F "file=@/path/to/商品实拍-KB65-001.jpg" \
  -F "remark=收购验机实拍"
```

### 响应格式

#### 成功响应

```json
{
  "status": 200,
  "code": 0,
  "message": "",
  "data": {
    "record_id": "787247d1-f63a-4f74-9f3a-c31c98b7a7fa",
    "name": "upload-test.txt",
    "url": "/files/787247d1-f63a-4f74-9f3a-c31c98b7a7fa.txt",
    "size": 18
  },
  "errors": []
}
```

#### data 字段结构

| 字段名 | 类型 | 必填 | 说明 | 来源字段 | 示例 |
| --- | --- | --- | --- | --- | --- |
| record_id | string | 是 | 文件记录 ID，业务表单据此引用该文件 | 服务层生成 | `787247d1-...` |
| name | string | 是 | 原始文件名 | 上传文件 filename | `upload-test.txt` |
| url | string | 是 | 静态访问地址（完整地址 = 服务根地址 + url） | 配置 `file.url_prefix` + 存储名 | `/files/787247d1-....txt` |
| size | int64 | 是 | 文件大小（字节） | 实际读取字节数 | `18` |

#### 错误响应

| HTTP状态码 | status | code | message | 说明 |
| --- | --- | --- | --- | --- |
| 400 | 400 | 400 | 缺少文件字段 file | 未提交 `file` 表单字段 |
| 400 | 400 | 400 | 文件内容不能为空 | 提交空文件 |
| 400 | 400 | 400 | 文件大小超过 20MB 上限 | 超过配置上限 |
| 401 | 401 | 401 | 无效的令牌 | Token 缺失或过期 |
| 500 | 500 | 500 | 写入上传文件失败 / 创建文件记录失败 | 磁盘或数据库异常 |

错误示例：

```json
{
  "status": 400,
  "code": 400,
  "message": "缺少文件字段 file"
}
```

## 2. 其它接口

| 接口 | Body | data |
| --- | --- | --- |
| `/update` | `record_id`(必填)、`name`、`url`、`remark` | 无 |
| `/delete` | `DeleteReq` | 无 |
| `/one` | `GetReq` | `File` |
| `/page` | `QueryPageReq[FileQueryParams]`：条件 `name`/`created_by` | `PaginationData<File>` |

**File 响应字段**（`per_file`）：`record_id`、`name`（文件名）、`url`（访问地址）、`size` int64（字节）、`remark` + 公共字段（`created_by` 为创建人 ID）。

## 数据关系说明

```
上传请求(file 二进制) ── 落盘 → output/uploads/<record_id><扩展名>
                      └─ 落库 → per_file(record_id, name, url, size, remark)
                                      └─ url → GET /files/<存储名>（静态路由，免认证）
```

## 注意事项

1. `/api/file/create` 只接受 `multipart/form-data`，旧版 JSON 元数据提交方式已废弃。
2. 删除记录只删除 `per_file` 元数据，**不会删除磁盘上的物理文件**，如需清理请在服务器目录手动处理。
3. `size` 单位为字节，由服务端根据实际读取内容计算，前端无需传入。
4. 静态文件 URL 免认证即可访问；如部署在公网，请通过 `file.url_prefix` 配置或反向代理做访问控制。
5. 单文件默认上限 20MB，可通过配置 `file.max_size_mb` 调整；超限返回 400。