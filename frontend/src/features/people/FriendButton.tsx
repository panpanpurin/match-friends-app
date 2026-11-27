import { UserMinusIcon, UserPlusIcon } from '@heroicons/react/16/solid';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/Button';
import { useSetFriend } from './relationships';

export function FriendButton({ userId, isFriend }: { userId: number; isFriend: boolean }) {
  const { t } = useTranslation();
  const setFriend = useSetFriend();
  const Icon = isFriend ? UserMinusIcon : UserPlusIcon;
  return (
    <Button
      variant={isFriend ? 'secondary' : 'primary'}
      size="sm"
      disabled={setFriend.isPending}
      onClick={() => setFriend.mutate({ userId, friend: !isFriend })}
    >
      <Icon className="size-4" aria-hidden="true" />
      {isFriend ? t('people.removeFriend') : t('people.addFriend')}
    </Button>
  );
}
