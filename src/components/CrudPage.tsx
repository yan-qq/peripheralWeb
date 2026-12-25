import React, { useState } from "react";
import {
  Button,
  Card,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { PlusOutlined } from "@ant-design/icons";
import PageHeader from "./PageHeader";
import StatusTag from "./StatusTag";
import { request, pageQuery, eq, type Conditions } from "@/utils/request";
import type { Option } from "@/constants";
import { OPTIONS } from "@/constants";

export interface FieldDef {
  name: string;
  label: string;
  type?: "input" | "textarea" | "number" | "select" | "switch" | "password";
  options?: Option[];
  dynamicOptions?: (values: any, editing: boolean) => Option[];
  dependsOn?: string;
  required?: boolean;
  placeholder?: string;
  disabledOnEdit?: boolean;
  initialValue?: any;
  rules?: any[];
  span?: number;
}

export default function CrudPage({
  title,
  description,
  api,
  fields,
  columns,
  searchFields,
  fixedConditions,
  defaultParams,
  defaultSearchValues,
  createExtra,
  canEdit = true,
  canDelete = true,
  adminOnly = false,
}: {
  title: string;
  description?: string;
  api: string;
  fields: FieldDef[];
  columns: ColumnsType<any>;
  searchFields?: string[];
  fixedConditions?: Conditions;
  /** 初始查询条件(如从其他页面按编码跳转定位) */
  defaultParams?: Conditions;
  /** 搜索框的初始显示值，与 defaultParams 的键对应 */
  defaultSearchValues?: Record<string, any>;
  createExtra?: (form: any, record?: any) => React.ReactNode;
  canEdit?: boolean;
  canDelete?: boolean;
  adminOnly?: boolean;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form] = Form.useForm();
  const [params, setParams] = useState<Conditions>(defaultParams || {});
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const formValues: any = Form.useWatch([], form) || {};

  const currentUser = (() => {
    try {
      return JSON.parse(localStorage.getItem("peripheral_user") || "{}");
    } catch {
      return {};
    }
  })();
  const hasAccess = !adminOnly || currentUser?.role === "admin";

  const load = async (p = page, s = pageSize, conds = params) => {
    setLoading(true);
    try {
      const res = await pageQuery(`${api}/page`, {
        current: p,
        pageSize: s,
        conditions: { ...(fixedConditions || {}), ...conds },
      });
      setData(res.list || []);
      setTotal(res.total || 0);
    } catch {
      setData([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    load(page, pageSize, params);
  }, [reloadKey, api]);
  // eslint-disable-next-line react-hooks/exhaustive-deps

  const openCreate = () => {
    setEditing(null);
    form.resetFields();
    fields.forEach((f) => {
      if (f.initialValue !== undefined)
        form.setFieldsValue({ [f.name]: f.initialValue });
    });
    setModalOpen(true);
  };

  const openEdit = (record: any) => {
    setEditing(record);
    form.resetFields();
    const values: any = { ...record };
    if (
      typeof values.status === "string" &&
      fields.find((f) => f.name === "status")?.type === "switch"
    ) {
      values.status = values.status === "enabled";
    }
    form.setFieldsValue(values);
    setModalOpen(true);
  };

  const handleSubmit = async () => {
    const values = await form.validateFields();
    const payload: any = { ...values };
    if (editing) {
      payload.record_id = editing.record_id;
      if (api === "/api/user") delete payload.password;
    }
    const statusField = fields.find((f) => f.name === "status");
    if (statusField?.type === "switch" && payload.status !== undefined) {
      payload.status = payload.status ? "enabled" : "disabled";
    }
    setLoading(true);
    try {
      await request(`${api}/${editing ? "update" : "create"}`, payload);
      message.success(editing ? "更新成功" : "创建成功");
      setModalOpen(false);
      setReloadKey((k) => k + 1);
    } catch {
      /* request 已提示 */
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (record: any) => {
    try {
      await request(`${api}/delete`, {
        record_id: record.record_id,
        hard: false,
      });
      message.success("已删除");
      setReloadKey((k) => k + 1);
    } catch {
      /* ignore */
    }
  };

  const optionsOf = (f: FieldDef) =>
    f.dynamicOptions ? f.dynamicOptions(formValues, !!editing) : f.options || [];

  const handleFormChange = (changed: any) => {
    const next: any = {};
    fields.forEach((f) => {
      if (!f.dependsOn || changed[f.dependsOn] === undefined) return;
      const current = changed[f.name] ?? form.getFieldValue(f.name);
      if (current && !optionsOf(f).some((o) => String(o.value) === String(current))) {
        next[f.name] = undefined;
      }
    });
    if (Object.keys(next).length) form.setFieldsValue(next);
  };

  const renderField = (f: FieldDef) => {
    const depValue = f.dependsOn ? formValues?.[f.dependsOn] : undefined;
    const disabled =
      (editing && f.disabledOnEdit) ||
      (!!f.dependsOn && (depValue === undefined || depValue === ""));
    if (f.type === "select")
      return (
        <Select
          placeholder={
            f.dependsOn && !depValue
              ? `请先选择${fields.find((x) => x.name === f.dependsOn)?.label || f.dependsOn}`
              : f.placeholder || `请选择${f.label}`
          }
          options={optionsOf(f)}
          disabled={disabled}
          allowClear
          showSearch
          filterOption={(input, option) =>
            String(option?.label || "")
              .toLowerCase()
              .includes(input.toLowerCase())
          }
        />
      );
    if (f.type === "number")
      return (
        <InputNumber
          style={{ width: "100%" }}
          min={0}
          disabled={disabled}
          placeholder={f.placeholder}
        />
      );
    if (f.type === "textarea")
      return (
        <Input.TextArea
          rows={3}
          disabled={disabled}
          placeholder={f.placeholder}
        />
      );
    if (f.type === "password")
      return <Input.Password disabled={disabled} placeholder={f.placeholder} />;
    if (f.type === "switch")
      return <Switch checkedChildren="启用" unCheckedChildren="停用" />;
    return (
      <Input
        disabled={disabled}
        placeholder={f.placeholder || `请输入${f.label}`}
        allowClear
      />
    );
  };

  const renderSearch = (name: string) => {
    const f = fields.find((x) => x.name === name);
    const initial = defaultSearchValues?.[name];
    if (f?.type === "select")
      return (
        <Select
          key={name}
          allowClear
          placeholder={`${f.label}`}
          style={{ width: 180 }}
          defaultValue={initial}
          options={[
            { label: `全部${f.label}`, value: "" },
            ...(f.options || []),
          ]}
          onChange={(v) => {
            const c = { ...params };
            if (v) c[name] = eq(v);
            else delete c[name];
            setParams(c);
            setPage(1);
            setReloadKey((k) => k + 1);
          }}
        />
      );
    return (
      <Input.Search
        key={name}
        allowClear
        placeholder={`搜索${f?.label || name}`}
        style={{ width: 200 }}
        defaultValue={initial}
        onSearch={(v) => {
          const c = { ...params };
          if (v) c[name] = { op: "like", values: [v] };
          else delete c[name];
          setParams(c);
          setPage(1);
          setReloadKey((k) => k + 1);
        }}
      />
    );
  };

  return (
    <Card>
      <PageHeader
        title={title}
        description={description}
        extra={
          hasAccess && canEdit ? (
            <Button className="pill-create-btn" type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新建
            </Button>
          ) : undefined
        }
        onRefresh={() => setReloadKey((k) => k + 1)}
      />
      {searchFields && searchFields.length > 0 && (
        <Space wrap style={{ marginBottom: 16 }}>
          {searchFields.map(renderSearch)}
        </Space>
      )}
      <Table
        rowKey="record_id"
        loading={loading}
        dataSource={data}
        columns={
          [
            ...columns,
            ...(hasAccess && (canEdit || canDelete)
              ? [
                  {
                    title: "操作",
                    key: "action",
                    fixed: "right",
                    align: "center",
                    width: 150,
                    render: (_: any, record: any) => (
                      <Space>
                        {canEdit && (
                          <Button
                            type="link"
                            size="small"
                            onClick={() => openEdit(record)}
                          >
                            编辑
                          </Button>
                        )}
                        {canDelete && (
                          <Popconfirm
                            title="确认删除？"
                            okText="确定"
                            cancelText="取消"
                            onConfirm={() => handleDelete(record)}
                          >
                            <Button type="link" size="small" danger>
                              删除
                            </Button>
                          </Popconfirm>
                        )}
                      </Space>
                    ),
                  },
                ]
              : []),
          ] as ColumnsType<any>
        }
        scroll={{ x: "max-content", y: "calc(100vh - 435px)"}}
        locale={{ emptyText: "暂无数据" }}
        pagination={{
          current: page,
          pageSize,
          total,
          locale: { items_per_page: '条/页' },
          showTotal: (t) => `共 ${t} 条`,
          showSizeChanger: true,
          onChange: (p, s) => {
            setPage(p);
            setPageSize(s);
            load(p, s, params);
          },
        }}
      />
      <Modal
        title={editing ? `编辑${title}` : `新建${title}`}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        onOk={handleSubmit}
        okText="确定"
        cancelText="取消"
        confirmLoading={loading}
        width={620}
        styles={{ body: { maxHeight: "calc(100vh - 200px)", overflowY: "auto" } }}
        maskClosable={false}
        centered
        destroyOnClose
      >
        <Form form={form} layout="vertical" onValuesChange={handleFormChange} style={{ marginTop: 16 }}>
          {fields.map((f) => (
            <Form.Item
              key={f.name}
              name={f.name}
              label={f.label}
              valuePropName={f.type === "switch" ? "checked" : "value"}
              rules={
                f.rules ||
                (f.required && !(editing && f.type === "password")
                  ? [{ required: true, message: `请输入或选择${f.label}` }]
                  : [])
              }
            >
              {renderField(f)}
            </Form.Item>
          ))}
          {createExtra && createExtra(form, editing)}
        </Form>
      </Modal>
    </Card>
  );
}
