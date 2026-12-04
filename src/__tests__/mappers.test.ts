import { describe, it, expect } from 'vitest';
import { mapCourse } from '../api/mappers/courseMapper';
import { mapOrderSummary } from '../api/mappers/orderMapper';
import { mapPayoutRequest, mapInstructorBalance } from '../api/mappers/payoutMapper';

describe('API Mappers', () => {
  it('maps CourseResponseDto cleanly without leaking raw backend keys', () => {
    const course = mapCourse({
      id: 'course-1',
      title: 'Spring Boot Pro',
      basePrice: 599000,
      status: 'PUBLISHED',
      overrideCommissionRate: 0.2,
    });
    expect(course.id).toBe('course-1');
    expect(course.title).toBe('Spring Boot Pro');
    expect(course.price).toBe(599000);
    expect(course.status).toBe('PUBLISHED');
    expect(course.overrideCommissionRate).toBe(0.2);
  });

  it('maps OrderResponseDto with VNPay fields', () => {
    const order = mapOrderSummary({
      id: 'ord-1',
      totalPrice: 350000,
      status: 'PAID',
      transactionNo: 'VNP999888',
      paidAt: '2026-12-01T10:00:00Z',
      orderDetails: [
        { id: 'd1', courseId: 'c1', courseName: 'Java 21', finalPrice: 350000 },
      ],
    });
    expect(order.id).toBe('ord-1');
    expect(order.transactionNo).toBe('VNP999888');
    expect(order.items).toHaveLength(1);
    expect(order.items[0].courseName).toBe('Java 21');
  });

  it('maps PayoutRequestDto normalizing SUCCESS status to APPROVED', () => {
    const payout = mapPayoutRequest({
      payoutId: 'pay-1',
      instructorId: 'inst-1',
      amount: 1000000,
      status: 'SUCCESS',
      bankCode: 'VCB',
      accountNumber: '0123456789',
      bankReferenceNo: 'FT2026',
    });
    expect(payout.id).toBe('pay-1');
    expect(payout.status).toBe('APPROVED');
    expect(payout.bankReferenceNo).toBe('FT2026');

    const balance = mapInstructorBalance({ availableBalance: 500000 });
    expect(balance.availableBalance).toBe(500000);
    expect(balance.pendingBalance).toBe(0);
  });
});
