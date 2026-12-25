import React, { useEffect, useMemo, useState } from 'react';
import { Avatar, Breadcrumb, Button, Dropdown, Layout, Menu, Space, Tag, Tooltip, Typography, theme } from 'antd';
import {
  MenuFoldOutlined, MenuUnfoldOutlined, UserOutlined,
  LogoutOutlined, KeyOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { history, Outlet, useLocation } from 'umi';
import logo from '@/assets/logo.png';
import { menuItems, pageTitles } from '@/config/menu';
import { OPTIONS } from '@/constants';
import '../styles/pill-action.css';

const { Header, Sider, Content } = Layout;

function findTitle(pathname: string): string {
  if (pageTitles[pathname]) return pageTitles[pathname];
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'purchase' && parts[1] === 'edit') return '收购单编辑';
  if (parts[0] === 'purchase' && parts[1] === 'detail') return '收购单详情';
  if (parts[0] === 'inspection' && parts[1] === 'create') return '质检单';
  if (parts[0] === 'repair' && parts[1] === 'edit') return '维修工单';
  if (parts[0] === 'disassemble') return '拆件单';
  if (parts[0] === 'bom' && parts[1] === 'edit') return 'BOM 配方编辑';
  if (parts[0] === 'sales' && parts[1] === 'detail') return '销售单详情';
  if (parts[0] === 'trace' && parts[1]) return '序列号追溯';
  return pageTitles[`/${parts[0]}`] || '工作台';
}

function getSelectedKeys(pathname: string): string[] {
  if (pathname.startsWith('/purchase/edit') || pathname.startsWith('/purchase/detail')) return ['/purchase'];
  if (pathname.startsWith('/inspection/create')) return ['/inspection/pending'];
  if (pathname.startsWith('/repair/edit')) return ['/repair'];
  if (pathname.startsWith('/disassemble')) return ['/inspection/pending'];
  if (pathname.startsWith('/bom/edit')) return ['/bom'];
  if (pathname.startsWith('/assembly')) {
    if (pathname.includes('dismantle')) return ['/assembly/dismantle/create'];
    if (pathname.includes('create')) return ['/assembly/create'];
    return ['/assembly'];
  }
  if (pathname.startsWith('/sales/detail')) return ['/sales'];
  if (pathname.startsWith('/trace/')) return ['/trace'];
  return [pathname];
}

export default function BasicLayout() {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { token } = theme.useToken();

  useEffect(() => {
    try {
      setUser(JSON.parse(localStorage.getItem('peripheral_user') || 'null'));
    } catch {
      setUser(null);
    }
  }, []);

  const initialOpenKeys = useMemo(() => {
    const key = getSelectedKeys(location.pathname)[0] || '';
    const groups = menuItems.filter((m: any) => m.children);
    const found = groups.find((g: any) => g.children.some((c: any) => c.key === key));
    return found ? [found.key as string] : [];
  }, [location.pathname]);
  const [openKeys, setOpenKeys] = useState<string[]>(initialOpenKeys);

  useEffect(() => {
    setOpenKeys((prev) => {
      const merged = new Set([...prev, ...initialOpenKeys]);
      return Array.from(merged);
    });
  }, [initialOpenKeys.join(',')]);

  const roleLabel = OPTIONS.roles.find((r) => r.value === user?.role)?.label || user?.role || '未登录';

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider
        collapsible
        collapsed={collapsed}
        trigger={null}
        width={228}
        theme="light"
        style={{ borderRight: `1px solid ${token.colorBorderSecondary}` }}
      >
        <div style={{
          height: 64, display: 'flex', alignItems: 'center', gap: 10, padding: '0 18px',
          borderBottom: `1px solid ${token.colorBorderSecondary}`, overflow: 'hidden', whiteSpace: 'nowrap',
        }}>
          <img src={logo} alt="cisax外设" style={{ height: 24, width: 'auto', flexShrink: 0 }} />
          {!collapsed && (
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>cisax外设</div>
              <div style={{ fontSize: 11, color: token.colorTextTertiary }}>Peripheral ERP</div>
            </div>
          )}
        </div>
        <Menu
          mode="inline"
          theme="light"
          items={menuItems}
          selectedKeys={getSelectedKeys(location.pathname)}
          openKeys={openKeys}
          onOpenChange={(keys) => setOpenKeys(keys as string[])}
          onClick={({ key }) => { if (key.startsWith('/')) history.push(key); }}
          style={{ borderInlineEnd: 'none', height: 'calc(100vh - 64px)', overflowY: 'auto' }}
        />
      </Sider>
      <Layout>
        <Header style={{
          background: token.colorBgContainer, padding: '0 24px', display: 'flex',
          alignItems: 'center', justifyContent: 'space-between',
          borderBottom: `1px solid ${token.colorBorderSecondary}`, height: 64,
        }}>
          <Space size={12}>
            <Button
              type="text"
              icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
              onClick={() => setCollapsed(!collapsed)}
            />
            <Breadcrumb items={[{ title: 'cisax外设' }, { title: findTitle(location.pathname) }]} />
          </Space>
          <Space size={12}>
            <Tooltip title="刷新当前页">
              <Button type="text" icon={<ReloadOutlined />} onClick={() => history.go(0)} />
            </Tooltip>
            <Tag color="blue">{roleLabel}</Tag>
            <Dropdown menu={{
              items: [
                { key: 'account', icon: <UserOutlined />, label: '个人中心', onClick: () => history.push('/account') },
                { key: 'password', icon: <KeyOutlined />, label: '修改密码', onClick: () => history.push('/account') },
                { type: 'divider' },
                { key: 'logout', icon: <LogoutOutlined />, label: '退出登录', danger: true, onClick: () => {
                  localStorage.removeItem('peripheral_token');
                  localStorage.removeItem('peripheral_user');
                  history.push('/login');
                } },
              ],
            }}>
              <Space style={{ cursor: 'pointer' }}>
                <Avatar size={30} icon={<UserOutlined />} />
                <Typography.Text>{user?.realname || user?.username || '用户'}</Typography.Text>
              </Space>
            </Dropdown>
          </Space>
        </Header>
        <Content style={{ margin: 20, minHeight: 360 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
