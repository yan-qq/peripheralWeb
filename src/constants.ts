import type { Conditions } from './utils/request';
import { eq, pageQuery } from './utils/request';

export type Option = { label: string; value: string | number };

export const OPTIONS: Record<string, Option[]> = {
  enabledStatus: [
    { label: '启用', value: 'enabled' },
    { label: '停用', value: 'disabled' },
  ],
  docStatus: [
    { label: '草稿', value: 'draft' },
    { label: '待审核', value: 'pending' },
    { label: '已审核', value: 'audited' },
    { label: '已冲红', value: 'void' },
  ],
  objectType: [
    { label: '整机', value: 'device' },
    { label: '配件', value: 'part' },
    { label: '客制成品', value: 'custom' },
  ],
  warehouseType: [
    { label: '待检仓', value: 'pending_qc' },
    { label: '可售仓', value: 'saleable' },
    { label: '维修仓', value: 'repair' },
    { label: '配件仓', value: 'part' },
    { label: '报废仓', value: 'scrap' },
  ],
  apportionType: [
    { label: '按件数分摊', value: 'by_count' },
    { label: '按金额分摊', value: 'by_amount' },
  ],
  deviceStatus: [
    { label: '待检', value: 'pending_qc' },
    { label: '待维修', value: 'pending_repair' },
    { label: '维修中', value: 'repairing' },
    { label: '良品可售', value: 'saleable' },
    { label: '待拆件', value: 'pending_disasm' },
    { label: '已拆解', value: 'disassembled' },
    { label: '已报废', value: 'scrapped' },
    { label: '已售出', value: 'sold' },
    { label: '已退货', value: 'returned' },
  ],
  qcResult: [
    { label: '合格', value: 'pass' },
    { label: '不合格', value: 'fail' },
  ],
  qcTarget: [
    { label: '转入可售', value: 'saleable' },
    { label: '转入维修', value: 'repair' },
    { label: '转入拆件', value: 'disasm' },
    { label: '直接报废', value: 'scrap' },
  ],
  repairStatus: [
    { label: '维修中', value: 'repairing' },
    { label: '已结单', value: 'finished' },
  ],
  repairResult: [
    { label: '修复完成', value: 'fixed' },
    { label: '无法修复', value: 'unfixable' },
    { label: '建议拆件', value: 'disasm' },
  ],
  disasmType: [
    { label: '整机拆件', value: 'device' },
    { label: '客制逆向拆装', value: 'custom' },
  ],
  customerType: [
    { label: '卖家', value: 'seller' },
    { label: '买家', value: 'buyer' },
  ],
  customerFlag: [
    { label: '正常', value: 'normal' },
    { label: '需留意', value: 'caution' },
  ],
  shipStatus: [
    { label: '已锁定', value: 'locked' },
    { label: '已出库', value: 'shipped' },
    { label: '已收货', value: 'delivered' },
    { label: '已退货', value: 'returned' },
    { label: '已关闭', value: 'closed' },
  ],
  paymentStatus: [
    { label: '待结算', value: 'pending_settlement' },
    { label: '部分到账', value: 'partial_settled' },
    { label: '已结清', value: 'settled' },
  ],
  purchaseArrivalStatus: [
    { label: '未到货', value: 'unarrived' },
    { label: '已到货', value: 'arrived' },
  ],
  refundStatus: [
    { label: '无退款', value: 'none' },
    { label: '退款中', value: 'refunding' },
    { label: '已退款', value: 'refunded' },
  ],
  shippingBearer: [
    { label: '买家承担', value: 'buyer' },
    { label: '卖家承担', value: 'seller' },
    { label: '平台承担', value: 'platform' },
  ],
  returnShippingBearer: [
    { label: '买家承担', value: 'buyer' },
    { label: '卖家承担', value: 'seller' },
  ],
  settleType: [
    { label: '定金/预收款', value: 'prepay' },
    { label: '尾款', value: 'balance' },
    { label: '部分回款', value: 'partial' },
  ],
  writeoffStatus: [
    { label: '未核销', value: 'none' },
    { label: '部分核销', value: 'partial' },
    { label: '已核销', value: 'written_off' },
  ],
  disposal: [
    { label: '重新入库', value: 'saleable' },
    { label: '转维修', value: 'repair' },
    { label: '转拆件', value: 'disasm' },
    { label: '报废', value: 'scrap' },
  ],
  roles: [
    { label: '管理员', value: 'admin' },
    { label: '收购员', value: 'purchaser' },
    { label: '质检维修员', value: 'qc_repairer' },
    { label: '组装师傅', value: 'assembler' },
    { label: '销售客服', value: 'sales' },
    { label: '仓库管理员', value: 'keeper' },
  ],
  condition: [
    { label: '99新', value: '99new' },
    { label: '95新', value: '95new' },
    { label: '9新', value: '9new' },
    { label: '85新', value: '85new' },
    { label: '8新', value: '8new' },
    { label: '故障机', value: 'broken' },
  ],
  fault: [
    { label: '按键失灵', value: 'key_fail' },
    { label: '轴体连击', value: 'double_click' },
    { label: '灯效异常', value: 'light_abnormal' },
    { label: '外壳开裂', value: 'shell_crack' },
    { label: '接口松动', value: 'port_loose' },
    { label: '进水痕迹', value: 'water_trace' },
    { label: '缺键帽', value: 'cap_missing' },
  ],
  channels: [
    { label: '闲鱼', value: 'xianyu' },
    { label: '抖音小店', value: 'dyshop' },
    { label: '抖音直播', value: 'dylive' },
    { label: '微信私域', value: 'wechat' },
    { label: '线下门店', value: 'store' },
    { label: '同行批发', value: 'wholesale' },
  ],
  docTypes: [
    { label: '收购单', value: 'purchase' },
    { label: '质检单', value: 'qc' },
    { label: '维修单', value: 'repair' },
    { label: '组装单', value: 'assemble' },
    { label: '拆件单', value: 'disassembly' },
    { label: '调拨单', value: 'transfer' },
    { label: '盘点单', value: 'stocktake' },
    { label: '报废单', value: 'scrap' },
    { label: '销售单', value: 'sale' },
    { label: '退货单', value: 'return' },
  ],
};

