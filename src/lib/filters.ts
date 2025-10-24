import { AuditRecord } from './storage';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';

export interface FilterOptions {
  dateRange?: { start: Date; end: Date } | 'today' | 'week' | 'month' | 'all';
  status?: AuditRecord['status'] | 'all';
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
  records: AuditRecord[],
  dateRange: FilterOptions['dateRange']
): AuditRecord[] => {
  const resolvedRange = resolveDateRange(dateRange);
  if (!resolvedRange) return records;

  return records.filter(record => {
    const recordDate = new Date(record.createdAt);
    return isWithinInterval(recordDate, { start: resolvedRange.start, end: resolvedRange.end });
  });
};

// Filter records by status
export const filterByStatus = (
  records: AuditRecord[],
  status: FilterOptions['status']
): AuditRecord[] => {
  if (!status || status === 'all') return records;
  return records.filter(record => record.status === status);
};

// Search records across multiple fields
export const searchRecords = (
  records: AuditRecord[],
  query: string
): AuditRecord[] => {
  if (!query || !query.trim()) return records;

  const searchTerm = query.toLowerCase().trim();
  
  return records.filter(record => {
    return (
      record.caseName.toLowerCase().includes(searchTerm) ||
      record.panNumber.toLowerCase().includes(searchTerm) ||
      record.caseNo.toLowerCase().includes(searchTerm) ||
      record.assessmentYear.toLowerCase().includes(searchTerm) ||
      record.createdBy.toLowerCase().includes(searchTerm)
    );
  });
};

// Apply all filters at once
export const applyAllFilters = (
  records: AuditRecord[],
  filters: FilterOptions
): AuditRecord[] => {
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
