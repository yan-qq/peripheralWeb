import { message } from 'antd';
import { API_BASE } from './request';

export interface FileRecord {
  name: string;
  url: string;
  size: number;
  remark?: string;
  record_id?: string;
}

export const resolveFileUrl = (url?: string) => {
  if (!url) return '';
  const raw = String(url);
  if (/^(https?:|data:|blob:)/i.test(raw)) return raw;
  return `${API_BASE}${raw.startsWith('/') ? '' : '/'}${raw}`;
};

export interface UploadOption {
  file: File;
  onSuccess?: (response: FileRecord) => void;
  onError?: (error: Error) => void;
  onProgress?: (event: { percent: number }) => void;
}

interface FileCreateResponse {
  record_id: string;
  name: string;
  url: string;
  size: number;
}

export async function uploadImage(option: UploadOption, remark = '收购验机实拍'): Promise<void> {
  const { file, onSuccess, onError } = option;
  try {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('remark', remark);

    const token = localStorage.getItem('peripheral_token');
    const headers: HeadersInit = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(`${API_BASE}/api/file/create`, { method: 'POST', headers, body: form });
    let payload: { status: number; code: number; message: string; data: FileCreateResponse };
    try {
      payload = await response.json();
    } catch {
      throw new Error(`服务返回异常（HTTP ${response.status}）`);
    }
    if (!response.ok || payload.status !== 200 || payload.code !== 0) {
      throw new Error(payload.message || `上传失败（HTTP ${response.status}）`);
    }

    const data = payload.data;
    const url = resolveFileUrl(data.url);
    const record: FileRecord = {
      record_id: data.record_id,
      name: data.name,
      url,
      size: data.size,
      remark,
    };
    onSuccess?.(record);
  } catch (error: any) {
    message.error(error?.message || '上传失败');
    onError?.(error);
  }
}
