import { createFileRoute } from '@tanstack/react-router';

import { CompanyPage } from '@/features/nearby-companies/components/company/CompanyPage';

// `companies_` escapes the `/companies` layout nesting: the list route stays a leaf.
export const Route = createFileRoute('/companies_/$companyId')({
  component: function CompanyRoute() {
    const { companyId } = Route.useParams();
    return <CompanyPage companyId={Number(companyId)} />;
  },
});
