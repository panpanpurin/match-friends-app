import { lazy, Suspense, type ComponentType } from 'react';
import { Route, Routes } from 'react-router';
import { Loading } from '../components/Loading';
import { LoginPage } from '../features/auth/LoginPage';
import { AppLayout } from './AppLayout';
import { GuestOnly, RequireAdmin, RequireUser } from './guards';
import { NotFoundPage } from './NotFoundPage';

/** Loads a page's code only when it is first opened, keeping the first download small. */
function page<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(async () => {
    const component: ComponentType = (await load())[name];
    return { default: component };
  });
}

const RegisterPage = page(() => import('../features/auth/RegisterPage'), 'RegisterPage');
const HomePage = page(() => import('../features/home/HomePage'), 'HomePage');
const PeoplePage = page(() => import('../features/people/PeoplePage'), 'PeoplePage');
const GroupsPage = page(() => import('../features/groups/GroupsPage'), 'GroupsPage');
const PeopleMatchesPage = page(
  () => import('../features/matches/PeopleMatchesPage'),
  'PeopleMatchesPage',
);
const GroupMatchesPage = page(
  () => import('../features/matches/GroupMatchesPage'),
  'GroupMatchesPage',
);
const ChatPage = page(() => import('../features/chat/ChatPage'), 'ChatPage');
const ProfilePage = page(() => import('../features/profile/ProfilePage'), 'ProfilePage');
const PasswordPage = page(() => import('../features/profile/PasswordPage'), 'PasswordPage');
const TwoFactorPage = page(() => import('../features/profile/TwoFactorPage'), 'TwoFactorPage');
const PreferencesPage = page(
  () => import('../features/preferences/PreferencesPage'),
  'PreferencesPage',
);
const AdminPage = page(() => import('../features/admin/AdminPage'), 'AdminPage');

export function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<RequireUser />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/people" element={<PeoplePage />} />
            <Route path="/groups" element={<GroupsPage />} />
            <Route path="/matches/people" element={<PeopleMatchesPage />} />
            <Route path="/matches/groups" element={<GroupMatchesPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/chat/:userId" element={<ChatPage />} />
            <Route path="/chat/groups/:groupId" element={<ChatPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/profile/password" element={<PasswordPage />} />
            <Route path="/profile/two-factor" element={<TwoFactorPage />} />
            <Route path="/preferences" element={<PreferencesPage />} />
            <Route element={<RequireAdmin />}>
              <Route path="/admin" element={<AdminPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
