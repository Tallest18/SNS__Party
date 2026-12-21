'use client';

/** The loyalty programme on admin screens (rules, tiers, member counts), shared between them. */
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const LOYALTY_KEY = ['admin', 'loyalty'];

export function useLoyaltyProgramme() {
  return useQuery({ queryKey: LOYALTY_KEY, queryFn: api.admin.loyalty.get, staleTime: 60_000 });
}
