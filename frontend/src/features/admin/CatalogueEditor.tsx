import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { Preference } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { Button } from '../../components/Button';
import { TagInput } from '../../components/TagInput';

export function CatalogueEditor({ current }: { current: Preference[] }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [names, setNames] = useState(() => current.map((preference) => preference.name));
  const save = useMutation({
    mutationFn: () => unwrap(api.PUT('/api/preferences', { body: { names } })),
    onSuccess: async (saved) => {
      toast.success(t('admin.saved'));
      setNames(saved.map((preference) => preference.name));
      client.setQueryData(queryKeys.preferences, saved);
      await Promise.all(
        [queryKeys.me, queryKeys.groups, queryKeys.matches].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
  const removesSome = current.some((preference) => !names.includes(preference.name));

  return (
    <div className="space-y-4">
      <TagInput label={t('admin.addPreference')} tags={names} maxLength={50} onChange={setNames} />
      {removesSome && (
        <p
          role="alert"
          className="rounded-xl border border-amber-300/25 bg-amber-400/10 px-3.5 py-2.5 text-sm text-amber-200"
        >
          {t('admin.removeWarning')}
        </p>
      )}
      <Button disabled={save.isPending} onClick={() => save.mutate()}>
        {t('common.save')}
      </Button>
    </div>
  );
}
