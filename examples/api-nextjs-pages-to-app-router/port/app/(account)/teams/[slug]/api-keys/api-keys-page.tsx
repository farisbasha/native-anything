'use client';

import APIKeysContainer from '@/components/apiKey/APIKeysContainer';
import type { TeamFeature } from 'types';

const APIKeys = ({ teamFeatures }: { teamFeatures: TeamFeature }) => {
  return <APIKeysContainer teamFeatures={teamFeatures} />;
};

export default APIKeys;
