
const THEME_KEY = 'virtual-iot-lab-theme';

function updateThemeButton(button, theme) {
  const isDark = theme === 'dark';

  button.innerHTML = isDark
    ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2">
         <circle cx="12" cy="12" r="4"/>
         <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42
           m11.3 11.3 1.42 1.42M2 12h2m16 0h2
           M4.93 19.07l1.42-1.42m11.3-11.3
           1.42-1.42"/>
       </svg>`
    : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"
         stroke="currentColor" stroke-width="2">
         <path d="M20.9 13A9 9 0 0 1 11 3.1
           9 9 0 1 0 20.9 13z"/>
       </svg>`;

  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  button.title = label;
  button.setAttribute('aria-label', label);
}

export function setupTheme() {
  const button = document.querySelector('#btn-theme-toggle');

  if (!button) return;

  const savedTheme = localStorage.getItem(THEME_KEY);
  let currentTheme = savedTheme === 'dark' ? 'dark' : 'light';

  function applyTheme(theme) {
    currentTheme = theme;

    document.documentElement.dataset.theme = theme;
    localStorage.setItem(THEME_KEY, theme);

    updateThemeButton(button, theme);
  }

  button.addEventListener('click', () => {
    applyTheme(currentTheme === 'light' ? 'dark' : 'light');
  });

  applyTheme(currentTheme);
}
