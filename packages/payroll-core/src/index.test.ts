import { describe, it, expect } from 'vitest';
import { calculatePayroll } from './index';

describe('Payroll Calculations', () => {
  it('should calculate basic net pay with fixed deductions', () => {
    const result = calculatePayroll(3000, [
      { id: '1', name: 'Health', type: 'fixed', value: 200 }
    ]);
    expect(result.netPay).toBe(2800);
    expect(result.totalDeductions).toBe(200);
  });

  it('should calculate percentage based deductions', () => {
    const result = calculatePayroll(1000, [
      { id: '2', name: 'Tax', type: 'percentage', value: 10 }
    ]);
    expect(result.netPay).toBe(900);
    expect(result.totalDeductions).toBe(100);
  });

  it('should handle adjustments like bonuses', () => {
    const result = calculatePayroll(5000, [], [
      { name: 'Bonus', amount: 500, type: 'bonus' }
    ]);
    expect(result.netPay).toBe(5500);
    expect(result.totalAdjustments).toBe(500);
  });

  it('should not allow negative net pay', () => {
    const result = calculatePayroll(100, [
      { id: '3', name: 'Huge Debt', type: 'fixed', value: 500 }
    ]);
    expect(result.netPay).toBe(0);
  });
});
