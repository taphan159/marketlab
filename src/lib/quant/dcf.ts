export interface DcfInputs {
  baseRevenue: number;       // USD millions ($M)
  revenueGrowth: number;     // decimal
  operatingMargin: number;   // decimal
  taxRate: number;           // decimal
  daPercent: number;         // decimal of revenue
  capexPercent: number;      // decimal of revenue
  nwcPercent: number;        // decimal of Delta revenue
  wacc: number;              // decimal
  terminalGrowth: number;    // decimal
  netDebt: number;           // USD millions ($M)
  sharesOutstanding: number; // millions (M)
  projectionYears?: number;  // default 5
  currentPrice: number;      // USD/share
}

export interface DcfProjectionYear {
  year: number;
  revenue: number;
  ebit: number;
  nopat: number;
  da: number;
  capex: number;
  deltaNwc: number;
  fcff: number;
  discountFactor: number;
  pvFcff: number;
}

export interface DcfResult {
  valid: boolean;
  errorReason?: string;
  projections: DcfProjectionYear[];
  sumPvFcff: number;
  terminalValue: number;
  pvTerminalValue: number;
  enterpriseValue: number;
  equityValue: number;
  impliedSharePrice: number;
  upsidePercent: number;
  marginOfSafety: number;
}

export interface DcfSensitivityCell {
  wacc: number;
  terminalGrowth: number;
  impliedSharePrice: number | null;
  upsidePercent: number | null;
}

export interface DcfSensitivityGrid {
  waccValues: number[];
  terminalGrowthValues: number[];
  cells: DcfSensitivityCell[][];
}

function invalidDcfResult(errorReason: string): DcfResult {
  return {
    valid: false,
    errorReason,
    projections: [],
    sumPvFcff: 0,
    terminalValue: 0,
    pvTerminalValue: 0,
    enterpriseValue: 0,
    equityValue: 0,
    impliedSharePrice: 0,
    upsidePercent: 0,
    marginOfSafety: 0,
  };
}

export function computeDcfValuation(inputs: DcfInputs): DcfResult {
  const {
    baseRevenue,
    revenueGrowth,
    operatingMargin,
    taxRate,
    daPercent,
    capexPercent,
    nwcPercent,
    wacc,
    terminalGrowth,
    netDebt,
    sharesOutstanding,
    projectionYears = 5,
    currentPrice,
  } = inputs;

  if (!Number.isFinite(wacc) || !Number.isFinite(terminalGrowth)) {
    return invalidDcfResult('WACC and terminal growth must be finite numbers.');
  }
  if (wacc <= -1) {
    return invalidDcfResult('WACC must be greater than -100%.');
  }
  if (wacc - terminalGrowth <= 1e-9) {
    return invalidDcfResult(
      'WACC must exceed terminal growth rate (WACC > g).'
    );
  }
  if (!Number.isFinite(sharesOutstanding) || sharesOutstanding <= 0) {
    return invalidDcfResult('Shares outstanding must be greater than zero.');
  }
  if (!Number.isInteger(projectionYears) || projectionYears < 1) {
    return invalidDcfResult('Projection years must be a positive integer.');
  }
  if (
    !Number.isFinite(baseRevenue) ||
    !Number.isFinite(revenueGrowth) ||
    !Number.isFinite(operatingMargin) ||
    !Number.isFinite(taxRate) ||
    !Number.isFinite(daPercent) ||
    !Number.isFinite(capexPercent) ||
    !Number.isFinite(nwcPercent) ||
    !Number.isFinite(netDebt) ||
    !Number.isFinite(currentPrice)
  ) {
    return invalidDcfResult('All DCF model inputs must be finite numbers.');
  }

  const projections: DcfProjectionYear[] = new Array<DcfProjectionYear>(
    projectionYears
  );
  let prevRevenue = baseRevenue;
  let sumPvFcff = 0;

  for (let year = 1; year <= projectionYears; year += 1) {
    const revenue = prevRevenue * (1 + revenueGrowth);
    const ebit = revenue * operatingMargin;
    const nopat = ebit * (1 - taxRate);
    const da = revenue * daPercent;
    const capex = revenue * capexPercent;
    const deltaNwc = (revenue - prevRevenue) * nwcPercent;
    const fcff = nopat + da - capex - deltaNwc;
    const discountFactor = 1 / Math.pow(1 + wacc, year);
    const pvFcff = fcff * discountFactor;

    sumPvFcff += pvFcff;
    projections[year - 1] = {
      year,
      revenue,
      ebit,
      nopat,
      da,
      capex,
      deltaNwc,
      fcff,
      discountFactor,
      pvFcff,
    };
    prevRevenue = revenue;
  }

  const lastFcff = projections[projectionYears - 1].fcff;
  const terminalValue = (lastFcff * (1 + terminalGrowth)) / (wacc - terminalGrowth);
  const pvTerminalValue =
    terminalValue / Math.pow(1 + wacc, projectionYears);
  const enterpriseValue = sumPvFcff + pvTerminalValue;
  const equityValue = enterpriseValue - netDebt;
  const impliedSharePrice = equityValue / sharesOutstanding;

  const upsidePercent =
    currentPrice > 0 ? (impliedSharePrice - currentPrice) / currentPrice : 0;
  const marginOfSafety =
    impliedSharePrice > 0
      ? (impliedSharePrice - currentPrice) / impliedSharePrice
      : currentPrice > 0
        ? -1
        : 0;

  if (
    !Number.isFinite(sumPvFcff) ||
    !Number.isFinite(terminalValue) ||
    !Number.isFinite(pvTerminalValue) ||
    !Number.isFinite(enterpriseValue) ||
    !Number.isFinite(equityValue) ||
    !Number.isFinite(impliedSharePrice) ||
    !Number.isFinite(upsidePercent) ||
    !Number.isFinite(marginOfSafety)
  ) {
    return invalidDcfResult(
      'DCF valuation overflows to non-finite values for the given discount rate and horizon.'
    );
  }

  return {
    valid: true,
    projections,
    sumPvFcff,
    terminalValue,
    pvTerminalValue,
    enterpriseValue,
    equityValue,
    impliedSharePrice,
    upsidePercent,
    marginOfSafety,
  };
}

export function computeDcfSensitivityMatrix(
  inputs: DcfInputs,
  waccValues: number[],
  terminalGrowthValues: number[]
): DcfSensitivityGrid {
  const cells: DcfSensitivityCell[][] = waccValues.map((wacc) =>
    terminalGrowthValues.map((terminalGrowth) => {
      const result = computeDcfValuation({
        ...inputs,
        wacc,
        terminalGrowth,
      });
      if (!result.valid) {
        return {
          wacc,
          terminalGrowth,
          impliedSharePrice: null,
          upsidePercent: null,
        };
      }
      return {
        wacc,
        terminalGrowth,
        impliedSharePrice: result.impliedSharePrice,
        upsidePercent: result.upsidePercent,
      };
    })
  );

  return {
    waccValues: [...waccValues],
    terminalGrowthValues: [...terminalGrowthValues],
    cells,
  };
}
