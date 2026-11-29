import type { Staff, StaffRole } from './types';

export const STAFF_LEADERSHIP_ORDER: readonly StaffRole[] = [
  'UPWA President', 'UPWA Vice President', 'Principal', 'Vice Principal', 'Head Teacher',
];
export function isStaffLeadership(role: StaffRole) {
  return STAFF_LEADERSHIP_ORDER.includes(role);
}
export function orderStaffDirectory(staff: Staff[]): Staff[] {
  const rank=(role: StaffRole)=>{const i=STAFF_LEADERSHIP_ORDER.indexOf(role);return i<0?STAFF_LEADERSHIP_ORDER.length:i;};
  // Stable ties retain existing ordering; never mutate store/subject assignments.
  return [...staff].sort((a,b)=>rank(a.role)-rank(b.role));
}

/** Add leadership without renumbering existing staff or overwriting profile edits. */
export function ensureStaffLeadership(staff: Staff[]): Staff[] {
  const leaders: Staff[] = [
    {id:'stf-upwa-president',staffNumber:'UPWA/LEAD/PRESIDENT',title:'Dr.',firstName:'Chinwe',lastName:'Chike',gender:'FEMALE',role:'UPWA President',subject:'—',assignedClass:'UPWA leadership',phone:'',email:'',employmentDate:'',status:'ACTIVE'},
    {id:'stf-upwa-vice-president',staffNumber:'UPWA/LEAD/VICE-PRESIDENT',title:'Professor (Mrs.)',firstName:'Adedamola Olutoyin',lastName:'Onyeaso',gender:'FEMALE',role:'UPWA Vice President',subject:'—',assignedClass:'UPWA leadership',phone:'',email:'',employmentDate:'',status:'ACTIVE'},
  ];
  const missing=leaders.filter(leader=>!staff.some(person=>person.id===leader.id||person.role===leader.role));
  return missing.length ? [...staff,...missing] : staff;
}
