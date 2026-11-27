import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, SectionTitle } from '../../components/Card';
import { PagePanel } from '../../components/PagePanel';
import { QueryState } from '../../components/QueryState';
import { AdminArt } from '../../illustrations';
import { usePreferences } from '../preferences/usePreferences';
import { CatalogueEditor } from './CatalogueEditor';
import { GroupCreator } from './GroupCreator';
import { GroupRemover } from './GroupRemover';
import { ReportButton } from './ReportButton';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <section>
        <SectionTitle>{title}</SectionTitle>
        {children}
      </section>
    </Card>
  );
}

export function AdminPage() {
  const { t } = useTranslation();
  const preferences = usePreferences();
  return (
    <PagePanel title={t('admin.title')} subtitle={t('admin.text')} art={<AdminArt />}>
      <QueryState query={preferences}>
        {(current) => (
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title={t('admin.preferencesLabel')}>
              <CatalogueEditor current={current} />
            </Section>
            <Section title={t('admin.newGroup')}>
              <GroupCreator preferences={current} />
            </Section>
          </div>
        )}
      </QueryState>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Section title={t('admin.groupsLabel')}>
          <GroupRemover />
        </Section>
        <Section title={t('admin.report')}>
          <ReportButton />
        </Section>
      </div>
    </PagePanel>
  );
}
