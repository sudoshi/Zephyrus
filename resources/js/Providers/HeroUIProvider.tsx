import React, { useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { usePage } from '@inertiajs/react';
import { HeroUIProvider } from '@heroui/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { ToastProvider } from '@/components/ui/Toast';
import { EddyDock } from '@/Components/Eddy/EddyDock';
import { clearAccountState } from '@/lib/accountState';
import { createQueryClient } from '@/lib/queryClient';
import type { PageProps } from '@/types';

interface ProvidersProps {
    children: ReactNode;
}

/** Remounts when the account changes, so late responses reach only the old cache. */
export function Providers({ children }: ProvidersProps) {
    const accountId = usePage<PageProps>().props.auth?.user?.id ?? null;

    return <AccountProviders key={accountId ?? 'guest'} accountId={accountId}>{children}</AccountProviders>;
}

function AccountProviders({ accountId, children }: ProvidersProps & { accountId: number | null }) {
    const [queryClient] = useState(createQueryClient);
    useLayoutEffect(() => (accountId === null ? undefined : clearAccountState), [accountId]);

    return (
        <QueryClientProvider client={queryClient}>
            <HeroUIProvider>
                <div className="min-h-screen bg-healthcare-background dark:bg-healthcare-background-dark">
                    {children}
                </div>
                <ToastProvider />
                <EddyDock />
            </HeroUIProvider>
            <ReactQueryDevtools initialIsOpen={false} />
        </QueryClientProvider>
    );
}
