import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, unwrap } from '../../api/client';
import { Button } from '../../components/Button';
import { downloadText } from './downloadText';

export function ReportButton() {
  const { t } = useTranslation();
  const report = useMutation({
    mutationFn: () => unwrap(api.GET('/api/admin/report')),
    onSuccess: (data) => {
      const lines = [
        t('admin.reportUsers', { count: data.users }),
        t('admin.reportPreferences', { count: data.preferences }),
        t('admin.reportGroups', { count: data.groups }),
        t('admin.reportMessages', { count: data.direct_messages }),
      ];
      downloadText(t('admin.reportFile'), `${lines.join('\n')}\n`);
    },
  });
  return (
    <Button variant="secondary" disabled={report.isPending} onClick={() => report.mutate()}>
      {t('admin.downloadReport')}
    </Button>
  );
}
