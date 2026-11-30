export const queryKeys = {
  me: ['me'] as const,
  // Set by signing out, so the login page does not send the next user back to the last page.
  signedOut: ['signed-out'] as const,
  preferences: ['preferences'] as const,
  people: ['people'] as const,
  adminUsers: ['admin-users'] as const,
  groups: ['groups'] as const,
  matches: ['matches'] as const,
  contacts: ['contacts'] as const,
  conversations: ['conversation'] as const,
  groupConversations: ['group-conversation'] as const,
  conversation: (userId: number) => ['conversation', userId] as const,
  groupConversation: (groupId: number) => ['group-conversation', groupId] as const,
};
