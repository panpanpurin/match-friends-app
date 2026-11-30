import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { Preference } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { GroupForm, type GroupFields } from './GroupForm';

export function GroupCreator({ preferences }: { preferences: Preference[] }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  // A new key mounts an empty form after each group is created.
  const [formKey, setFormKey] = useState(0);
  const create = useMutation({
    mutationFn: (body: GroupFields) => unwrap(api.POST('/api/groups', { body })),
    meta: { inlineError: true },
    onSuccess: async (group) => {
      toast.success(t('admin.groupCreated', { name: group.name }));
      setFormKey((key) => key + 1);
      await Promise.all(
        [queryKeys.groups, queryKeys.matches].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });

  return (
    <GroupForm
      key={formKey}
      preferences={preferences}
      submitLabel={t('admin.createGroup')}
      pending={create.isPending}
      error={create.error}
      onSubmit={(fields) => create.mutate(fields)}
    />
  );
}
