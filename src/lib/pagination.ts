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

// Paginate an array of items
export const paginate = <T>(
  items: T[],
  currentPage: number,
  pageSize: number
): PaginatedResult<T> => {
  const totalItems = items.length;
  const totalPages = Math.ceil(totalItems / pageSize);
  
  // Ensure current page is valid
  const validPage = Math.max(1, Math.min(currentPage, totalPages || 1));
  
  const startIndex = (validPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  
  const paginatedItems = items.slice(startIndex, endIndex);
  
  return {
    items: paginatedItems,
    totalItems,
    totalPages,
    currentPage: validPage,
    pageSize,
    hasNextPage: validPage < totalPages,
    hasPreviousPage: validPage > 1,
    startIndex: totalItems > 0 ? startIndex + 1 : 0,
    endIndex
  };
};

// Calculate total pages
export const calculateTotalPages = (totalItems: number, pageSize: number): number => {
  return Math.ceil(totalItems / pageSize);
};

// Get page numbers to display (with ellipsis logic)
export const getPageNumbers = (currentPage: number, totalPages: number, maxVisible: number = 5): (number | 'ellipsis')[] => {
  if (totalPages <= maxVisible) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  
  const pages: (number | 'ellipsis')[] = [];
  const halfVisible = Math.floor(maxVisible / 2);
  
  // Always show first page
  pages.push(1);
  
  let startPage = Math.max(2, currentPage - halfVisible);
  let endPage = Math.min(totalPages - 1, currentPage + halfVisible);
  
  // Adjust if at the beginning
  if (currentPage <= halfVisible + 1) {
    endPage = Math.min(totalPages - 1, maxVisible - 1);
  }
  
  // Adjust if at the end
  if (currentPage >= totalPages - halfVisible) {
    startPage = Math.max(2, totalPages - maxVisible + 2);
  }
  
  // Add ellipsis after first page if needed
  if (startPage > 2) {
    pages.push('ellipsis');
  }
  
  // Add middle pages
  for (let i = startPage; i <= endPage; i++) {
    pages.push(i);
  }
  
  // Add ellipsis before last page if needed
  if (endPage < totalPages - 1) {
    pages.push('ellipsis');
  }
  
  // Always show last page
  if (totalPages > 1) {
    pages.push(totalPages);
  }
  
  return pages;
};
