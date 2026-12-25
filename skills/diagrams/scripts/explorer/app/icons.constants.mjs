const icon = (paths) => `<svg class="icon" viewBox="0 0 20 20" aria-hidden="true">${paths}</svg>`;

export const ICONS = {
  EYE: icon('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z"/><circle cx="10" cy="10" r="2.4"/>'),
  EYE_OFF: icon('<path d="M2 10s3-5.5 8-5.5S18 10 18 10s-3 5.5-8 5.5S2 10 2 10Z"/><path d="M4 17 16 3"/>'),
  COLLAPSE: icon('<path d="M4 4h12v12H4z"/><path d="M7 10h6"/>'),
  EXPAND: icon('<path d="M4 4h12v12H4z"/><path d="M7 10h6M10 7v6"/>'),
  INFO: icon('<circle cx="10" cy="10" r="7.5"/><path d="M10 9.2v4.6M10 6.2v.2"/>'),
  FOLDED: icon('<path d="m8 5 5 5-5 5"/>'),
  UNFOLDED: icon('<path d="m5 8 5 5 5-5"/>'),
};
