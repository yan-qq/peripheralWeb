# peripheral-service 接口文档索引

> 更新时间：2026-11-19 12:10:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：全项目 19 份接口文档

## 文档清单

| 文档 | 模块 | 主要端点前缀 |
| --- | --- | --- |
| `common-api.md` | 公共约定、枚举、字典实测值 | — |
| `auth-api.md` | 认证与用户 | `/authx`、`/api/user` |
| `basic-api.md` | 仓库/渠道/字典/分类/品牌/系统参数 | `/api/basic` |
| `customer-api.md` | 客户 | `/api/customer` |
| `product-api.md` | 商品与库存预警 | `/api/product` |
| `device-api.md` | 整机单品、追溯 | `/api/device` |
| `purchase-api.md` | 收购 | `/api/purchase` |
| `qc-api.md` | 质检 | `/api/qc` |
| `repair-api.md` | 维修 | `/api/repair` |
| `bom-api.md` | BOM 配方 | `/api/bom` |
| `assemble-api.md` | 组装 | `/api/assemble` |
| `disassembly-api.md` | 拆件 | `/api/disassembly` |
| `stock-api.md` | 调拨/盘点/报废 | `/api/stock` |
| `sale-api.md` | 销售与退货 | `/api/sale` |
| `report-api.md` | 经营报表 | `/api/report` |
| `dictionary-api.md` | 树形字典 | `/api/dictionary` |
| `file-api.md` | 文件记录 | `/api/file` |
| `menu-api.md` | 菜单与动作 | `/api/menu` |
| `role-api.md` | 角色与授权 | `/api/role` |

## 前置阅读

1. 先读 `common-api.md`：统一响应、认证、分页、错误码、枚举与字典取值。
2. 所有业务接口为 `POST`，请求体统一 `application/json`；认证 Header `Authorization: Bearer <token>`。
3. 代码内置枚举（非字典字段）在各模块文档的「字典说明」章节明确标注；字典 `condition`/`fault` 的值经运行中的 API 实测验证。

## 审核清单（本版完成情况）

- [x] 接口路径、方法、认证方式齐全
- [x] 请求参数类型、必填、校验规则、示例齐全
- [x] 响应字段与来源表对应
- [x] 业务逻辑、状态流转、数据关系说明
- [x] 字典值通过 API 实际查询验证（condition/fault/warehouse/channel）
- [x] 非字典字段明确标注「代码内置」
- [x] 错误码与错误响应示例