// Store chain metadata for UI (comparison list icons, filter chips). Keys
// match `stores.slug` in the DB — this is *display* metadata only; the
// authoritative list of which chains exist lives in the DB (stores table)
// so a new chain can be added by an admin without an app release.
export const STORE_CHAIN_META: Record<string, { shortName: string; color: string }> = {
  'sm-supermarket': { shortName: 'SM', color: '#00529B' },
  puregold: { shortName: 'Puregold', color: '#F58220' },
  'robinsons-supermarket': { shortName: 'Robinsons', color: '#E2001A' },
  dali: { shortName: 'DALI', color: '#16A34A' },
  savemore: { shortName: 'Savemore', color: '#009444' },
  waltermart: { shortName: 'WalterMart', color: '#ED1C24' },
  landers: { shortName: 'Landers', color: '#003DA5' },
  's-and-r': { shortName: 'S&R', color: '#CC092F' },
  'sari-sari-store': { shortName: 'Sari-Sari', color: '#8A968A' },
  other: { shortName: 'Other', color: '#657065' },
};

export const DEFAULT_NEARBY_RADIUS_METERS = 5_000;
export const MAX_NEARBY_RADIUS_METERS = 20_000;

export const PRICE_HISTORY_WINDOW_DAYS = 30;

export const SUPPORTED_BARCODE_TYPES = ['ean13', 'ean8', 'upc_a', 'upc_e'] as const;
