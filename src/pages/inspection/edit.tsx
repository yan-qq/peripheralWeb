import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Descriptions,
  Form,
  Input,
  message,
  Radio,
  Select,
  Space,
  Spin,
  Tag,
  Typography,
} from "antd";
import { history, useParams } from "umi";
import PageHeader from "@/components/PageHeader";
import StatusTag from "@/components/StatusTag";
import {
  formatDate,
  formatMoney,
  parseJsonArray,
  request,
} from "@/utils/request";
import { OPTIONS } from "@/constants";
import dayjs from "dayjs";

const { Text } = Typography;

export default function InspectionEdit() {
  const { sn } = useParams<{ sn: string }>();
  const [form] = Form.useForm();
  const [device, setDevice] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState("pass");

  useEffect(() => {
    request<any>("/api/device/by_serial", { serial_no: sn })
      .then(setDevice)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [sn]);

  const submit = async (values: any) => {
    if (!device) return;
    setSubmitting(true);
    try {
      const data = await request<any>("/api/qc/create", {
        ...values,
        device_id: device.record_id,
        qc_time: values.qc_time
          ? values.qc_time.format("YYYY-MM-DDTHH:mm:ss+08:00")
          : undefined,
      });
      message.success(`质检单已创建，商品状态已更新`);
      history.push("/inspection/pending");
    } catch {
      /* 已提示 */
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="质检单"
        description="验机结论将直接驱动商品状态流转：合格转可售，不合格转维修/拆件/报废"
      />
      <Spin spinning={loading}>
        {device && (
          <Card
            title="待检单品信息"
            style={{ marginBottom: 16 }}
            extra={<StatusTag value={device.status} type="deviceStatus" />}
          >
            <Descriptions
              column={{ xs: 1, sm: 2, lg: 3 }}
              bordered
              size="small"
            >
              <Descriptions.Item label="序列号" span={2}>
                <Text copyable code>
                  {device.serial_no}
                </Text>
              </Descriptions.Item>
              <Descriptions.Item label="商品">
                {device.product_name}
              </Descriptions.Item>
              <Descriptions.Item label="成色">
                {OPTIONS.condition.find(
                  (o) => o.value === device.condition_grade,
                )?.label || device.condition_grade}
              </Descriptions.Item>
              <Descriptions.Item label="收购成本">
                {formatMoney(device.cost)}
              </Descriptions.Item>
              <Descriptions.Item label="卖家">
                {device.seller_name}
              </Descriptions.Item>
              <Descriptions.Item label="收购时间">
                {formatDate(device.purchase_time)}
              </Descriptions.Item>
              <Descriptions.Item label="原故障" span={2}>
                {parseJsonArray(device.faults).map((f) => (
                  <Tag key={f} color="orange">
                    {OPTIONS.fault.find((o) => o.value === f)?.label || f}
                  </Tag>
                )) || "-"}
              </Descriptions.Item>
            </Descriptions>
          </Card>
        )}
        <Card title="验机登记">
          {device?.status !== "pending_qc" && device && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
              message={`当前状态为「${OPTIONS.deviceStatus.find((o) => o.value === device.status)?.label || device.status}」，仅待检商品可创建质检单。`}
            />
          )}
          <Form
            form={form}
            layout="vertical"
            onFinish={submit}
            initialValues={{
              result: "pass",
              target: "saleable",
              condition_grade: device?.condition_grade,
              qc_time: dayjs(),
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                columnGap: 16,
              }}
            >
              <Form.Item
                name="result"
                label="验收结论"
                rules={[{ required: true }]}
              >
                <Radio.Group
                  options={OPTIONS.qcResult}
                  onChange={(e) => {
                    setResult(e.target.value);
                    form.setFieldsValue({
                      target: e.target.value === "pass" ? "saleable" : "repair",
                    });
                  }}
                />
              </Form.Item>
              <Form.Item
                name="target"
                label="判定流向"
                rules={[{ required: true }]}
              >
                <Select
                  options={
                    result === "pass"
                      ? OPTIONS.qcTarget.slice(0, 1)
                      : OPTIONS.qcTarget.slice(1)
                  }
                />
              </Form.Item>
              <Form.Item name="condition_grade" label="修正成色">
                <Select
                  options={OPTIONS.condition}
                  allowClear
                  placeholder="保持原成色"
                />
              </Form.Item>
              <Form.Item name="qc_user_name" label="质检人">
                <Input placeholder="默认当前登录人" />
              </Form.Item>
              <Form.Item name="qc_time" label="质检时间">
                <DatePicker showTime style={{ width: "100%" }} />
              </Form.Item>
            </div>
            <Form.Item name="fault_desc" label="故障描述/修正说明">
              <Input.TextArea
                rows={3}
                placeholder="记录验机发现的故障或修正原因"
              />
            </Form.Item>
            <Form.Item name="remark" label="备注">
              <Input.TextArea rows={2} />
            </Form.Item>
            <Space>
              <Button
                className="pill-create-btn"
                type="primary"
                htmlType="submit"
                loading={submitting}
                disabled={device?.status !== "pending_qc"}
              >
                提交质检单
              </Button>
              <Button onClick={() => history.back()}>返回</Button>
            </Space>
          </Form>
        </Card>
      </Spin>
    </div>
  );
}
