/**
 * Seeded defects for rewrite-anything's structural gate. Test builds only: EXPO_PUBLIC_RWA_DEFECT is unset in a real
 * build, so every check below is false and the screens render as the web original.
 */
export const defect = process.env.EXPO_PUBLIC_RWA_DEFECT ?? '';
export const is = (name: string): boolean => defect === name;
