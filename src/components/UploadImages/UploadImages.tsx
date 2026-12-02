import { Upload } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { resolveFileUrl, uploadImage } from '@/utils/upload';
import type { FileRecord } from '@/utils/upload';

interface UploadImagesProps {
  value?: (string | FileRecord)[];
  onChange?: (value: (string | FileRecord)[]) => void;
  remark?: string;
}

export default function UploadImages({ value = [], onChange, remark = '收购验机实拍' }: UploadImagesProps) {
  const photos = value || [];
  const fileList = photos.map((photo, index) => {
    const rawUrl = typeof photo === 'string' ? photo : photo.url;
    const url = resolveFileUrl(rawUrl);
    return {
      uid: (typeof photo !== 'string' && photo.record_id) || `${url}-${index}`,
      name: typeof photo === 'string' ? String(rawUrl).split('/').pop() || `图片${index + 1}` : photo.name || url,
      status: 'done' as const,
      url,
      thumbUrl: url,
    };
  });

  return (
    <Upload
      listType="picture-card"
      fileList={fileList}
      accept="image/*"
      maxCount={6}
      customRequest={(option) => uploadImage({
        ...option,
        onSuccess: (record: FileRecord) => {
          onChange?.([...photos, record]);
          option.onSuccess?.(record, record as any);
        },
        onError: (error: Error) => option.onError?.(error),
      } as any, remark)}
      onRemove={(file) => {
        onChange?.(photos.filter((photo, index) => {
          const url = typeof photo === 'string' ? photo : photo.url;
          const uid = (typeof photo !== 'string' && photo.record_id) || `${url}-${index}`;
          return uid !== file.uid;
        }));
        return true;
      }}
    >
      <div><PlusOutlined /><div style={{ marginTop: 8 }}>上传</div></div>
    </Upload>
  );
}
