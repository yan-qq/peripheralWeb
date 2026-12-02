import { Button, Card, Space, Typography } from 'antd';
import { Link } from 'umi';

const { Title, Paragraph } = Typography;

export default function HomePage() {
  return (
    <div style={{ padding: 24 }}>
      <Card>
        <Title level={2}>Peripheral Web</Title>
        <Paragraph>
          基于 React 18 + Umi 4 + Ant Design 5 的前端脚手架。
        </Paragraph>
        <Space>
          <Link to="/table">
            <Button type="primary">查看表格示例</Button>
          </Link>
          <Button href="https://umijs.org" target="_blank">
            Umi 文档
          </Button>
        </Space>
      </Card>
    </div>
  );
}
