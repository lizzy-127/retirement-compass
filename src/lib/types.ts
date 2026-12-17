export interface Allocation {
  localEquity: number; offshoreEquity: number; offshoreBonds: number; localBonds: number;
  listedProperty: number; cash: number; alternatives: number;
}
export interface LivingAnnuityParams {
  capitalZar: number; drawdownRate: number; nominalReturn: number; inflation: number; eacFees: number; horizon: number;
}
export interface FixedTermParams {
  principalZar: number; termYears: number; guaranteedRate: number; capitalFloor: number;
}
export interface Client {
  id: string; name: string; age: number; idNumber: string; productType: string;
  aumZar: number; raValueZar: number; offshoreUsdValue: number; reg28Applicable: boolean;
  allocation: Allocation; livingAnnuity: LivingAnnuityParams; fixedTerm: FixedTermParams;
}
