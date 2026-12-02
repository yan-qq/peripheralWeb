import React from 'react';
import { Button, Result } from 'antd';
import { history } from 'umi';

export default function NotFound() {
  return (
    <Result
      status="404"
      title="404"
      subTitle="页面不存在或尚未开放"
      extra={<Button type="primary" onClick={() => history.replace('/dashboard')}>返回工作台</Button>}
    />
  );
}
