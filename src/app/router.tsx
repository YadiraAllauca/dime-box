import { createBrowserRouter, Navigate } from 'react-router'
import { AccountForm } from '@/features/accounts/AccountForm'
import { AccountsPage } from '@/features/accounts/AccountsPage'
import { BudgetsPage } from '@/features/budgets/BudgetsPage'
import { CapturePage, ShareTargetPage } from '@/features/capture/CapturePage'
import { EmailCapturePage } from '@/features/capture/EmailCapturePage'
import { PhotoPage } from '@/features/screenshot/PhotoPage'
import { ScreenshotPage } from '@/features/screenshot/ScreenshotPage'
import { CategoriesPage } from '@/features/categories/CategoriesPage'
import { HomePage } from '@/features/home/HomePage'
import { LoanDetailPage } from '@/features/loans/LoanDetailPage'
import { LoansPage } from '@/features/loans/LoansPage'
import { RecurringPage } from '@/features/recurring/RecurringPage'
import { ReportsPage } from '@/features/reports/ReportsPage'
import { ImportCsvPage } from '@/features/import/ImportCsvPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { SortPage } from '@/features/sort/SortPage'
import { AccountDetailPage } from '@/features/accounts/AccountDetailPage'
import { BudgetDetailPage } from '@/features/budgets/BudgetDetailPage'
import { TempBudgetDetailPage } from '@/features/budgets/TempBudgetDetailPage'
import { DebtDetailPage } from '@/features/debts/DebtDetailPage'
import { DebtsPage } from '@/features/debts/DebtsPage'
import { PlanPage } from '@/features/goals/PlanPage'
import { TransactionEditor } from '@/features/transactions/TransactionEditor'
import { Layout } from './Layout'

export const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'transactions', element: <Navigate to="/" replace /> },
      { path: 'transactions/:id', element: <TransactionEditor /> },
      { path: 'new', element: <TransactionEditor /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'accounts', element: <AccountsPage /> },
      { path: 'accounts/new', element: <AccountForm /> },
      { path: 'accounts/:id', element: <AccountDetailPage /> },
      { path: 'accounts/:id/edit', element: <AccountForm /> },
      { path: 'budgets', element: <BudgetsPage /> },
      { path: 'budgets/:id', element: <BudgetDetailPage /> },
      { path: 'budgets/temp/:id', element: <TempBudgetDetailPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'sort', element: <SortPage /> },
      { path: 'capture', element: <CapturePage /> },
      { path: 'capture/share', element: <ShareTargetPage /> },
      // App shortcut: Layout opens the voice orb over Home when the app starts here.
      { path: 'voice', element: <Navigate to="/" replace /> },
      { path: 'photo', element: <PhotoPage /> },
      { path: 'screenshot', element: <ScreenshotPage /> },
      { path: 'screenshot/:id', element: <ScreenshotPage /> },
      { path: 'recurring', element: <RecurringPage /> },
      { path: 'loans', element: <LoansPage /> },
      { path: 'debts', element: <DebtsPage /> },
      { path: 'debts/:id', element: <DebtDetailPage /> },
      { path: 'plan', element: <PlanPage /> },
      { path: 'loans/:id', element: <LoanDetailPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: 'settings/email', element: <EmailCapturePage /> },
      { path: 'settings/import', element: <ImportCsvPage /> },
    ],
  },
])
