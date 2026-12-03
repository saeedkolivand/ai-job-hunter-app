import { createFileRoute } from '@tanstack/react-router';

import { CompanyNamePage } from '@/features/nearby-companies/components/company/CompanyNamePage';

// `/companies/name/<url-encoded name>`: a company known only by name (applications, jobs, referrals).
export const Route = createFileRoute('/companies_/name/$name')({
  component: function CompanyNameRoute() {
    const { name } = Route.useParams();
    return <CompanyNamePage key={name} name={name} />;
  },
});
