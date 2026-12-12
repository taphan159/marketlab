export interface BondMetrics {
  price: number;
  macaulayDuration: number; // years
  modifiedDuration: number; // years
  convexity: number;        // years^2
  dv01: number;             // USD change per 1 bps per bond
}

export interface BondShockPoint {
  shockBps: number;
  newYtm: number;
  exactPrice: number;
  durationApproxPrice: number;
  durationConvexityApproxPrice: number;
  exactPctChange: number;
  durationApproxPctChange: number;
}

function validateBondParams(
  couponRate: number,
  ytm: number,
  frequency: number
): void {
  if (!Number.isInteger(frequency) || frequency <= 0) {
    throw new RangeError('Compounding frequency must be a positive integer.');
  }
  if (!Number.isFinite(couponRate) || !Number.isFinite(ytm)) {
    throw new RangeError('Coupon rate and YTM must be finite numbers.');
  }
  if (1 + ytm / frequency <= 0) {
    throw new RangeError(
      'Periodic yield must exceed -100% (1 + ytm / frequency > 0).'
    );
  }
}

export function computeBondPrice(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency = 2
): number {
  validateBondParams(couponRate, ytm, frequency);

  if (
    !Number.isFinite(faceValue) ||
    !Number.isFinite(yearsToMaturity) ||
    faceValue <= 0 ||
    yearsToMaturity <= 0
  ) {
    return 0;
  }

  const periods = Math.max(1, Math.round(yearsToMaturity * frequency));
  const periodicRate = ytm / frequency;
  if (!(Math.pow(1 + periodicRate, periods) > 0)) {
    throw new RangeError(
      'Discount factor underflows to zero for the given yield and maturity.'
    );
  }
  const periodicCoupon = (faceValue * couponRate) / frequency;

  let price = 0;
  for (let k = 1; k <= periods; k += 1) {
    const cashFlow = k === periods ? periodicCoupon + faceValue : periodicCoupon;
    price += cashFlow / Math.pow(1 + periodicRate, k);
  }
  if (!Number.isFinite(price)) {
    throw new RangeError(
      'Bond price is non-finite for the given yield and maturity.'
    );
  }
  return price;
}

export function computeBondDuration(
  faceValue: number,
  couponRate: number,
  ytm: number,
  yearsToMaturity: number,
  frequency = 2
): BondMetrics {
  validateBondParams(couponRate, ytm, frequency);

  if (
    !Number.isFinite(faceValue) ||
    !Number.isFinite(yearsToMaturity) ||
    faceValue <= 0 ||
    yearsToMaturity <= 0
  ) {
    return {
      price: 0,
      macaulayDuration: 0,
      modifiedDuration: 0,
      convexity: 0,
      dv01: 0,
    };
  }

  const periods = Math.max(1, Math.round(yearsToMaturity * frequency));
  const periodicRate = ytm / frequency;
  if (!(Math.pow(1 + periodicRate, periods) > 0)) {
    throw new RangeError(
      'Discount factor underflows to zero for the given yield and maturity.'
    );
  }
  const periodicCoupon = (faceValue * couponRate) / frequency;

  let price = 0;
  let weightedTimeSum = 0;
  let convexitySum = 0;

  for (let k = 1; k <= periods; k += 1) {
    const cashFlow = k === periods ? periodicCoupon + faceValue : periodicCoupon;
    const pv = cashFlow / Math.pow(1 + periodicRate, k);
    price += pv;
    weightedTimeSum += k * pv;
    convexitySum += k * (k + 1) * pv;
  }

  if (
    !Number.isFinite(price) ||
    !Number.isFinite(weightedTimeSum) ||
    !Number.isFinite(convexitySum)
  ) {
    throw new RangeError(
      'Bond valuation metrics overflow to non-finite values for the given yield and maturity.'
    );
  }

  if (price === 0) {
    return {
      price: 0,
      macaulayDuration: 0,
      modifiedDuration: 0,
      convexity: 0,
      dv01: 0,
    };
  }

  const macaulayDuration = weightedTimeSum / (frequency * price);
  const modifiedDuration = macaulayDuration / (1 + periodicRate);
  const convexity =
    convexitySum /
    (price * frequency * frequency * Math.pow(1 + periodicRate, 2));
  const dv01 = price * modifiedDuration * 0.0001;

  if (
    !Number.isFinite(macaulayDuration) ||
    !Number.isFinite(modifiedDuration) ||
    !Number.isFinite(convexity) ||
    !Number.isFinite(dv01)
  ) {
    throw new RangeError(
      'Bond duration metrics are non-finite for the given yield and maturity.'
    );
  }

  return {
    price,
    macaulayDuration,
    modifiedDuration,
    convexity,
    dv01,
  };
}

export function computeBondPriceShockCurve(
  faceValue: number,
  couponRate: number,
  baseYtm: number,
  yearsToMaturity: number,
  shockBpsList: number[],
  frequency = 2
): BondShockPoint[] {
  const base = computeBondDuration(
    faceValue,
    couponRate,
    baseYtm,
    yearsToMaturity,
    frequency
  );

  if (base.price <= 0) {
    return [];
  }

  const periods = Math.max(1, Math.round(yearsToMaturity * frequency));
  const results: BondShockPoint[] = [];

  for (let i = 0; i < shockBpsList.length; i += 1) {
    const shockBps = shockBpsList[i];
    if (!Number.isFinite(shockBps)) {
      continue;
    }
    const dy = shockBps / 10000;
    const newYtm = baseYtm + dy;
    const shockPeriodicRate = newYtm / frequency;
    if (
      1 + shockPeriodicRate <= 0 ||
      !(Math.pow(1 + shockPeriodicRate, periods) > 0)
    ) {
      continue;
    }

    let exactPrice: number;
    try {
      exactPrice = computeBondPrice(
        faceValue,
        couponRate,
        newYtm,
        yearsToMaturity,
        frequency
      );
    } catch (err) {
      if (err instanceof RangeError) {
        continue;
      }
      throw err;
    }
    const exactPctChange = (exactPrice - base.price) / base.price;
    const durationApproxPctChange = -base.modifiedDuration * dy;
    const durationConvexityApproxPctChange =
      durationApproxPctChange + 0.5 * base.convexity * dy * dy;
    const durationApproxPrice = base.price * (1 + durationApproxPctChange);
    const durationConvexityApproxPrice =
      base.price * (1 + durationConvexityApproxPctChange);

    if (
      !Number.isFinite(exactPrice) ||
      !Number.isFinite(exactPctChange) ||
      !Number.isFinite(durationApproxPrice) ||
      !Number.isFinite(durationConvexityApproxPrice)
    ) {
      continue;
    }

    results.push({
      shockBps,
      newYtm,
      exactPrice,
      durationApproxPrice,
      durationConvexityApproxPrice,
      exactPctChange,
      durationApproxPctChange,
    });
  }

  return results;
}
