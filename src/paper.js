// Which paper the drawing is on: '' (black line), 'vellum' or 'blueprint'.
// The choice is kept in this browser only.
export const paper = () => document.documentElement.dataset.paper || '';

export function setPaper(name) {
  if (name) document.documentElement.dataset.paper = name;
  else delete document.documentElement.dataset.paper;
  try {
    if (name) localStorage.setItem('jd-paper', name);
    else localStorage.removeItem('jd-paper');
  } catch { /* storage is blocked: the choice lasts for this page */ }
  dispatchEvent(new Event('paperchange'));
}
