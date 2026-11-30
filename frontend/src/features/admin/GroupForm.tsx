import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { Preference } from '../../api/types';
import { Button } from '../../components/Button';
import { FormError } from '../../components/FormError';
import { PreferenceChecklist } from '../../components/PreferenceChecklist';
import { TextField } from '../../components/TextField';

export interface GroupFields {
  name: string;
  preference_ids: number[];
}

interface Props {
  preferences: Preference[];
  initial?: { name: string; preferences: Preference[] };
  submitLabel: string;
  pending: boolean;
  error: unknown;
  onSubmit: (fields: GroupFields) => void;
  onCancel?: () => void;
}

/** Name plus preferences, shared by creating and editing a group. */
export function GroupForm({
  preferences,
  initial,
  submitLabel,
  pending,
  error,
  onSubmit,
  onCancel,
}: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial?.name ?? '');
  const [selected, setSelected] = useState<ReadonlySet<number>>(
    () => new Set(initial?.preferences.map(({ id }) => id)),
  );
  const [submitted, setSubmitted] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;
    // Skips preferences removed from the catalogue after being selected.
    const ids = preferences.filter(({ id }) => selected.has(id)).map(({ id }) => id);
    onSubmit({ name: name.trim(), preference_ids: ids });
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
      {error != null && <FormError error={error} />}
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel}>
            {t('common.cancel')}
          </Button>
        )}
      </div>
    </form>
  );
}
