import { createFileRoute } from '@tanstack/react-router';

import { JobsPage } from '@/features/jobs/components/JobsPage';

export const Route = createFileRoute('/jobs')({
  // `?company=<name>` (from "Search jobs" on /companies) pre-fills the scrape form.
  // Optional so a plain navigation to /jobs needs no search params.
  validateSearch: (s: Record<string, unknown>): { company?: string } => {
    const company = typeof s.company === 'string' ? s.company.trim() : '';
    return company ? { company } : {};
  },
  component: JobsRoute,
});

function JobsRoute() {
  const { company } = Route.useSearch();
  return <JobsPage initialCompany={company} />;
}
