import { createBrowserRouter } from 'react-router'
import { AccountForm } from '@/features/accounts/AccountForm'
import { AccountsPage } from '@/features/accounts/AccountsPage'
import { BudgetsPage } from '@/features/budgets/BudgetsPage'
import { CapturePage, ShareTargetPage } from '@/features/capture/CapturePage'
import { PhotoPage } from '@/features/screenshot/PhotoPage'
import { ScreenshotPage } from '@/features/screenshot/ScreenshotPage'
import { VoicePage } from '@/features/voice/VoicePage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { HomePage } from '@/features/home/HomePage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { ImportMyMoneyPage } from '@/features/import/ImportMyMoneyPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { AccountDetailPage } from '@/features/accounts/AccountDetailPage'
import { BudgetDetailPage } from '@/features/budgets/BudgetDetailPage'
import { TransactionEditor } from '@/features/transactions/TransactionEditor'
import { TransactionsPage } from '@/features/transactions/TransactionsPage'
import { Layout } from './Layout'

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'transactions', element: <TransactionsPage /> },
      { path: 'transactions/:id', element: <TransactionEditor /> },
      { path: 'new', element: <TransactionEditor /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'accounts', element: <AccountsPage /> },
      { path: 'accounts/new', element: <AccountForm /> },
      { path: 'accounts/:id', element: <AccountDetailPage /> },
      { path: 'accounts/:id/edit', element: <AccountForm /> },
      { path: 'budgets', element: <BudgetsPage /> },
      { path: 'budgets/:id', element: <BudgetDetailPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'capture', element: <CapturePage /> },
      { path: 'capture/share', element: <ShareTargetPage /> },
      { path: 'voice', element: <VoicePage /> },
      { path: 'photo', element: <PhotoPage /> },
      { path: 'screenshot', element: <ScreenshotPage /> },
      { path: 'screenshot/:id', element: <ScreenshotPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/import', element: <ImportMyMoneyPage /> },
    ],
  },
])
