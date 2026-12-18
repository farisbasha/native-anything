// Set once the first page has hydrated: anything rendered after that is a client-side navigation.
let hydrated = false;
export const hasHydrated = () => hydrated;
export const markHydrated = () => {
  hydrated = true;
};
