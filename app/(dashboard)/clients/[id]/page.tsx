'use client';

import { use } from 'react';
import { ClientDetailsView } from '@/components/clients/ClientDetailsView';

export default function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return <ClientDetailsView id={id} />;
}
