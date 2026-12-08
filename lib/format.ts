const integer = new Intl.NumberFormat("en-IN");
const decimal = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const rupee = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export const count = (value: number) => integer.format(value);
export const number = (value: number) => decimal.format(value);
export const inr = (value: number) => rupee.format(value);
export const lpa = (value: number) => `₹${decimal.format(value / 100_000)}L`;
export const percent = (value: number) => `${decimal.format(value)}%`;
