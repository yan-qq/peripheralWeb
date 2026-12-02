# 质检管理 API 文档

> 更新时间：2026-11-19 11:10:00
> 文档版本：v1.0
> 负责人：开发团队

## 更新记录

### v1.0 (2026-11-19)

- 初始版本：质检建单、详情与分页（创建即生效并驱动单品流转）

## 接口列表

| 接口名称 | 请求方法 | 接口路径 | 认证方式 | 说明 |
| --- | --- | --- | --- | --- |
| 质检建单 | POST | `/api/qc/create` | Token | 创建即生效，改变单品状态与仓位 |
| 质检详情 | POST | `/api/qc/one` | Token | 按 record_id |
| 质检分页 | POST | `/api/qc/page` | Token | 条件分页 |

---

## 1. 质检建单

- **路径**：`/api/qc/create`；**数据来源**：`per_qc_order`、`per_device`
- **业务逻辑**：
  1. 校验设备须处于 `pending_qc`（待检），否则拒绝。
  2. 校验结论与流向一致性：`pass`→仅 `saleable`；`fail`→仅 `repair`/`disasm`/`scrap`。
  3. 事务内写质检单 → 回写成色/故障描述 → 更新设备状态与目标仓位（disasm 不设仓）。
  4. `qc_user_name` 空取当前登录人，`qc_time` 空取当前时间；单号 `ZJ+日期+随机串`。
- **Body 参数**：

| 参数 | 类型 | 必填 | 说明 | 示例 | 校验 |
| --- | --- | --- | --- | --- | --- |
| device_id | string | 是 | 待检单品 ID | — | 状态须 pending_qc |
| result | string | 是 | 质检结论（代码内置） | `pass` | pass/fail |
| target | string | 是 | 判定流向（代码内置） | `saleable` | saleable/repair/disasm/scrap，受 result 约束 |
| condition_grade | string | 否 | 修正后成色 | `99new` | 字典 `condition` |
| fault_desc | string | 否 | 修正后故障描述 | — | — |
| qc_user_name | string | 否 | 质检人 | 空取当前登录人 | — |
| qc_time | time.Time | 否 | 质检时间 | 空取当前 | — |
| remark | string | 否 | 备注 | — | — |

- **data**：`{"record_id":"...","order_no":"ZJ..."}`。
- **错误**：设备状态非待检→400；结论与流向冲突→400。

**状态流转（代码内置）**：`saleable`→设备 `saleable` + 可售仓；`repair`→`pending_repair` + 维修仓；`disasm`→`pending_disasm`（无仓位）；`scrap`→`scrapped` + 报废仓。

## 2. 详情与分页

- `/one` Body `GetReq` → data：`QcOrder`。
- `/page` Body `QueryPageReq[QcQueryParams]`，条件字段 `order_no`/`serial_no`/`result`/`target`；data：`PaginationData<QcOrder>`。

**QcOrder 响应字段**（`per_qc_order`）：`record_id`、`order_no`、`device_id`、`serial_no`、`result`、`condition_grade`、`fault_desc`、`target`、`warehouse_id`、`warehouse_name`、`qc_user_name`、`qc_time`、`remark` + 公共字段。

## 字典说明

| 字段 | 说明 |
| --- | --- |
| `result` | **非字典字段**（代码内置）：pass 合格 / fail 不合格 |
| `target` | **非字典字段**（代码内置）：saleable 可售 / repair 维修 / disasm 拆件 / scrap 报废 |
| `condition_grade` | 字典 `condition`，实测值见 `common-api.md` |

## 数据关系说明

```
per_device(pending_qc) ── per_qc_order(device_id) ──→ 设备状态/仓位更新
```

## 注意事项

1. 质检创建即生效，无提交/审核流程，不可修改或删除质检单。
2. `fail` 且 `target=repair` 后，设备才允许创建维修工单。