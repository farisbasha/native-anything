'use client';
// The elements of FinancesApp's route table (src/components/FinancesApp.tsx at the pinned commit), one component per route, so
// that each App Router page under app/ renders the element its <Route> rendered. The wrappers are kept exactly: error boundaries
// reset on the address, sidebar-menu routes, and the narrow and wide alternates.
import type { ReactNode } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

import { ProtectedRoute } from '#auth/ProtectedRoute';
import { Permissions } from '#auth/types';

import { UserAccessPage } from '../src/components/admin/UserAccess/UserAccessPage';
import { UserDirectoryPage } from '../src/components/admin/UserDirectory/UserDirectoryPage';
import { EnableBankingCallback } from '../src/components/EnableBankingCallback';
import { FeatureErrorFallback } from '../src/components/FeatureErrorFallback';
import { NarrowNotSupported, WideNotSupported } from '../src/components/FinancesApp';
import { MobileBankSyncAccountEditPage } from '../src/components/mobile/banksync/MobileBankSyncAccountEditPage';
import { TransactionEdit } from '../src/components/mobile/transactions/TransactionEdit';
import { NotificationsPage } from '../src/components/news/NotificationsPage';
import { Reports } from '../src/components/reports';
import { NarrowAlternate, WideComponent } from '../src/components/responsive';
import { useMultiuserEnabled } from '../src/components/ServerContext';
import {
  AdvancedSettings,
  ExperimentalSettings,
  GeneralSettings,
  Settings,
  SettingsIndex,
} from '../src/components/settings';
import { SidebarMenuRoute } from '../src/components/sidebar/SidebarMenuRoute';
import type { SettingsSectionId } from '../src/components/sidebar/sidebarMenu';
import { StartPageRedirect } from '../src/components/StartPageRedirect';

import { RouteScope, useLocation } from './react-router';

function Feature({ children }: { children: ReactNode }) {
  const location = useLocation();
  return (
    <ErrorBoundary FallbackComponent={FeatureErrorFallback} resetKeys={[location.pathname]}>
      {children}
    </ErrorBoundary>
  );
}

function MenuRoute({ id, name, inSettings = false }: { id: SettingsSectionId; name: Parameters<typeof NarrowAlternate>[0]['name']; inSettings?: boolean }) {
  return (
    <SidebarMenuRoute id={id} isInSettings={inSettings}>
      <Feature>
        <NarrowAlternate name={name} />
      </Feature>
    </SidebarMenuRoute>
  );
}

// "/" and every address no route claims ("/*")
export const StartRoute = () => <StartPageRedirect />;

// "/reports/*": the reports keep their own descendant <Routes>, below "/reports"
export function ReportsRoute({ rest }: { rest?: string }) {
  return (
    <RouteScope base="/reports" params={{ '*': rest ?? '' }}>
      <Reports />
    </RouteScope>
  );
}

export const BudgetRoute = () => (
  <Feature>
    <NarrowAlternate name="Budget" />
  </Feature>
);
export const SchedulesRoute = () => <MenuRoute id="schedules" name="Schedules" />;
export const ScheduleEditRoute = () => (
  <Feature>
    <WideNotSupported>
      <NarrowAlternate name="ScheduleEdit" />
    </WideNotSupported>
  </Feature>
);
export const PayeeEditRoute = () => (
  <Feature>
    <WideNotSupported redirectTo="/settings/payees">
      <NarrowAlternate name="PayeeEdit" />
    </WideNotSupported>
  </Feature>
);
export const RuleEditRoute = () => (
  <Feature>
    <WideNotSupported redirectTo="/settings/rules">
      <NarrowAlternate name="RuleEdit" />
    </WideNotSupported>
  </Feature>
);
export const BankSyncAccountEditRoute = () => (
  <Feature>
    <WideNotSupported redirectTo="/settings/bank-sync">
      <MobileBankSyncAccountEditPage />
    </WideNotSupported>
  </Feature>
);
export const PayeesRoute = () => <MenuRoute id="payees" name="Payees" />;
export const TagEditRoute = () => (
  <Feature>
    <WideNotSupported redirectTo="/settings/tags">
      <NarrowAlternate name="TagEdit" />
    </WideNotSupported>
  </Feature>
);
export const TagsRoute = () => <MenuRoute id="tags" name="Tags" />;
export const RulesRoute = () => <MenuRoute id="rules" name="Rules" />;
export const BankSyncRoute = () => <MenuRoute id="bank-sync" name="BankSync" />;
export const NotificationsRoute = () => <NotificationsPage />;

// "/settings" is a layout route: its element renders the matched child through <Outlet>
export function SettingsLayoutRoute({ children }: { children: ReactNode }) {
  return (
    <RouteScope base="/settings" outlet={children}>
      <Settings />
    </RouteScope>
  );
}
export const SettingsIndexRoute = () => <SettingsIndex />;
export const GeneralSettingsRoute = () => <GeneralSettings />;
export const SettingsSchedulesRoute = () => <MenuRoute id="schedules" name="Schedules" inSettings />;
export const SettingsPayeesRoute = () => <MenuRoute id="payees" name="Payees" inSettings />;
export const SettingsTagsRoute = () => <MenuRoute id="tags" name="Tags" inSettings />;
export const SettingsRulesRoute = () => <MenuRoute id="rules" name="Rules" inSettings />;
export const SettingsBankSyncRoute = () => <MenuRoute id="bank-sync" name="BankSync" inSettings />;
export const AdvancedSettingsRoute = () => <AdvancedSettings />;
export const ExperimentalSettingsRoute = () => <ExperimentalSettings />;

export const GoCardlessLinkRoute = () => (
  <NarrowNotSupported>
    <WideComponent name="GoCardlessLink" />
  </NarrowNotSupported>
);
export const EnableBankingCallbackRoute = () => <EnableBankingCallback />;
export const AccountsRoute = () => (
  <Feature>
    <NarrowAlternate name="Accounts" />
  </Feature>
);
export const AccountRoute = () => (
  <Feature>
    <NarrowAlternate name="Account" />
  </Feature>
);
export const TransactionEditRoute = () => (
  <Feature>
    <WideNotSupported>
      <TransactionEdit />
    </WideNotSupported>
  </Feature>
);
export const CategoryRoute = () => (
  <Feature>
    <NarrowAlternate name="Category" />
  </Feature>
);

// the two admin routes exist only with multi-user enabled; otherwise their address falls to "/*"
export function UserDirectoryRoute() {
  const multiuserEnabled = useMultiuserEnabled();
  return multiuserEnabled ? (
    <ProtectedRoute permission={Permissions.ADMINISTRATOR} element={<UserDirectoryPage />} />
  ) : (
    <StartPageRedirect />
  );
}
export function UserAccessRoute() {
  const multiuserEnabled = useMultiuserEnabled();
  return multiuserEnabled ? (
    <ProtectedRoute permission={Permissions.ADMINISTRATOR} validateOwner element={<UserAccessPage />} />
  ) : (
    <StartPageRedirect />
  );
}
