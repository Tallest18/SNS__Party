/** Partner and booking enquiries: labels for the form and the inbox. */
import type { EnquiryKind, EnquiryStatus } from '@/types/api';

export const ENQUIRY_KINDS: EnquiryKind[] = ['BRAND_PARTNERSHIP', 'SPONSORSHIP', 'PRIVATE_EVENT', 'OTHER'];

export const ENQUIRY_KIND_LABEL: Record<EnquiryKind, string> = {
  BRAND_PARTNERSHIP: 'Brand partnership',
  SPONSORSHIP: 'Sponsorship',
  PRIVATE_EVENT: 'Book SNS for a private party',
  OTHER: 'Something else',
};

export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  NEW: 'New',
  IN_PROGRESS: 'In progress',
  CLOSED: 'Closed',
};
