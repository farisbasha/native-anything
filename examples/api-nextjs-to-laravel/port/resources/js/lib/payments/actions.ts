import { callAction } from '@/lib/action';

// lib/payments/actions.ts of the original, called from the browser (`<form action={checkoutAction}>`).
export const checkoutAction = (form: FormData) => callAction<void>('checkoutAction', form);
export const customerPortalAction = (form: FormData) => callAction<void>('customerPortalAction', form);
