import type { components } from './schema';

type Schemas = components['schemas'];

export type Me = Schemas['MeOut'];
export type Group = Schemas['GroupOut'];
export type Preference = Schemas['PreferenceOut'];
