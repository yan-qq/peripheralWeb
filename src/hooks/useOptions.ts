import { useEffect, useState } from 'react';
import type { Option } from '@/constants';
import { loadOptions, OPTIONS } from '@/constants';

type LoaderKey = keyof typeof loadOptions;

export function useOptions(
  key: LoaderKey | 'condition' | 'fault' | 'channels' | 'roles' | 'warehouseType' | 'objectType' | 'sourceType' | 'customerType' | 'deviceStatus' | 'docStatus' | 'qcTarget' | 'disposal' | 'enabledStatus',
  arg?: any,
) {
  const [options, setOptions] = useState<Option[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (Object.prototype.hasOwnProperty.call(OPTIONS, key)) {
      setOptions(OPTIONS[key as keyof typeof OPTIONS]);
      return () => { active = false; };
    }
    setLoading(true);
    const loader = (loadOptions as any)[key];
    Promise.resolve(loader(arg)).then((data: Option[]) => {
      if (active) setOptions(data || []);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [key, arg]);

  return { options, loading };
}