const fallback: Record<string, Option[]> = {
  warehouse: [
    { label: '待检仓 W01', value: 'W01' },
    { label: '可售仓 W02', value: 'W02' },
    { label: '维修仓 W03', value: 'W03' },
    { label: '配件仓 W04', value: 'W04' },
    { label: '报废仓 W05', value: 'W05' },
  ],
  sourceType: [
    { label: '个人上门', value: 'personal' },
    { label: '到店出售', value: 'store' },
    { label: '同行批量', value: 'wholesale' },
  ],
};

async function fetchOptions(
  path: string,
  conditions: Conditions,
  map: (row: any) => Option,
  fallbackKey?: string,
): Promise<Option[]> {
  try {
    const res = await pageQuery(path, { pageSize: 1000, conditions });
    return (res.list || []).map(map);
  } catch {
    return fallbackKey ? fallback[fallbackKey] || [] : [];
  }
}

export const loadOptions = {
  warehouse: () => fetchOptions('/api/basic/warehouse/page', { status: eq('enabled') }, (r) => ({ label: r.name, value: r.record_id }), 'warehouse'),
  channel: () => fetchOptions('/api/basic/channel/page', { status: eq('enabled') }, (r) => ({ label: r.name, value: r.record_id })),
  dict: (dictType: string) => fetchOptions('/api/basic/dict/page', { dict_type: eq(dictType), status: eq('enabled') }, (r) => ({ label: r.label, value: r.code })),
  sourceType: () => fetchOptions('/api/basic/dict/page', { dict_type: eq('source'), status: eq('enabled') }, (r) => ({ label: r.label, value: r.code })),
  category: (objectType?: string) => fetchOptions('/api/basic/category/page', { ...(objectType ? { object_type: eq(objectType) } : {}), status: eq('enabled') }, (r) => ({ label: r.name, value: r.record_id })),
  categoryWithType: () => fetchOptions('/api/basic/category/page', { status: eq('enabled') }, (r) => ({ label: `${r.name} (${r.code})`, value: r.code, objectType: r.object_type } as Option)),
  categoryWithTypeValue: () => fetchOptions('/api/basic/category/page', { status: eq('enabled') }, (r) => ({ label: `${r.name} (${r.code})`, value: r.record_id, objectType: r.object_type } as Option)),
  brand: () => fetchOptions('/api/basic/brand/page', {}, (r) => ({ label: r.name, value: r.name })),
  product: (objectType?: string) => fetchOptions('/api/product/page', { ...(objectType ? { object_type: eq(objectType) } : {}), status: eq('enabled') }, (r) => ({ label: `${r.name}${r.code ? ` (${r.code})` : ''}`, value: r.record_id })),
  customer: (customerType: string) => fetchOptions('/api/customer/page', { customer_type: eq(customerType) }, (r) => ({ label: r.name, value: r.record_id })),
  user: () => fetchOptions('/api/user/page', { status: eq('enabled') }, (r) => ({ label: r.realname || r.username, value: r.realname || r.username })),
  bom: () => fetchOptions('/api/bom/page', { status: eq('enabled') }, (r) => ({ label: `${r.name} v${r.version}`, value: r.record_id })),
  device: (conditions: Conditions = {}) => fetchOptions('/api/device/page', conditions, (r) => ({ label: `${r.serial_no} ${r.product_name || ''}`, value: r.record_id })),
};

export const labelOf = (value: any, options?: Option[]) => options?.find((o) => String(o.value) === String(value))?.label || String(value ?? '-');

export const statusColor: Record<string, string> = {
  draft: 'default',
  pending: 'orange',
  audited: 'green',
  void: 'red',
  locked: 'gold',
  shipped: 'blue',
  delivered: 'cyan',
  pending_settlement: 'orange',
  partial_settled: 'gold',
  settled: 'green',
  unarrived: 'orange',
  arrived: 'green',
  refunding: 'orange',
  returned: 'purple',
  closed: 'default',
  enabled: 'green',
  disabled: 'default',
  pending_qc: 'orange',
  pending_repair: 'volcano',
  repairing: 'processing',
  saleable: 'green',
  pending_disasm: 'gold',
  disassembled: 'default',
  scrapped: 'red',
  sold: 'blue',
  returned_device: 'purple',
  caution: 'red',
  normal: 'green',
  pass: 'green',
  fail: 'red',
  fixed: 'green',
  unfixable: 'red',
  disasm: 'gold',
  finished: 'green',
  repairing_order: 'processing',
};
