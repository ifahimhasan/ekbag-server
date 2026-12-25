import { BLOOD_GROUPS, type BloodGroup } from '../types.js';

/** Red cells are safe when the patient has every antigen the donor has. */
export function canGive(donor: BloodGroup, patient: BloodGroup) {
  return ['A', 'B', '+'].every((antigen) => !donor.includes(antigen) || patient.includes(antigen));
}

export const donorsFor = (patient: BloodGroup) => BLOOD_GROUPS.filter((group) => canGive(group, patient));
export const patientsFor = (donor: BloodGroup) => BLOOD_GROUPS.filter((group) => canGive(donor, group));
