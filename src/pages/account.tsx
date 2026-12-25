import React, { useState } from 'react';
import { Button, Card, Col, Descriptions, Form, Input, message, Row, Typography } from 'antd';
import { request } from '@/utils/request';
import { OPTIONS } from '@/constants';

const { Title } = Typography;

export default function AccountPage() {
  const [form] = Form.useForm();
  const [loading, setLoading] = useState(false);
  const user = (() => { try { return JSON.parse(localStorage.getItem('peripheral_user') || '{}'); } catch { return {}; } })();
  const roleLabel = OPTIONS.roles.find((r) => r.value === user.role)?.label || user.role;

  const handleChange = async (values: any) => {
    setLoading(true);
    try {
      await request('/api/user/change_password', { old_password: values.old_password, new_password: values.new_password });
      message.success('密码修改成功，请重新登录');
      form.resetFields();
      localStorage.removeItem('peripheral_token');
      setTimeout(() => { location.href = '/login'; }, 800);
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  return (
    <div>
      <Title level={4}>个人中心</Title>
      <Row gutter={16}>
        <Col xs={24} lg={12}>
          <Card title="个人信息" style={{ marginBottom: 16 }}>
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="账号">{user.username}</Descriptions.Item>
              <Descriptions.Item label="姓名">{user.realname}</Descriptions.Item>
              <Descriptions.Item label="角色">{roleLabel}</Descriptions.Item>
              <Descriptions.Item label="用户ID">{user.record_id}</Descriptions.Item>
            </Descriptions>
          </Card>
        </Col>
        <Col xs={24} lg={12}>
          <Card title="修改密码">
            <Form form={form} layout="vertical" onFinish={handleChange} preserve={false}>
              <Form.Item name="old_password" label="当前密码" rules={[{ required: true, message: '请输入当前密码' }]}>
                <Input.Password />
              </Form.Item>
              <Form.Item
                name="new_password"
                label="新密码"
                rules={[{ required: true, message: '请输入新密码' }, { min: 6, max: 50, message: '密码长度 6-50 位' }]}
              >
                <Input.Password />
              </Form.Item>
              <Form.Item
                name="confirm"
                label="确认新密码"
                dependencies={['new_password']}
                rules={[
                  { required: true, message: '请确认新密码' },
                  ({ getFieldValue }) => ({ validator(_: any, value: string) {
                    return !value || getFieldValue('new_password') === value ? Promise.resolve() : Promise.reject(new Error('两次输入的密码不一致'));
                  } }),
                ]}
              >
                <Input.Password />
              </Form.Item>
              <Button className="pill-create-btn" type="primary" htmlType="submit" loading={loading}>确认修改</Button>
            </Form>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
