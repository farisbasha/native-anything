import { openDatabaseSync } from 'expo-sqlite';
export const useDb = () => openDatabaseSync('x.db');
