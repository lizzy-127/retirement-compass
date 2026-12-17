import type { Allocation, Client, FixedTermParams, LivingAnnuityParams } from './types';

// Demo reference rate, not a live feed.
export const USD_ZAR_RATE = 17.63;

// NOTE: verify these caps and clause references against the current Reg 28 text before relying on them.
export const REG28_LIMITS = {
  equities: 75,     // Local Equity + Offshore Equity <= 75%
  offshore: 45,     // Offshore Equity + Offshore Bonds <= 45%
  property: 25,     // Listed Property <= 25%
  alternatives: 10, // Hedge Funds / Private Equity <= 10%
};

// Allowed ranges per editable field (match the UI sliders and the statutory 2.5%-17.5% drawdown band).
const FIELD_LIMITS: Record<string, [number, number]> = {
  capitalZar: [1_000_000, 25_000_000], drawdownRate: [2.5, 17.5], nominalReturn: [4, 15],
  inflation: [3, 9], eacFees: [0.5, 3], horizon: [10, 35],
  principalZar: [250_000, 15_000_000], termYears: [3, 10], guaranteedRate: [5, 13], capitalFloor: [80, 100],
};

/** Coerce user input to a number inside the allowed range for the field. */
export function clampField(field: string, value: unknown): number {
  const [lo, hi] = FIELD_LIMITS[field] ?? [-Infinity, Infinity];
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
}


export const formatZar = (value: unknown) => {
  const num = Number(value) || 0;
  return `R ${Math.round(num).toLocaleString('en-ZA')}`;
};

export const formatUsd = (value: unknown) => {
  const num = Number(value) || 0;
  return `$${Math.round(num).toLocaleString('en-ZA')}`;
};

/**
 * Evaluates a client's asset allocation against South African Pension Funds Act Regulation 28.
 */
export function evaluateReg28(allocation: Allocation) {
  const totalAllocation =
    allocation.localEquity +
    allocation.offshoreEquity +
    allocation.offshoreBonds +
    allocation.localBonds +
    allocation.listedProperty +
    allocation.cash +
    allocation.alternatives;

  const totalEquities = allocation.localEquity + allocation.offshoreEquity;
  const totalOffshore = allocation.offshoreEquity + allocation.offshoreBonds;
  const property = allocation.listedProperty;
  const alternatives = allocation.alternatives;

  const rules = [
    {
      key: 'equities',
      label: 'Total Equities (Local + Offshore)',
      current: totalEquities,
      limit: REG28_LIMITS.equities,
      breached: totalEquities > REG28_LIMITS.equities,
      regulation: 'Reg 28(3)(c)',
    },
    {
      key: 'offshore',
      label: 'Total Offshore Exposure',
      current: totalOffshore,
      limit: REG28_LIMITS.offshore,
      breached: totalOffshore > REG28_LIMITS.offshore,
      regulation: 'SARB / Reg 28(3)(i)',
    },
    {
      key: 'property',
      label: 'Listed Property',
      current: property,
      limit: REG28_LIMITS.property,
      breached: property > REG28_LIMITS.property,
      regulation: 'Reg 28(3)(d)',
    },
    {
      key: 'alternatives',
      label: 'Alternatives (Hedge / Private Equity)',
      current: alternatives,
      limit: REG28_LIMITS.alternatives,
      breached: alternatives > REG28_LIMITS.alternatives,
      regulation: 'Reg 28(3)(f)',
    },
  ];

  const isBalanced = Math.abs(totalAllocation - 100) < 0.01;
  const hasBreach = rules.some((r) => r.breached);

  return {
    totalAllocation,
    isBalanced,
    hasBreach,
    isCompliant: isBalanced && !hasBreach,
    rules,
    totalEquities,
    totalOffshore,
  };
}

/**
 * Calculates Living Annuity real capital trajectory & real income accounting for inflation & EAC fees.
 */
export function calculateLivingAnnuityProjection(params: LivingAnnuityParams) {
  const { capitalZar, drawdownRate, nominalReturn, inflation, eacFees, horizon } = params;
  const netNominal = (nominalReturn - eacFees) / 100;
  const inf = inflation / 100;
  // Real net return using Fisher equation
  const realReturn = (1 + netNominal) / (1 + inf) - 1;
  const rate = drawdownRate / 100;

  let balance = capitalZar;
  let depletionYear = null;
  const schedule = [];

  for (let year = 1; year <= horizon; year++) {
    const openingBalance = balance;
    const annualIncome = openingBalance * rate;
    const monthlyIncome = annualIncome / 12;
    const afterWithdrawal = Math.max(0, openingBalance - annualIncome);
    const closingBalance = Math.max(0, afterWithdrawal * (1 + realReturn));

    // Consider capital effectively depleted if below 5% of initial principal
    if (depletionYear === null && closingBalance < capitalZar * 0.05) {
      depletionYear = year;
    }

    schedule.push({
      year,
      openingBalance,
      annualIncome,
      monthlyIncome,
      closingBalance,
    });

    balance = closingBalance;
  }

  const year1Monthly = schedule[0]?.monthlyIncome || 0;
  const endingBalance = schedule[schedule.length - 1]?.closingBalance || 0;

  let sustainability = 'SUSTAINABLE';
  if (drawdownRate > 7.5 || depletionYear !== null) {
    sustainability = 'LONGEVITY RISK';
  } else if (drawdownRate > 5.0) {
    sustainability = 'CAUTION';
  }

  return {
    schedule,
    year1Monthly,
    endingBalance,
    depletionYear,
    realReturnPct: realReturn * 100,
    sustainability,
  };
}

/**
 * Calculates Fixed-Term / Guaranteed Investment maturity schedule.
 */
export function calculateFixedTermGuarantee(params: FixedTermParams) {
  const { principalZar, termYears, guaranteedRate, capitalFloor } = params;
  const r = guaranteedRate / 100;
  const schedule = [];
  let balance = principalZar;

  for (let year = 1; year <= termYears; year++) {
    const opening = balance;
    const interest = opening * r;
    const closing = opening + interest;
    schedule.push({
      year,
      opening,
      interest,
      closing,
    });
    balance = closing;
  }

  const maturityValue = balance;
  const totalGrowth = maturityValue - principalZar;
  const guaranteedFloorZar = principalZar * (capitalFloor / 100);

  return {
    schedule,
    maturityValue,
    totalGrowth,
    guaranteedFloorZar,
  };
}

/**
 * Derives dynamic client status badge based on live client state.
 */
export function getClientStatus(client: Client) {
  if (client.reg28Applicable) {
    const reg28 = evaluateReg28(client.allocation);
    if (reg28.hasBreach || !reg28.isBalanced) {
      return {
        label: 'REG 28 BREACH',
        tone: 'crimson',
        isFlagged: true,
      };
    }
  }
  if (client.productType === 'Living Annuity') {
    const proj = calculateLivingAnnuityProjection(client.livingAnnuity);
    if (proj.sustainability === 'LONGEVITY RISK') {
      return {
        label: 'LONGEVITY RISK',
        tone: 'amber',
        isFlagged: true,
      };
    }
    if (proj.sustainability === 'CAUTION') {
      return {
        label: 'DRAWDOWN WATCH',
        tone: 'amber',
        isFlagged: true,
      };
    }
  }
  return {
    label: 'COMPLIANT',
    tone: 'emerald',
    isFlagged: false,
  };
}
