const current = (location.pathname.split('/').pop() || 'dashboard').replace(/\.html$/, '');
const navItems = [
  ['dashboard', 'Overview'],
  ['detect', 'Detect'],
  ['model-performance', 'Model Performance'],
  ['user-management', 'Account']
];
const sidebar = document.getElementById('sidebar');
if (sidebar) {
  sidebar.innerHTML = `<div class="brand">DeskVision</div>
    <nav class="nav">${navItems.map(([page, label]) =>
      `<a href="${page}.html" class="${current === page ? 'active' : ''}"${current === page ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    <div class="side-foot"><button type="button" id="logoutBtn">Log out</button></div>`;

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    const { supabase } = await import('../supabase.js');
    await supabase.auth.signOut();
    location.href = 'index.html';
  });
}
