// Planted defects for the proof (examples/coronika-expo/defects.json). build.sh writes rwaDefect.json with the id of
// RWA_DEFECT; the faithful build writes an empty id and every check below is false.
const { id } = require('./rwaDefect.json');

export const defect = (name) => id === name;
