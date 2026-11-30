import type { components } from './schema';

type Schemas = components['schemas'];

export type Me = Schemas['MeOut'];
export type Group = Schemas['GroupOut'];
export type AdminUser = Schemas['AdminUserOut'];
export type Preference = Schemas['PreferenceOut'];
