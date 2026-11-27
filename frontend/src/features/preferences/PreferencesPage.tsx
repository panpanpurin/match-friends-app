import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'react-toastify';
import { api, unwrap } from '../../api/client';
import type { Preference } from '../../api/types';
import { queryKeys } from '../../app/queryKeys';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { PagePanel } from '../../components/PagePanel';
import { PreferenceChecklist } from '../../components/PreferenceChecklist';
import { QueryState } from '../../components/QueryState';
import { PreferencesArt } from '../../illustrations';
import { useMe } from '../auth/session';
import { usePreferences } from './usePreferences';

export function PreferencesPage() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  return (
    <PagePanel
      title={t('preferences.title')}
      subtitle={t('preferences.subtitle')}
      art={<PreferencesArt />}
      width="narrow"
    >
      <Card>
        <QueryState query={preferences}>
          {(options) =>
            options.length === 0 ? (
              <EmptyState art={<PreferencesArt />}>{t('preferences.empty')}</EmptyState>
            ) : (
              <PreferencesForm options={options} />
            )
          }
        </QueryState>
      </Card>
    </PagePanel>
  );
}

function PreferencesForm({ options }: { options: Preference[] }) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const me = useMe();
  const [selected, setSelected] = useState<ReadonlySet<number>>(
    () => new Set(me.preferences.map((p) => p.id)),
  );
  const save = useMutation({
    mutationFn: () => {
      // Skips options an administrator removed while the page was open.
      const ids = options.filter((option) => selected.has(option.id)).map((option) => option.id);
      return unwrap(api.PUT('/api/me/preferences', { body: { preference_ids: ids } }));
    },
    onSuccess: async () => {
      toast.success(t('preferences.saved'));
      await Promise.all(
        [queryKeys.me, queryKeys.matches].map((queryKey) => client.invalidateQueries({ queryKey })),
      );
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit}>
      <div className="mb-6">
        <PreferenceChecklist options={options} selected={selected} onChange={setSelected} />
      </div>
      <Button type="submit" disabled={save.isPending}>
        {t('common.save')}
      </Button>
    </form>
  );
}
