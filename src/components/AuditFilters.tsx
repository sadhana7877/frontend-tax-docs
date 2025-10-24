import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { FilterOptions } from '@/lib/filters';
import { Search, X, Calendar as CalendarIcon } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface AuditFiltersProps {
  onFilterChange: (filters: FilterOptions) => void;
  availableStatuses: { value: string; label: string }[];
  defaultFilters?: FilterOptions;
  showFilters?: boolean;
}

export const AuditFilters = ({
  onFilterChange,
  availableStatuses,
  defaultFilters = { dateRange: 'month', status: 'all', searchQuery: '' },
  showFilters = true
}: AuditFiltersProps) => {
  const [filters, setFilters] = useState<FilterOptions>(defaultFilters);
  const [customDateRange, setCustomDateRange] = useState<{ start?: Date; end?: Date }>({});

  const handleFilterChange = (key: keyof FilterOptions, value: any) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };

  const handleClearFilters = () => {
    const clearedFilters: FilterOptions = {
      dateRange: 'all',
      status: 'all',
      searchQuery: ''
    };
    setFilters(clearedFilters);
    setCustomDateRange({});
    onFilterChange(clearedFilters);
  };

  const handleCustomDateRangeSelect = () => {
    if (customDateRange.start && customDateRange.end) {
      handleFilterChange('dateRange', {
        start: customDateRange.start,
        end: customDateRange.end
      });
    }
  };

  const getActiveFilterCount = () => {
    let count = 0;
    if (filters.dateRange && filters.dateRange !== 'all') count++;
    if (filters.status && filters.status !== 'all') count++;
    if (filters.searchQuery && filters.searchQuery?.trim()) count++;
    return count;
  };

  const activeCount = getActiveFilterCount();
  const isDateRangeActive = filters.dateRange && filters.dateRange !== 'all';
  const isDateRangeString = typeof filters.dateRange === 'string' && filters.dateRange !== 'all';

  if (!showFilters) return null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-4 items-end">
        {/* Search */}
        <div className="flex-1 min-w-[200px]">
          <label className="text-sm font-medium mb-1.5 block">Search</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by case name, PAN, case no..."
              value={filters.searchQuery || ''}
              onChange={(e) => handleFilterChange('searchQuery', e.target.value)}
              className="pl-10"
            />
          </div>
        </div>

        {/* Date Range */}
        <div className="min-w-[180px]">
          <label className="text-sm font-medium mb-1.5 block">Date Range</label>
          <Select
            value={typeof filters.dateRange === 'string' ? filters.dateRange : 'custom'}
            onValueChange={(value) => {
              if (value === 'custom') {
                return;
              }
              handleFilterChange('dateRange', value);
              setCustomDateRange({});
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select date range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Custom Date Range Picker */}
        {typeof filters.dateRange === 'object' && (
          <div className="min-w-[200px]">
            <label className="text-sm font-medium mb-1.5 block">Custom Range</label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-start text-left font-normal">
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {customDateRange.start && customDateRange.end ? (
                    `${format(customDateRange.start, 'PP')} - ${format(customDateRange.end, 'PP')}`
                  ) : filters.dateRange && typeof filters.dateRange === 'object' ? (
                    `${format(filters.dateRange.start, 'PP')} - ${format(filters.dateRange.end, 'PP')}`
                  ) : (
                    'Pick dates'
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <div className="p-3">
                  <div className="space-y-2">
                    <div>
                      <label className="text-sm font-medium">Start Date</label>
                      <Calendar
                        mode="single"
                        selected={customDateRange.start}
                        onSelect={(date) => setCustomDateRange({ ...customDateRange, start: date })}
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">End Date</label>
                      <Calendar
                        mode="single"
                        selected={customDateRange.end}
                        onSelect={(date) => setCustomDateRange({ ...customDateRange, end: date })}
                        disabled={(date) => customDateRange.start ? date < customDateRange.start : false}
                        className={cn("p-3 pointer-events-auto")}
                      />
                    </div>
                    <Button 
                      onClick={handleCustomDateRangeSelect}
                      disabled={!customDateRange.start || !customDateRange.end}
                      className="w-full"
                      size="sm"
                    >
                      Apply Range
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>
        )}

        {/* Status */}
        <div className="min-w-[180px]">
          <label className="text-sm font-medium mb-1.5 block">Status</label>
          <Select
            value={filters.status || 'all'}
            onValueChange={(value) => handleFilterChange('status', value)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select status" />
            </SelectTrigger>
            <SelectContent>
              {availableStatuses.map((status) => (
                <SelectItem key={status.value} value={status.value}>
                  {status.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Clear Filters */}
        {activeCount > 0 && (
          <Button variant="outline" onClick={handleClearFilters} size="default">
            <X className="mr-2 h-4 w-4" />
            Clear ({activeCount})
          </Button>
        )}
      </div>

      {/* Active Filters Display */}
      {activeCount > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm text-muted-foreground">Active filters:</span>
          
          {isDateRangeActive && (
            <Badge variant="secondary" className="gap-1">
              {isDateRangeString
                ? (filters.dateRange as string).charAt(0).toUpperCase() + (filters.dateRange as string).slice(1)
                : 'Custom Range'}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => handleFilterChange('dateRange', 'all')}
              />
            </Badge>
          )}
          
          {filters.status && filters.status !== 'all' && (
            <Badge variant="secondary" className="gap-1">
              {availableStatuses.find(s => s.value === filters.status)?.label || filters.status}
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => handleFilterChange('status', 'all')}
              />
            </Badge>
          )}
          
          {filters.searchQuery && filters.searchQuery.trim() && (
            <Badge variant="secondary" className="gap-1">
              Search: "{filters.searchQuery}"
              <X
                className="h-3 w-3 cursor-pointer"
                onClick={() => handleFilterChange('searchQuery', '')}
              />
            </Badge>
          )}
        </div>
      )}
    </div>
  );
};
