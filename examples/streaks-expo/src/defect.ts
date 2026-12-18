// Planted defects (defects.json): the proof workflow builds the port once per defect with RWA_DEFECT=<id>, which build-ios.sh passes
// to the bundle as EXPO_PUBLIC_RWA_DEFECT. The product and the faithful proof build have no defect: the value is empty.
const planted = process.env.EXPO_PUBLIC_RWA_DEFECT ?? '';

export const defect = (id: string): boolean => planted === id;
