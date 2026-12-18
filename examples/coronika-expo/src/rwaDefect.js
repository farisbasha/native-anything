// Planted defects for the proof (examples/coronika-expo/defects.json). build.sh writes rwaDefectId.js with the id of
// RWA_DEFECT; the faithful build writes an empty id and every check below is false.
import { RWA_DEFECT_ID } from './rwaDefectId';

export const defect = (name) => RWA_DEFECT_ID === name;
