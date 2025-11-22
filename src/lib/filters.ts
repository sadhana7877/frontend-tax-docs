import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

// Real API Case type
export interface Case {
  case_number: string;
  case_name: string;
  pan_number: string;
  assessment_year: string;
  case_no: string;
  documents?: Document[];
  created_by: string;
  created_at: string;
  status: 'pending_with_officer' | 'with_s1' | 'with_s2' | 'completed';
  officer_notes?: string;
  officer_reviewed_at?: string;
  assigned_officer?: string;
  s1_comments?: string;
  s1_reviewed_at?: string;
  s2_comments?: string;
  s2_reviewed_at?: string;
  unit_id: number;
}

interface Document {
  id: string;
  name: string;
  file_path: string;
  mime_type: string;
}

export interface FilterOptions {
  dateRange?: { start: Date; end: Date } | 'today' | 'week' | 'month' | 'all';
  status?: Case['status'] | 'all';
  searchQuery?: string;
}

// Date range presets
export const getDateRangePresets = () => {
  const now = new Date();
  return {
    today: { start: startOfDay(now), end: endOfDay(now) },
    week: { start: startOfWeek(now), end: endOfWeek(now) },
    month: { start: startOfMonth(now), end: endOfMonth(now) }
  };
};

// Convert string date range to actual dates
export const resolveDateRange = (dateRange: FilterOptions['dateRange']): { start: Date; end: Date } | null => {
  if (!dateRange || dateRange === 'all') return null;
  
  if (typeof dateRange === 'string') {
    const presets = getDateRangePresets();
    return presets[dateRange as keyof typeof presets];
  }
  
  return dateRange;
};

// Filter records by date range
export const filterByDateRange = (
  records: Case[],
  dateRange: FilterOptions['dateRange']
): Case[] => {
  const resolvedRange = resolveDateRange(dateRange);
  if (!resolvedRange) return records;

  return records.filter(record => {
    const recordDate = new Date(record.created_at);
    return isWithinInterval(recordDate, { start: resolvedRange.start, end: resolvedRange.end });
  });
};

// Filter records by status
export const filterByStatus = (
  records: Case[],
  status: FilterOptions['status']
): Case[] => {
  if (!status || status === 'all') return records;
  return records.filter(record => record.status === status);
};

// Search records across multiple fields
export const searchRecords = (
  records: Case[],
  query: string
): Case[] => {
  if (!query || !query.trim()) return records;

  const searchTerm = query.toLowerCase().trim();
  
  return records.filter(record => {
    return (
      record.case_name.toLowerCase().includes(searchTerm) ||
      record.pan_number.toLowerCase().includes(searchTerm) ||
      record.case_no.toLowerCase().includes(searchTerm) ||
      record.assessment_year.toLowerCase().includes(searchTerm) ||
      record.created_by.toLowerCase().includes(searchTerm)
    );
  });
};

// Apply all filters at once
export const applyAllFilters = (
  records: Case[],
  filters: FilterOptions
): Case[] => {
  let filtered = [...records];
  
  // Apply date range filter
  filtered = filterByDateRange(filtered, filters.dateRange);
  
  // Apply status filter
  filtered = filterByStatus(filtered, filters.status);
  
  // Apply search filter
  filtered = searchRecords(filtered, filters.searchQuery || '');
  
  return filtered;
};

// Get count of active filters
export const getActiveFilterCount = (filters: FilterOptions): number => {
  let count = 0;
  
  if (filters.dateRange && filters.dateRange !== 'all') count++;
  if (filters.status && filters.status !== 'all') count++;
  if (filters.searchQuery && filters.searchQuery.trim()) count++;
  
  return count;
};