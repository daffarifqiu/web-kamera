export type PackageTierId =
  | 'trial_5'
  | 'pax_10'
  | 'pax_25'
  | 'pax_50'
  | 'pax_100'
  | 'pax_150'
  | 'pax_200'
  | 'unlimited';

export interface PackageTier {
  id: PackageTierId;
  name: string;
  maxGuests: number;
  guestLabel: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  shotsPerGuest: number;
}

export const KUMA_PACKAGES: PackageTier[] = [
  { id: 'trial_5', name: 'Gratis (Trial)', maxGuests: 5, guestLabel: '5 Tamu', price: 0, shotsPerGuest: 24 },
  { id: 'pax_10', name: '10 Tamu', maxGuests: 10, guestLabel: '10 Tamu', price: 69000, shotsPerGuest: 24 },
  { id: 'pax_25', name: '25 Tamu', maxGuests: 25, guestLabel: '25 Tamu', price: 99000, shotsPerGuest: 24 },
  { id: 'pax_50', name: '50 Tamu', maxGuests: 50, guestLabel: '50 Tamu', price: 199000, originalPrice: 299000, discountBadge: 'Hemat 33%', shotsPerGuest: 24 },
  { id: 'pax_100', name: '100 Tamu', maxGuests: 100, guestLabel: '100 Tamu', price: 299000, originalPrice: 499000, discountBadge: 'Hemat 40%', shotsPerGuest: 24 },
  { id: 'pax_150', name: '150 Tamu', maxGuests: 150, guestLabel: '150 Tamu', price: 399000, originalPrice: 699000, discountBadge: 'Hemat 43%', shotsPerGuest: 24 },
  { id: 'pax_200', name: '200 Tamu', maxGuests: 200, guestLabel: '200 Tamu', price: 499000, originalPrice: 899000, discountBadge: 'Hemat 45%', shotsPerGuest: 24 },
  { id: 'unlimited', name: 'Unlimited Tamu', maxGuests: 999999, guestLabel: 'Unlimited', price: 999000, originalPrice: 1699000, discountBadge: 'Hemat 41%', shotsPerGuest: 24 },
];

export function getPackageById(id: string): PackageTier {
  return KUMA_PACKAGES.find((p) => p.id === id) || KUMA_PACKAGES[0];
}

export function calculateUpgradeDifference(paidAmount: number, targetTierId: PackageTierId) {
  const targetPackage = getPackageById(targetTierId);
  const safePaid = Math.max(0, Number(paidAmount) || 0);
  const amountToPay = Math.max(0, targetPackage.price - safePaid);
  return { targetPackage, alreadyPaid: safePaid, amountToPay };
}