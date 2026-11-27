import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { Preference } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { PreferenceChecklist } from '../../components/PreferenceChecklist';
import { TextField } from '../../components/TextField';

export function GroupCreator({ preferences }: { preferences: Preference[] }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const [name, setName] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<number>>(new Set());
  const [submitted, setSubmitted] = useState(false);
  const create = useMutation({
    mutationFn: () => {
      // Skips preferences removed from the catalogue after being selected.
      const ids = preferences.filter(({ id }) => selected.has(id)).map(({ id }) => id);
      return unwrap(api.POST('/api/groups', { body: { name: name.trim(), preference_ids: ids } }));
    },
    meta: { inlineError: true },
    onSuccess: async (group) => {
      toast.success(t('admin.groupCreated', { name: group.name }));
      setName('');
      setSelected(new Set());
      setSubmitted(false);
      await Promise.all(
        [queryKeys.groups, queryKeys.matches].map((queryKey) =>
          client.invalidateQueries({ queryKey }),
        ),
      );
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (name.trim()) create.mutate();
  };

  return (
    <form className="space-y-4" onSubmit={submit} noValidate>
      <TextField
        label={t('admin.groupName')}
        maxLength={60}
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={submitted && !name.trim() ? t('admin.groupNameRequired') : undefined}
      />
      {preferences.length > 0 && (
        <fieldset>
          <legend className="mb-2.5 text-sm font-semibold text-ink-300">
            {t('admin.groupPreferences')}
          </legend>
          <PreferenceChecklist options={preferences} selected={selected} onChange={setSelected} />
        </fieldset>
      )}
      {create.isError && <FormError error={create.error} />}
      <Button type="submit" disabled={create.isPending}>
        {t('admin.createGroup')}
      </Button>
    </form>
  );
}
