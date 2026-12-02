import React, { useEffect, useState } from "react";
import { Alert, Card, Empty, Spin, Tag } from "antd";
import PageHeader from "@/components/PageHeader";
import { request } from "@/utils/request";
import type { ColumnsType } from "antd/es/table";
import Table from "antd/es/table";
import dayjs from "dayjs";

export default function LogsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    request<any>(
      "/api/file/page",
      { pagination: { offset: 0, limit: 200 }, conditions: {} },
      { silent: true },
    )
      .then((res) => setRows(res?.list || []))
      .catch(() => setRows([]))
      .finally(() => setLoading(false));
  }, []);

  const columns: ColumnsType<any> = [
    {
      title: "操作时间",
      dataIndex: "created_at",
      width: 180,
      render: (val) =>
        val ? <span>{dayjs(val).format("YYYY-MM-DD HH:mm:ss")}</span> : "-",
    },
    { title: "操作人", dataIndex: "created_by", width: 150 },
    { title: "对象", dataIndex: "name", width: 200 },
    {
      title: "类型",
      dataIndex: "remark",
      width: 140,
      render: (v) => (v ? <Tag>{v}</Tag> : "-"),
    },
    { title: "详情", dataIndex: "url", ellipsis: true },
  ];

  return (
    <div>
      <PageHeader
        title="操作日志"
        description="单据创建、修改、审核与冲红均记录操作人、时间与终端"
      />
      <Card>
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="当前展示文件记录审计信息；完整业务操作日志需后端提供独立日志查询接口。"
        />
        <Spin spinning={loading}>
          {rows.length ? (
            <Table
              rowKey="record_id"
              columns={columns}
              dataSource={rows}
              pagination={false}
              size="small"
            />
          ) : (
            <Empty description="暂无记录" />
          )}
        </Spin>
      </Card>
    </div>
  );
}
