import React, { useEffect, useState } from 'react';
import { Alert, Button, Card, Checkbox, Col, message, Row, Select, Space, Spin, Tree, TreeSelect } from 'antd';
import PageHeader from '@/components/PageHeader';
import { request } from '@/utils/request';

export default function PermissionSettings() {
  const [roles, setRoles] = useState<any[]>([]);
  const [menus, setMenus] = useState<any[]>([]);
  const [roleId, setRoleId] = useState<string>();
  const [granted, setGranted] = useState<{ menu_ids: string[]; action_ids: string[] }>({ menu_ids: [], action_ids: [] });
  const [checkedMenus, setCheckedMenus] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      request<any>('/api/role/page', { pagination: { offset: 0, limit: 200 }, conditions: {} }, { silent: true }).catch(() => ({ list: [] })),
      request<any>('/api/menu/tree', { pagination: { offset: 0, limit: 1000 }, conditions: {} }, { silent: true }).catch(() => ({ list: [] })),
    ]).then(([r, m]) => { setRoles(r?.list || []); setMenus(m?.list || m || []); });
  }, []);

  useEffect(() => {
    if (!roleId) return;
    setLoading(true);
    request<any>('/api/role/one', { record_id: roleId }, { silent: true }).then((res) => {
      const menuIds = res.menu_ids || [];
      setCheckedMenus(menuIds);
      setGranted({ menu_ids: menuIds, action_ids: res.action_ids || [] });
    }).catch(() => {}).finally(() => setLoading(false));
  }, [roleId]);

  const save = async () => {
    if (!roleId) return message.warning('请先选择角色');
    setSaving(true);
    try {
      await request('/api/role/grant', {
        role_id: roleId,
        menu_ids: checkedMenus,
        actions: granted.action_ids.map((actionId) => {
          const found = findAction(menus, actionId);
          return { menu_id: found?.menu_id || '', action_id: actionId };
        }),
      });
      message.success('授权已保存（全量覆盖）');
    } catch { /* 已提示 */ } finally { setSaving(false); }
  };

  const toTreeData = (list: any[]): any[] => (list || []).map((m) => ({
    title: m.name,
    value: m.record_id,
    key: m.record_id,
    children: toTreeData(m.children || []),
  }));

  return (
    <div>
      <PageHeader title="角色与权限" description="配置业务角色的菜单与动作授权；授权为全量覆盖语义，未勾选的旧授权将被清除" />
      <Alert type="warning" showIcon style={{ marginBottom: 16 }} message="登录 JWT 中的角色（admin/purchaser/qc_repairer/assembler/sales/keeper）与此处的业务角色表为两套体系，请注意区分。" />
      <Card title="选择角色" style={{ marginBottom: 16 }}>
        <Space>
          <Select showSearch style={{ width: 280 }} placeholder="选择角色" options={roles.map((r) => ({ label: `${r.name} (${r.code})`, value: r.record_id }))} onChange={setRoleId} />
          <Button type="primary" loading={saving} onClick={save} disabled={!roleId}>保存授权</Button>
        </Space>
      </Card>
      <Spin spinning={loading}>
        <Row gutter={16}>
          <Col span={12}>
            <Card title="菜单授权">
              <Tree
                checkable
                treeData={toTreeData(menus)}
                checkedKeys={checkedMenus}
                onCheck={(keys) => setCheckedMenus((keys as any[]).filter((k) => typeof k === 'string'))}
                defaultExpandAll
              />
            </Card>
          </Col>
          <Col span={12}>
            <Card title="动作授权">
              <Checkbox.Group
                value={granted.action_ids}
                onChange={(v) => setGranted({ ...granted, action_ids: v as string[] })}
                options={collectActions(menus).map((a) => ({ label: `${a.name} (${a.code})`, value: a.record_id }))}
              />
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
}

function collectActions(menus: any[]): any[] {
  const result: any[] = [];
  const walk = (list: any[]) => (list || []).forEach((m) => { (m.actions || []).forEach((a: any) => result.push({ ...a, menu_id: m.record_id })); walk(m.children || []); });
  walk(menus);
  return result;
}

function findAction(menus: any[], actionId: string) { return collectActions(menus).find((a) => a.record_id === actionId); }
