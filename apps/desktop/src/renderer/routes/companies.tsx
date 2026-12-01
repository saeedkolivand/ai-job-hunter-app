import { createFileRoute } from '@tanstack/react-router';

import { CompaniesPage } from '@/features/nearby-companies/components/CompaniesPage';

export const Route = createFileRoute('/companies')({ component: CompaniesPage });
