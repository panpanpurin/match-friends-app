// Mirrors the rules in backend/app/schemas/user.py, which has the final say.
export const isValidUsername = (value: string) => /^[A-Za-z0-9_]{3,30}$/.test(value);
export const isValidPassword = (value: string) => value.length >= 8 && value.length <= 128;
