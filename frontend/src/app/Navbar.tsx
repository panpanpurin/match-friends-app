import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
  Menu,
  MenuButton,
  MenuItem,
  MenuItems,
  MenuSeparator,
} from '@headlessui/react';
import {
  ArrowRightStartOnRectangleIcon,
  Bars3Icon,
  ChevronDownIcon,
  Cog6ToothIcon,
  HeartIcon,
  UserCircleIcon,
  XMarkIcon,
} from '@heroicons/react/20/solid';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router';
import logo from '../assets/atlax.png';
import { Avatar } from '../components/Avatar';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { useLogout, useMe } from '../features/auth/session';

const links = [
  { to: '/matches/people', label: 'nav.matches' },
  { to: '/matches/groups', label: 'nav.groupMatches' },
  { to: '/people', label: 'nav.people' },
  { to: '/groups', label: 'nav.groups' },
  { to: '/chat', label: 'nav.chat' },
] as const;

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
    isActive ? 'bg-ink-800 text-white' : 'text-ink-300 hover:bg-ink-800/60 hover:text-white'
  }`;

const menuItemClass =
  'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-100 data-focus:bg-ink-700';

export function Navbar() {
  const { t } = useTranslation();
  const me = useMe();
  const logout = useLogout();

  const userLinks = [
    { to: '/profile', label: t('nav.profile'), icon: UserCircleIcon },
    { to: '/preferences', label: t('nav.preferences'), icon: HeartIcon },
    ...(me.is_admin ? [{ to: '/admin', label: t('nav.admin'), icon: Cog6ToothIcon }] : []),
  ];

  return (
    <Disclosure
      as="nav"
      className="sticky top-0 z-20 border-b border-ink-700/60 bg-ink-950/75 backdrop-blur-lg"
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:px-6">
        <DisclosureButton className="group rounded-lg p-2 text-ink-300 hover:bg-ink-800 hover:text-white lg:hidden">
          <span className="sr-only">{t('nav.openMenu')}</span>
          <Bars3Icon className="size-6 group-data-open:hidden" aria-hidden="true" />
          <XMarkIcon className="hidden size-6 group-data-open:block" aria-hidden="true" />
        </DisclosureButton>

        <Link to="/" className="mr-3 shrink-0 rounded-md">
          <img className="h-7 w-auto" src={logo} alt="Atlax" />
        </Link>

        <div className="hidden gap-1 lg:flex">
          {links.map(({ to, label }) => (
            <NavLink key={to} to={to} className={linkClass}>
              {t(label)}
            </NavLink>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:block">
            <LanguageSwitcher />
          </div>
          <Menu>
            {/* Hidden label instead of aria-label, so the visible username stays part of the
                button's name (voice control users say what they see). */}
            <MenuButton className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-900 py-1 pr-2.5 pl-1 text-sm font-semibold text-ink-100 hover:border-ink-600 data-open:border-brand-light">
              <span className="sr-only">{t('nav.openUserMenu')}</span>
              <Avatar name={me.username} size="sm" />
              <span className="hidden max-w-32 truncate md:inline">{me.username}</span>
              <ChevronDownIcon className="size-4 text-ink-400" aria-hidden="true" />
            </MenuButton>
            <MenuItems
              anchor={{ to: 'bottom end', gap: 8 }}
              transition
              className="z-30 w-60 rounded-2xl border border-ink-700 bg-ink-850 p-1.5 shadow-2xl shadow-black/50 outline-none transition duration-100 data-closed:scale-95 data-closed:opacity-0"
            >
              <div className="px-3 pt-2 pb-2.5">
                <p className="text-xs text-ink-400">{t('nav.signedInAs')}</p>
                <p className="truncate text-sm font-bold text-white">{me.username}</p>
              </div>
              <MenuSeparator className="my-1 h-px bg-ink-700" />
              {userLinks.map(({ to, label, icon: Icon }) => (
                <MenuItem key={to}>
                  <Link to={to} className={menuItemClass}>
                    <Icon className="size-4 text-ink-400" aria-hidden="true" />
                    {label}
                  </Link>
                </MenuItem>
              ))}
              <MenuSeparator className="my-1 h-px bg-ink-700" />
              <MenuItem>
                <button type="button" className={menuItemClass} onClick={() => logout.mutate()}>
                  <ArrowRightStartOnRectangleIcon
                    className="size-4 text-ink-400"
                    aria-hidden="true"
                  />
                  {t('nav.signOut')}
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </div>
      </div>

      <DisclosurePanel className="space-y-1 border-t border-ink-700/60 px-4 py-3 lg:hidden">
        {({ close }) => (
          <>
            {links.map(({ to, label }) => (
              <NavLink key={to} to={to} className={linkClass} onClick={() => close()}>
                {t(label)}
              </NavLink>
            ))}
            <div className="pt-2 sm:hidden">
              <LanguageSwitcher />
            </div>
          </>
        )}
      </DisclosurePanel>
    </Disclosure>
  );
}
