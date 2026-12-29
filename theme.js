(() => {
  'use strict';

  const root = document.documentElement;
  const preferenceKey = 'cscaPreviewTheme';
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const colorScheme = document.querySelector('meta[name="color-scheme"]');

  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    themeColor.content = dark ? '#080909' : '#f5f6fa';
    colorScheme.content = root.dataset.theme;
    const toggle = document.getElementById('themeToggle');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(dark));
      toggle.firstElementChild.textContent = dark ? '☀' : '☾';
    }
  }

  let savedTheme;
  try { savedTheme = localStorage.getItem(preferenceKey); } catch { /* Storage is optional. */ }
  applyTheme(savedTheme);

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(root.dataset.theme);
    document.getElementById('themeToggle').addEventListener('click', () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      try { localStorage.setItem(preferenceKey, theme); } catch { /* Keep the current selection. */ }
      document.dispatchEvent(new Event('csca-theme-change'));
    });
  });
})();
