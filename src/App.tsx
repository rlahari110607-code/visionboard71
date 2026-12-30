import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'framer-motion';
import { AppProvider } from './contexts/AppContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { BoardsPage } from './pages/BoardsPage.tsx';
import { TemplatesPage } from './pages/TemplatesPage.tsx';
import { StudioPage } from './pages/StudioPage.tsx';
import { SharedBoardPage } from './pages/SharedBoardPage.tsx';
import { GoalsPage } from './pages/GoalsPage.tsx';
import { CalendarPage } from './pages/CalendarPage.tsx';
import { RemindersPage } from './pages/RemindersPage.tsx';
import { AnalyticsPage } from './pages/AnalyticsPage.tsx';
import { MotivationPage } from './pages/MotivationPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false },
  },
});

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <AppProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/auth" element={<Navigate to="/dashboard" replace />} />
                <Route path="/shared/:boardId" element={<SharedBoardPage />} />
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/boards" element={<BoardsPage />} />
                <Route path="/templates" element={<TemplatesPage />} />
                <Route path="/studio/:boardId" element={<StudioPage />} />
                <Route path="/goals" element={<GoalsPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/reminders" element={<RemindersPage />} />
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route path="/motivation" element={<MotivationPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AppProvider>
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
