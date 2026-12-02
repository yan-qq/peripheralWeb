import { message, Modal } from 'antd';

const runtimeApiBase = (window as any).__API_BASE__;
export const API_BASE = typeof runtimeApiBase === 'string' ? runtimeApiBase.replace(/\/$/, '') : '';

export interface ApiResponse<T = any> {
  status: number;
  code: number;
  message: string;
  data: T;
  errors?: any[];
}

export class ApiError extends Error {
  code: number;
  constructor(msg: string, code = 400) {
    super(msg);
    this.code = code;
  }
}

let authFailedHandled = false;

export async function request<T = any>(
  path: string,
  body: Record<string, any> = {},
  options: { silent?: boolean; noAuth?: boolean } = {},
): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (!options.noAuth) {
    const token = localStorage.getItem('peripheral_token');
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch (e: any) {
    throw new ApiError(e?.message || '无法连接服务器，请检查网络或服务地址', 0);
  }
  let payload: ApiResponse<T>;
  try {
    payload = await res.json();
  } catch {
    throw new ApiError(`服务返回异常（HTTP ${res.status}）`, res.status);
  }
  if (payload.status === 200 && payload.code === 0) return payload.data;
  if (payload.code === 401 && !authFailedHandled) {
    authFailedHandled = true;
    localStorage.removeItem('peripheral_token');
    localStorage.removeItem('peripheral_user');
    Modal.error({
      title: '登录已失效',
      content: '请重新登录后再继续操作。',
      onOk: () => {
        authFailedHandled = false;
        location.href = '/login';
      },
    });
  }
  const err = new ApiError(payload.message || `请求失败（${res.status}）`, payload.code ?? res.status);
  if (!options.silent && payload.code !== 401) message.error(err.message);
  throw err;
}

export interface PaginationReq {
  offset?: number;
  limit?: number;
  sort?: string;
}

export type ConditionValue = { op?: string; values?: any[] };
export type Conditions = Record<string, ConditionValue | any>;

export interface PageResult<T> {
  pagination: PaginationReq;
  list: T[];
  total: number;
  hasNext?: boolean;
}

export const eq = (v: any): ConditionValue => ({ op: 'eq', values: v === undefined || v === null || v === '' ? [] : [v] });
export const like = (v: any): ConditionValue => ({ op: 'like', values: v ? [v] : [] });
export const between = (a: any, b: any): ConditionValue => ({ op: 'between', values: a && b ? [a, b] : [] });

export function compactConditions(conditions: Conditions): Conditions {
  const result: Conditions = {};
  Object.keys(conditions || {}).forEach((key) => {
    const val = conditions[key];
    if (val && typeof val === 'object' && 'values' in val) {
      if (val.values && val.values.length) result[key] = val;
    } else if (val !== undefined && val !== null && val !== '') {
      result[key] = val;
    }
  });
  return result;
}

export async function pageQuery<T = any>(
  path: string,
  params: {
    current?: number;
    pageSize?: number;
    conditions?: Conditions;
    sort?: string;
  } = {},
): Promise<PageResult<T>> {
  const { current = 1, pageSize = 20, conditions = {}, sort } = params;
  return request<PageResult<T>>(path, {
    pagination: { offset: (current - 1) * pageSize, limit: pageSize, sort },
    conditions: compactConditions(conditions),
  });
}

export function downloadText(filename: string, content: string, type = 'text/csv;charset=utf-8') {
  const blob = new Blob(['\ufeff' + content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportRows(filename: string, columns: { title: string; dataIndex?: string }[], rows: any[]) {
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = columns.map((c) => esc(c.title)).join(',');
  const body = rows.map((row) => columns.map((c) => esc(c.dataIndex ? row[c.dataIndex] : '')).join(',')).join('\n');
  downloadText(filename, `${header}\n${body}`);
}

export function formatMoney(v: any) {
  const n = Number(v || 0);
  return `¥${n.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(v: any) {
  if (!v) return '-';
  try {
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return String(v);
    return d.toLocaleString('zh-CN', { hour12: false });
  } catch {
    return String(v);
  }
}

export function parseJsonArray(v: any): any[] {
  if (Array.isArray(v)) return v;
  if (!v) return [];
  try {
    const parsed = JSON.parse(v);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function newRequestId(): string {
  const cryptoObj: any = typeof crypto !== 'undefined' ? crypto : {};
  if (typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
}
