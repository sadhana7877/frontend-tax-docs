// Simulated data storage using localStorage

export type UserRole = 'officer' | 'supervisor1' | 'supervisor2';

export interface AuditRecord {
  id: string;
  caseName: string;
  panNumber: string;
  assessmentYear: string;
  caseNo: string;
  documentUrl: string;
  documentData?: string; // base64 encoded file data
  documentName?: string; // original file name
  documentType?: string; // file MIME type
  createdBy: string;
  createdAt: string;
  status: 'pending_with_officer' | 'with_s1' | 'with_s2' | 'completed';
  officerNotes?: string;
  officerReviewedAt?: string;
  assignedOfficer?: string;
  s1Comments?: string;
  s1ReviewedAt?: string;
  s2Comments?: string;
  s2ReviewedAt?: string;
}

export interface User {
  name: string;
  role: UserRole;
}

const STORAGE_KEYS = {
  CURRENT_USER: 'audit_current_user',
  RECORDS: 'audit_records',
  SUPERVISORS: 'audit_supervisors',
};

// User management
export const setCurrentUser = (user: User) => {
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
};

export const getCurrentUser = (): User | null => {
  const user = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  return user ? JSON.parse(user) : null;
};

export const clearCurrentUser = () => {
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
};

// Records management
export const getRecords = (): AuditRecord[] => {
  const records = localStorage.getItem(STORAGE_KEYS.RECORDS);
  return records ? JSON.parse(records) : [];
};

export const saveRecords = (records: AuditRecord[]) => {
  localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
};

export const addRecord = (record: AuditRecord) => {
  const records = getRecords();
  records.push(record);
  saveRecords(records);
};

export const updateRecord = (id: string, updates: Partial<AuditRecord>) => {
  const records = getRecords();
  const index = records.findIndex(r => r.id === id);
  if (index !== -1) {
    records[index] = { ...records[index], ...updates };
    saveRecords(records);
  }
};

// Supervisors management
export interface Supervisor {
  id: string;
  name: string;
  level: 1 | 2;
}

export const getSupervisors = (): Supervisor[] => {
  const supervisors = localStorage.getItem(STORAGE_KEYS.SUPERVISORS);
  return supervisors ? JSON.parse(supervisors) : [
    { id: '1', name: 'Supervisor 1', level: 1 },
    { id: '2', name: 'Supervisor 2', level: 2 }
  ];
};

export const saveSupervisors = (supervisors: Supervisor[]) => {
  localStorage.setItem(STORAGE_KEYS.SUPERVISORS, JSON.stringify(supervisors));
};
