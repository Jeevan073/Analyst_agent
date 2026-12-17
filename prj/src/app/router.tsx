import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { SkeletonCard } from '@/components/common/states';

const OverviewPage = lazy(() => import('@/features/overview/OverviewPage'));
const DatasetsPage = lazy(() => import('@/features/datasets/DatasetsPage'));
const DatasetDetailPage = lazy(() => import('@/features/datasets/DatasetDetailPage'));
const AnalystPage = lazy(() => import('@/features/ai-analyst/AnalystPage'));
const DashboardsPage = lazy(() => import('@/features/dashboard/DashboardsPage'));
const DashboardEditorPage = lazy(() => import('@/features/dashboard/DashboardEditorPage'));
const ReportsPage = lazy(() => import('@/features/reports/ReportsPage'));
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'));

function PageFallback() {
  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
      <SkeletonCard />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}

function Page({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageFallback />}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <Page><OverviewPage /></Page> },
      { path: '/datasets', element: <Page><DatasetsPage /></Page> },
      { path: '/datasets/:datasetId', element: <Page><DatasetDetailPage /></Page> },
      { path: '/analyst', element: <Page><AnalystPage /></Page> },
      { path: '/dashboards', element: <Page><DashboardsPage /></Page> },
      { path: '/dashboards/:dashboardId', element: <Page><DashboardEditorPage /></Page> },
      { path: '/reports', element: <Page><ReportsPage /></Page> },
      { path: '/settings', element: <Page><SettingsPage /></Page> },
    ],
  },
]);
