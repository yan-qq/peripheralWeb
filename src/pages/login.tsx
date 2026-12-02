import React, { useState } from 'react';
import { Button, Card, Checkbox, Form, Input, Typography, message } from 'antd';
import { UserOutlined, LockOutlined, AppstoreOutlined } from '@ant-design/icons';
import { history } from 'umi';
import { request } from '@/utils/request';

const { Title, Text } = Typography;

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [form] = Form.useForm();

  const handleLogin = async (values: any) => {
    setLoading(true);
    try {
      const data = await request<any>('/authx/login', { username: values.username, password: values.password }, { noAuth: true });
      localStorage.setItem('peripheral_token', data.token);
      localStorage.setItem('peripheral_user', JSON.stringify(data));
      message.success('登录成功');
      history.replace('/dashboard');
    } catch { /* 已提示 */ } finally { setLoading(false); }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'linear-gradient(135deg, #f0f5ff 0%, #e6fffb 100%)', padding: 20,
    }}>
      <div style={{ width: 420, maxWidth: '100%' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <AppstoreOutlined style={{ fontSize: 46, color: '#1677ff' }} />
          <Title level={2} style={{ margin: '12px 0 4px' }}>cisax外设管理系统</Title>
          <Text type="secondary">收购 · 质检 · 组装 · 销售 全链路管理</Text>
        </div>
        <Card style={{ boxShadow: '0 12px 40px rgba(0,0,0,.08)' }} styles={{ body: { padding: 32 } }}>
          <Form form={form} layout="vertical" initialValues={{ username: 'admin', password: 'admin123', remember: true }} onFinish={handleLogin} size="large">
            <Form.Item name="username" label="账号" rules={[{ required: true, message: '请输入账号' }]}>
              <Input prefix={<UserOutlined />} placeholder="请输入账号" autoFocus />
            </Form.Item>
            <Form.Item name="password" label="密码" rules={[{ required: true, message: '请输入密码' }]}>
              <Input.Password prefix={<LockOutlined />} placeholder="请输入密码" />
            </Form.Item>
            <Form.Item name="remember" valuePropName="checked" style={{ marginBottom: 12 }}>
              <Checkbox>记住账号</Checkbox>
            </Form.Item>
            <Button type="primary" htmlType="submit" block loading={loading}>登录</Button>
          </Form>
          <div style={{ marginTop: 18, textAlign: 'center' }}>
            <Text type="secondary" style={{ fontSize: 12 }}>演示账号：admin / admin123　服务地址可在控制台配置</Text>
          </div>
        </Card>
      </div>
    </div>
  );
}
