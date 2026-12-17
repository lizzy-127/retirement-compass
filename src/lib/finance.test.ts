import { describe, expect, it } from 'vitest';
import {
  calculateFixedTermGuarantee, calculateLivingAnnuityProjection, clampField, evaluateReg28, getClientStatus,
} from './finance';
import type { Client } from './types';

const ok = { localEquity: 40, offshoreEquity: 30, offshoreBonds: 5, localBonds: 15, listedProperty: 5, cash: 5, alternatives: 0 };
const la = { capitalZar: 5_000_000, drawdownRate: 4, nominalReturn: 10, inflation: 5, eacFees: 1, horizon: 25 };

describe('evaluateReg28', () => {
  it('passes a balanced, compliant allocation', () => {
    const r = evaluateReg28(ok);
    expect(r.isCompliant).toBe(true);
    expect(r.totalEquities).toBe(70);
    expect(r.totalOffshore).toBe(35);
  });
  it('flags equities above 75%', () => {
    expect(evaluateReg28({ ...ok, localEquity: 45, offshoreEquity: 35, localBonds: 5 }).hasBreach).toBe(true);
  });
  it('flags offshore above 45%', () => {
    const r = evaluateReg28({ ...ok, localEquity: 30, offshoreEquity: 40, offshoreBonds: 10, localBonds: 10 });
    expect(r.rules.find((x) => x.key === 'offshore')?.breached).toBe(true);
  });
  it('flags an allocation that does not total 100%', () => {
    expect(evaluateReg28({ ...ok, cash: 10 }).isBalanced).toBe(false);
  });
});

describe('calculateLivingAnnuityProjection', () => {
  it('computes year-1 income and a sustainable verdict at 4%', () => {
    const p = calculateLivingAnnuityProjection(la);
    expect(p.year1Monthly).toBeCloseTo(16666.67, 1);
    expect(p.sustainability).toBe('SUSTAINABLE');
  });
  it('cautions between 5% and 7.5%', () => {
    expect(calculateLivingAnnuityProjection({ ...la, drawdownRate: 6 }).sustainability).toBe('CAUTION');
  });
  it('flags longevity risk above 7.5%', () => {
    expect(calculateLivingAnnuityProjection({ ...la, drawdownRate: 12 }).sustainability).toBe('LONGEVITY RISK');
  });
});

describe('calculateFixedTermGuarantee', () => {
  it('compounds annually and computes the capital floor', () => {
    const r = calculateFixedTermGuarantee({ principalZar: 1_000_000, termYears: 2, guaranteedRate: 10, capitalFloor: 90 });
    expect(r.maturityValue).toBeCloseTo(1_210_000, 2);
    expect(r.guaranteedFloorZar).toBe(900_000);
  });
});

describe('clampField', () => {
  it('keeps values inside the allowed range', () => {
    expect(clampField('drawdownRate', 99)).toBe(17.5);
    expect(clampField('horizon', 'abc')).toBe(10);
    expect(clampField('inflation', 6)).toBe(6);
  });
});

describe('getClientStatus', () => {
  const base = { productType: 'Retirement Annuity (RA)', reg28Applicable: true, allocation: ok, livingAnnuity: la } as unknown as Client;
  it('is compliant for a clean Reg 28 portfolio', () => expect(getClientStatus(base).label).toBe('COMPLIANT'));
  it('flags a Reg 28 breach', () => {
    const bad = { ...base, allocation: { ...ok, localEquity: 60, localBonds: 0 } } as Client;
    expect(getClientStatus(bad).label).toBe('REG 28 BREACH');
  });
});
