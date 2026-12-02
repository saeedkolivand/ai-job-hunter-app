import { useEffect, useRef } from 'react';

/**
 * Run `apply(company)` once per distinct `?company=` value on arrival (e.g. from
 * "Search jobs" on /companies). The ref guard keeps a re-render, or the user
 * editing the form afterwards, from re-applying it.
 */
export function useCompanyPrefill(company: string | undefined, apply: (company: string) => void) {
  const applied = useRef<string | null>(null);
  const applyRef = useRef(apply);
  applyRef.current = apply;
  useEffect(() => {
    if (!company || applied.current === company) return;
    applied.current = company;
    applyRef.current(company);
  }, [company]);
}
