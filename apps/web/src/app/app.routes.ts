import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { BandLayoutPage } from './layouts/band-layout.page';

export const routes: Routes = [
  { path: 'widget/production/:bandId', canActivate: [authGuard], data: { embed: true }, loadComponent: () => import('./features/production/pages/production.page').then(m => m.ProductionPage) },
  { path: 'widget/production', canActivate: [authGuard], data: { embed: true }, loadComponent: () => import('./features/production/pages/production.page').then(m => m.ProductionPage) },
  {
    path: 'accedi',
    loadComponent: () => import('./features/auth/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'registrati',
    loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'verifica-codice',
    loadComponent: () => import('./features/auth/verify-otp.page').then((m) => m.VerifyOtpPage),
  },
  {
    path: 'password-dimenticata',
    loadComponent: () => import('./features/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
  },
  {
    path: 'reimposta-password',
    loadComponent: () => import('./features/auth/reset-password.page').then((m) => m.ResetPasswordPage),
  },
  {
    path: 'invito/:joinCode',
    loadComponent: () => import('./features/bands/pages/band-invitation.page').then((m) => m.BandInvitationPage),
  },
  {
    path: 'inizia',
    canActivate: [authGuard],
    loadComponent: () => import('./features/onboarding/onboarding.page').then((m) => m.OnboardingPage),
  },
  {
    path: 'band/nuova',
    canActivate: [authGuard],
    loadComponent: () => import('./features/bands/pages/band-create.page').then((m) => m.BandCreatePage),
  },
  {
    path: 'band',
    canActivate: [authGuard],
    loadComponent: () => import('./features/bands/pages/band-selection.page').then((m) => m.BandSelectionPage),
  },
  {
    path: 'auth/google/callback',
    loadComponent: () => import('./features/auth/google-callback.page').then((m) => m.GoogleCallbackPage),
  },
  {
    path: 'band/:bandId/inizia',
    canActivate: [authGuard],
    loadComponent: () => import('./features/guide/guide.page').then((m) => m.GuidePage),
  },
  {
    path: 'band/:bandId',
    canActivate: [authGuard],
    component: BandLayoutPage,
    children: [
      {
        path: 'panoramica',
        loadComponent: () =>
          import('./features/dashboard/pages/dashboard.page').then((m) => m.DashboardPage),
      },
      {
        path: 'repertorio',
        loadChildren: () =>
          import('./features/songs/songs.routes').then((m) => m.SONG_ROUTES),
      },
      {
        path: 'produzione',
        loadComponent: () => import('./features/production/pages/production.page').then(m => m.ProductionPage),
      },
      {
        path: 'prove',
        loadChildren: () =>
          import('./features/rehearsal-sessions/rehearsal-sessions.routes').then((m) => m.REHEARSAL_SESSION_ROUTES),
      },
      {
        path: 'concerti',
        loadChildren: () =>
          import('./features/gigs/gigs.routes').then((m) => m.GIG_ROUTES),
      },
      {
        path: 'impegni',
        loadChildren: () =>
          import('./features/commitments/commitments.routes').then((m) => m.COMMITMENT_ROUTES),
      },
      {
        path: 'luoghi',
        loadChildren: () =>
          import('./features/venues/venues.routes').then((m) => m.VENUE_ROUTES),
      },
      {
        path: 'locations',
        redirectTo: 'luoghi',
        pathMatch: 'full',
      },
      {
        path: 'venues',
        redirectTo: 'luoghi',
        pathMatch: 'full',
      },
      {
        path: 'scalette',
        loadChildren: () =>
          import('./features/setlists/setlists.routes').then((m) => m.SETLIST_ROUTES),
      },
      {
        path: 'locandine',
        loadChildren: () =>
          import('./features/poster-templates/poster-templates.routes').then((m) => m.POSTER_TEMPLATE_ROUTES),
      },
      {
        path: 'assistenza',
        loadComponent: () =>
          import('./features/support/pages/support.page').then((m) => m.SupportPage),
      },
      {
        path: 'impostazioni',
        children: [
          { path: '', pathMatch: 'full', loadComponent: () => import('./features/bands/pages/band-manage.page').then((m) => m.BandManagePage) },
          { path: 'notifiche', loadComponent: () => import('./features/bands/pages/band-notification-settings.page').then((m) => m.BandNotificationSettingsPage) },
          { path: 'abbonamento', loadComponent: () => import('./features/bands/pages/band-billing.page').then((m) => m.BandBillingPage) },
          { path: ':section', loadComponent: () => import('./features/bands/pages/band-manage.page').then((m) => m.BandManagePage) },
        ],
      },
      {
        path: 'band',
        redirectTo: 'impostazioni',
        pathMatch: 'full',
      },
      {
        path: '',
        redirectTo: 'inizia',
        pathMatch: 'full',
      },
    ],
  },
  { path: 'login', redirectTo: '/accedi', pathMatch: 'full' },
  { path: 'register', redirectTo: '/registrati', pathMatch: 'full' },
  { path: 'verify-otp', redirectTo: '/verifica-codice', pathMatch: 'full' },
  { path: 'forgot-password', redirectTo: '/password-dimenticata', pathMatch: 'full' },
  { path: 'reset-password', redirectTo: '/reimposta-password', pathMatch: 'full' },
  { path: 'invite/:joinCode', redirectTo: '/invito/:joinCode', pathMatch: 'full' },
  { path: 'bands/new', redirectTo: '/band/nuova', pathMatch: 'full' },
  { path: 'bands', redirectTo: '/band', pathMatch: 'full' },
  { path: 'autenticazione/google/ritorno', redirectTo: '/auth/google/callback', pathMatch: 'full' },
  { path: '', redirectTo: '/band', pathMatch: 'full' },
  { path: '**', redirectTo: '/band' },
];
