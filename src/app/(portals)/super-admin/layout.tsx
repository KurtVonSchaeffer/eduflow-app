import React from 'react';
import { requireRole } from '@/lib/auth';

export default async function SuperAdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireRole('super_admin');
  return <>{children}</>;
}
