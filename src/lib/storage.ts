// Simulated data storage using localStorage

export type UserRole = 'officer' | 'supervisor1' | 'supervisor2';

export interface PaginationOptions {
  currentPage: number;
  pageSize: number;
}

export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startIndex: number;
  endIndex: number;
}

export interface FilterOptions {
  dateRange?: { start: Date; end: Date } | 'today' | 'week' | 'month' | 'all';
  status?: AuditRecord['status'] | 'all';
  searchQuery?: string;
}

export interface DocumentAttachment {
  data: string; // base64 encoded file data
  name: string; // original file name
  type: string; // file MIME type
}

export interface AuditRecord {
  id: string;
  caseName: string;
  panNumber: string;
  assessmentYear: string;
  caseNo: string;
  documentUrl: string;
  documentData?: string; // base64 encoded file data (legacy - for backwards compatibility)
  documentName?: string; // original file name (legacy)
  documentType?: string; // file MIME type (legacy)
  documents?: DocumentAttachment[]; // multiple documents support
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
  unit: number; // Unit number (1, 2, 3, or 4)
}

export interface User {
  name: string;
  role: UserRole;
  unit: number; // Unit number (1, 2, 3, or 4)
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

// Unit passwords (each unit has its own password)
const UNIT_PASSWORDS: Record<number, string> = {
  1: 'unit1pass',
  2: 'unit2pass',
  3: 'unit3pass',
  4: 'unit4pass'
};

export const validateUnitPassword = (unit: number, password: string): boolean => {
  return UNIT_PASSWORDS[unit] === password;
};

// Clear all data
export const clearAllData = () => {
  localStorage.removeItem(STORAGE_KEYS.RECORDS);
  localStorage.removeItem(STORAGE_KEYS.SUPERVISORS);
};
