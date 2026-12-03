export function detectIsAdminApp(): boolean {
  if (import.meta.env.VITE_APP_MODE === 'admin') {
    return true;
  }
  if (typeof window === 'undefined') {
    return false;
  }
  const path = window.location.pathname.toLowerCase();
  const search = new URLSearchParams(window.location.search);
  const hash = window.location.hash.toLowerCase();
  return (
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path.endsWith('/admin.html') ||
    search.get('app') === 'admin' ||
    hash === '#admin' ||
    hash.startsWith('#/admin')
  );
}

export function openInvestorApp(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  url.pathname = '/';
  url.searchParams.delete('app');
  url.hash = '';
  window.location.assign(url.toString());
}
