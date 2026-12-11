function incomeTax(base) {
    const value = Math.max(0, base);
    return Math.min(value, 2400000) * .13 + Math.max(0, value - 2400000) * .15;
}
function simpleInterest(amount, annualRate, years) { return amount * annualRate * years; }
function calculateScenario(input) {
    const initial = Math.max(0, Number(input.initial) || 0);
    const term = Math.min(input.unit === 'days' ? 10950 : 360, Math.max(1, Math.floor(Number(input.term) || 1)));
    const years = input.unit === 'days' ? term / 365 : term / 12;
    const annualGross = Math.min(500, Math.max(-99, Number(input.rate) || 0)) / 100;
    const fundFeeEnabled = input.fundFeeEnabled === true;
    const fee = fundFeeEnabled ? Math.min(20, Math.max(0, Number(input.fee) || 0)) / 100 : 0;
    // Fund income uses simple annual interest; deposit compounding is opt-in.
    // The annual fund fee is an approximate deduction from the starting capital.
    const gross = Math.max(0, initial + simpleInterest(initial, annualGross, years));
    const beforeTax = Math.max(0, initial + simpleInterest(initial, annualGross - fee, years));
    const tax = incomeTax(beforeTax - initial);
    const afterTax = beforeTax - tax;
    const profit = afterTax - initial;
    // Deposit: fixed nominal annual rate and the selected capitalization schedule.
    const depositRate = Math.min(500, Math.max(0, Number(input.depositRate) || 0)) / 100;
    const depositProfit = input.depositCap === 'monthly' ? initial * (Math.pow(1 + depositRate / 12, years * 12) - 1) : input.depositCap === 'daily' ? initial * (Math.pow(1 + depositRate / 365, years * 365) - 1) : simpleInterest(initial, depositRate, years);
    const depositTaxEnabled = input.depositTaxEnabled !== false;
    const depositTaxMax = depositTaxEnabled ? Math.max(0, depositProfit) * .13 : 0;
    const depositTaxMin = depositTaxMax;
    return {
        invested: initial, years, beforeTax, afterTax, tax, profit,
        beforeTaxProfit: beforeTax - initial,
        feeDrag: Math.max(0, gross - beforeTax), fundFeeEnabled,
        totalReturn: initial ? profit / initial * 100 : 0,
        annualized: initial ? profit / initial / years * 100 : null,
        depositBeforeTax: initial + depositProfit, depositProfit,
        depositTaxMin, depositTaxMax,
        depositAfterMin: initial + depositProfit - depositTaxMax,
        depositAfterMax: initial + depositProfit - depositTaxMin,
        depositNetMin: depositProfit - depositTaxMax, depositNetMax: depositProfit - depositTaxMin,
        differenceBefore: beforeTax - initial - depositProfit,
        differenceMin: profit - (depositProfit - depositTaxMin),
        differenceMax: profit - (depositProfit - depositTaxMax),
        allowanceKnown: true, depositTaxEnabled,
    };
}

if (typeof module !== 'undefined') module.exports = { calculateScenario, incomeTax };
